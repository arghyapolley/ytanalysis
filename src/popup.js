
import { FINANCE_CHANNELS, REGIONS } from "./channels-data.js";
import { fetchLatestVideos, computeAnalytics, formatDuration, isNewVideo } from "./youtube-service.js";
import { analyzeVideo, analyzeHookPatterns } from "./claude-service.js";

let currentRegion = "All";
let currentSearch = "";
let activeChannel = null;
let channelDataCache = {};
let allNewVideos = [];

const $ = (id) => document.getElementById(id);
const channelsGrid = $("channelsGrid");
const channelsList = $("channelsList");
const alertsList = $("alertsList");
const alertBadge = $("alertBadge");
const statusPill = $("statusPill");
const statusText = $("statusText");
const lastCheckTime = $("lastCheckTime");

document.addEventListener("DOMContentLoaded", async () => {
  setupTabNav();
  setupRegionFilter();
  setupSearch();
  setupModal();
  setupAnalyticsSelect();
  await loadStoredData();
  renderChannelsGrid();
  renderChannelsList();
  loadAlerts();
});


function setupTabNav() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $(`tab-${btn.dataset.tab}`).classList.add("active");
    });
  });

  $("settingsBtn").addEventListener("click", () => chrome.runtime.openOptionsPage());
  $("openSettingsBtn")?.addEventListener("click", () => chrome.runtime.openOptionsPage());
  $("exportBtn").addEventListener("click", exportAllJSON);
  $("forceCheckBtn").addEventListener("click", forceCheck);
}

function setupRegionFilter() {
  document.querySelectorAll(".region-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".region-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentRegion = btn.dataset.region;
      renderChannelsGrid();
    });
  });
}


function setupSearch() {
  $("searchInput").addEventListener("input", (e) => {
    currentSearch = e.target.value.toLowerCase();
    renderChannelsGrid();
  });
}

async function loadStoredData() {
  return new Promise((resolve) => {
    chrome.storage.local.get(["fullChannelData", "newVideosDetected", "lastCheck"], (r) => {
      channelDataCache = r.fullChannelData || {};
      allNewVideos = r.newVideosDetected || [];
      if (r.lastCheck) {
        lastCheckTime.textContent = `Last checked: ${new Date(r.lastCheck).toLocaleTimeString()}`;
      }
      resolve();
    });
  });
}


function renderChannelsGrid() {
  const filtered = FINANCE_CHANNELS.filter((ch) => {
    const regionMatch = currentRegion === "All" || ch.region === currentRegion;
    const searchMatch =
      !currentSearch ||
      ch.name.toLowerCase().includes(currentSearch) ||
      ch.category.toLowerCase().includes(currentSearch) ||
      ch.region.toLowerCase().includes(currentSearch);
    return regionMatch && searchMatch;
  });

  if (filtered.length === 0) {
    channelsGrid.innerHTML = `<div class="loading-state"><p>No channels match your filter.</p></div>`;
    return;
  }

  channelsGrid.innerHTML = "";

  filtered.forEach((ch) => {
    const data = channelDataCache[ch.id];
    const hasData = data && data.videos && data.videos.length > 0;
    const latest = hasData ? data.videos[0] : null;
    const analytics = hasData ? data.analytics : null;
    const hasNew = latest && isNewVideo(latest.publishedAt);

    const card = document.createElement("div");
    card.className = "channel-card";
    card.style.setProperty("--accent-color", ch.color);
    card.dataset.channelId = ch.id;

    card.innerHTML = `
      <div class="card-top">
        ${data?.channelMeta?.thumbnail
          ? `<img class="ch-thumb" src="${data.channelMeta.thumbnail}" alt="${ch.name}" />`
          : `<div class="ch-thumb-placeholder">📺</div>`}
        <div class="ch-info">
          <div class="ch-name">${ch.name}</div>
          <div class="ch-region">${flagEmoji(ch.country)} ${ch.region} · ${ch.subscribers_approx}</div>
        </div>
        ${hasNew ? `<span class="ch-badge new">NEW</span>` : ""}
      </div>

      ${latest
        ? `<img class="latest-video-thumb" src="${latest.thumbnail?.medium || latest.thumbnail?.default}" alt="" loading="lazy" />`
        : `<div class="latest-video-thumb-placeholder">📹</div>`}

      <div class="video-title">${latest ? latest.title : `<span style="color:var(--text-3)">Click to fetch latest videos</span>`}</div>

      <div class="card-stats">
        ${latest ? `<span class="stat-chip">👁 ${fmtNum(latest.stats.views)}</span>` : ""}
        ${latest ? `<span class="stat-chip">👍 ${fmtNum(latest.stats.likes)}</span>` : ""}
        ${latest ? `<span class="stat-chip">💬 ${fmtNum(latest.stats.comments)}</span>` : ""}
        ${analytics?.delta?.views_pct != null
          ? `<span class="stat-chip ${analytics.delta.views_pct >= 0 ? "pos" : "neg"}">${analytics.delta.views_pct >= 0 ? "▲" : "▼"}${Math.abs(analytics.delta.views_pct)}%</span>`
          : ""}
      </div>
    `;

    card.addEventListener("click", () => openChannelModal(ch));
    channelsGrid.appendChild(card);
  });
}


function renderChannelsList() {
  $("totalCount").textContent = `${FINANCE_CHANNELS.length} channels tracked`;
  channelsList.innerHTML = "";

  FINANCE_CHANNELS.forEach((ch, i) => {
    const data = channelDataCache[ch.id];
    const row = document.createElement("div");
    row.className = "channel-row";

    row.innerHTML = `
      <span class="row-num">${String(i + 1).padStart(2, "0")}</span>
      <span class="row-flag">${flagEmoji(ch.country)}</span>
      ${data?.channelMeta?.thumbnail
        ? `<img class="row-thumb" src="${data.channelMeta.thumbnail}" alt="" />`
        : `<div class="row-thumb" style="display:flex;align-items:center;justify-content:center;font-size:12px;">📺</div>`}
      <div class="row-info">
        <div class="row-name">${ch.name}</div>
        <div class="row-category">${ch.category}</div>
      </div>
      <span class="row-subs">${data?.channelMeta?.subscribers ? fmtNum(data.channelMeta.subscribers) : ch.subscribers_approx}</span>
    `;

    row.addEventListener("click", () => openChannelModal(ch));
    channelsList.appendChild(row);
  });
}


function loadAlerts() {
  if (allNewVideos.length === 0) {
    alertsList.innerHTML = `<div class="empty-state">No new videos detected yet.<br/>Auto-checks every 30 minutes.</div>`;
    alertBadge.style.display = "none";
    return;
  }

  alertBadge.style.display = "inline";
  alertBadge.textContent = allNewVideos.length;

  alertsList.innerHTML = "";
  allNewVideos.slice(0, 20).forEach((v) => {
    const el = document.createElement("div");
    el.className = "alert-card";
    el.innerHTML = `
      <img class="alert-thumb" src="${v.thumbnail}" alt="" />
      <div class="alert-info">
        <div class="alert-channel">${flagEmoji(FINANCE_CHANNELS.find((c) => c.id === v.channelId)?.country)} ${v.channelName}</div>
        <div class="alert-title">${v.title}</div>
        <div class="alert-time">${timeAgo(v.detectedAt)} · ${new Date(v.publishedAt).toLocaleDateString()}</div>
      </div>
    `;
    el.style.cursor = "pointer";
    el.addEventListener("click", () => chrome.tabs.create({ url: `https://www.youtube.com/watch?v=${v.videoId}` }));
    alertsList.appendChild(el);
  });
}


function setupAnalyticsSelect() {
  const sel = $("analyticsChannelSelect");
  FINANCE_CHANNELS.forEach((ch) => {
    const opt = document.createElement("option");
    opt.value = ch.id;
    opt.textContent = `${flagEmoji(ch.country)} ${ch.name}`;
    sel.appendChild(opt);
  });

  sel.addEventListener("change", () => {
    const ch = FINANCE_CHANNELS.find((c) => c.id === sel.value);
    if (ch) renderAnalyticsPanel(ch);
  });
}

function renderAnalyticsPanel(ch) {
  const data = channelDataCache[ch.id];
  const container = $("analyticsContainer");

  if (!data) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No data for <strong>${ch.name}</strong> yet.</p>
        <button class="btn-primary" style="max-width:220px" id="fetchAnalyticsBtn">Fetch Data</button>
      </div>`;
    $("fetchAnalyticsBtn").addEventListener("click", async () => {
      await fetchChannelDataWithProgress(ch);
      renderAnalyticsPanel(ch);
    });
    return;
  }

  const a = data.analytics;
  const hook = data.hookPatterns;
  const sixMoVideos = data.videos6m || [];

  container.innerHTML = `
    <div style="margin-bottom:10px;font-size:12px;color:var(--text-2)">
      ${fmtNum(data.channelMeta.subscribers)} subscribers · 
      ${data.videos.length} videos fetched · 
      ${sixMoVideos.length} in last 6 months
    </div>

    <div class="analytics-grid">
      ${metricCard("Views", a?.latest_stats?.views, a?.averages?.views, a?.delta?.views_pct, "👁")}
      ${metricCard("Likes", a?.latest_stats?.likes, a?.averages?.likes, a?.delta?.likes_pct, "👍")}
      ${metricCard("Comments", a?.latest_stats?.comments, a?.averages?.comments, a?.delta?.comments_pct, "💬")}
      ${metricCard("Like Ratio", 
        a?.latest_stats?.like_ratio_pct ? `${a.latest_stats.like_ratio_pct}%` : null,
        a?.averages?.like_ratio_pct ? `${a.averages.like_ratio_pct}%` : null,
        a?.delta?.like_ratio_pct, "💜", true)}
    </div>

    <div style="background:var(--bg-1);border:1px solid var(--border);border-radius:8px;padding:10px;margin-bottom:10px;font-size:11px;">
      <div style="color:var(--text-3);font-family:var(--font-mono);font-size:9px;margin-bottom:4px;">ⓘ NOTE ON METRICS</div>
      <span style="color:var(--text-2)">Watch Time, Saves & Shares require YouTube Studio OAuth (private API). 
      Likes, Views & Comments are from YouTube Data API v3.</span>
    </div>

    ${hook ? renderHookSection(hook) : `
      <div style="text-align:center;padding:12px;">
        <div style="color:var(--text-3);margin-bottom:8px;font-size:12px;">No hook analysis yet</div>
        <button class="btn-sm" id="fetchHooksBtn">Run Hook Analysis (AI)</button>
      </div>`}
  `;

  $("fetchHooksBtn")?.addEventListener("click", async () => {
    await fetchHooksForChannel(ch);
    renderAnalyticsPanel(ch);
  });
}

function metricCard(label, latest, avg, deltaPct, icon, isRatio = false) {
  const fmtVal = (v) => {
    if (v == null) return "—";
    if (isRatio) return typeof v === "string" ? v : `${v}%`;
    return fmtNum(v);
  };
  const deltaHtml = deltaPct != null ? `
    <div class="metric-delta ${deltaPct >= 0 ? "up" : "down"}">
      ${deltaPct >= 0 ? "▲" : "▼"} ${Math.abs(deltaPct)}% vs avg
    </div>` : "";

  return `
    <div class="metric-card">
      <div class="metric-label">${icon} ${label}</div>
      <div class="metric-value">${fmtVal(latest)}</div>
      <div class="metric-avg">Avg: ${fmtVal(avg)}</div>
      ${deltaHtml}
    </div>`;
}

function renderHookSection(hook) {
  if (!hook) return "";
  const bars = (hook.dominant_hook_types || []).slice(0, 5).map((h) => `
    <div class="hook-bar-item">
      <div class="hook-bar-label">${h.type}</div>
      <div class="hook-bar-track"><div class="hook-bar-fill" style="width:${h.frequency_pct}%"></div></div>
      <div class="hook-bar-pct">${h.frequency_pct}%</div>
    </div>`).join("");

  return `
    <div class="hook-section">
      <h3>🎣 Hook Analysis — Last 6 Months</h3>
      ${bars}
      ${hook.upload_consistency ? `<div style="font-size:11px;color:var(--text-2);margin-top:8px;">Upload frequency: <strong style="color:var(--gold)">${hook.upload_consistency}</strong></div>` : ""}
      ${hook.top_performing_pattern ? `<div style="font-size:11px;color:var(--text-2);margin-top:4px;">Top pattern: <em>${hook.top_performing_pattern}</em></div>` : ""}
      ${(hook.emotional_triggers_used || []).length ? `
        <div style="margin-top:8px;display:flex;gap:4px;flex-wrap:wrap;">
          ${hook.emotional_triggers_used.map((t) => `<span class="stat-chip">${t}</span>`).join("")}
        </div>` : ""}
    </div>`;
}


function setupModal() {
  $("modalClose").addEventListener("click", closeModal);
  $("modal-overlay") || ($("channelModal").addEventListener("click", (e) => {
    if (e.target === $("channelModal")) closeModal();
  }));

  document.querySelectorAll(".modal-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".modal-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".modal-pane").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      $(`mtab-${tab.dataset.mtab}`).classList.add("active");
    });
  });

  $("copyJsonBtn").addEventListener("click", () => {
    navigator.clipboard.writeText($("jsonViewer").textContent);
    showToast("Copied to clipboard!");
  });
  $("downloadJsonBtn").addEventListener("click", downloadChannelJSON);
  $("fetchChannelBtn").addEventListener("click", () => {
    if (activeChannel) fetchChannelDataWithProgress(activeChannel).then(() => renderModalContent(activeChannel));
  });
}

async function openChannelModal(ch) {
  activeChannel = ch;
  $("modalChName").textContent = ch.name;
  $("modalChMeta").textContent = `${flagEmoji(ch.country)} ${ch.region} · ${ch.category}`;
  $("channelModal").style.display = "flex";

  const data = channelDataCache[ch.id];
  if (data?.channelMeta?.thumbnail) {
    $("modalChThumb").src = data.channelMeta.thumbnail;
  }
  renderModalContent(ch);
}

function closeModal() {
  $("channelModal").style.display = "none";
  activeChannel = null;
}

function renderModalContent(ch) {
  const data = channelDataCache[ch.id];
  if (!data) {
    $("modalVideosList").innerHTML = `<div class="empty-state" style="grid-column:1/-1">Click "Fetch Latest Data" to load videos & AI analysis.</div>`;
    return;
  }

  if (data.channelMeta?.thumbnail) $("modalChThumb").src = data.channelMeta.thumbnail;
  $("modalChMeta").textContent = `${flagEmoji(ch.country)} ${ch.region} · ${fmtNum(data.channelMeta.subscribers)} subs`;

  // Videos tab
  $("modalVideosList").innerHTML = "";
  (data.videos || []).slice(0, 10).forEach((v) => {
    const ai = data.aiAnalysis?.[v.videoId];
    const card = document.createElement("div");
    card.className = "mv-card";
    card.innerHTML = `
      <img class="mv-thumb" src="${v.thumbnail?.medium || v.thumbnail?.default}" alt="" loading="lazy" />
      <div class="mv-body">
        <div class="mv-title">${v.title}</div>
        <div class="mv-meta">
          <span class="mv-stat">👁 ${fmtNum(v.stats.views)}</span>
          <span class="mv-stat">👍 ${fmtNum(v.stats.likes)}</span>
          <span class="mv-stat">⏱ ${v.duration_formatted}</span>
          ${isNewVideo(v.publishedAt) ? `<span class="mv-stat" style="color:var(--green)">NEW</span>` : ""}
        </div>
        ${ai ? `<div class="ai-badge">🤖 ${ai.content_type || "AI"} · ${ai.finance_subtopic || ""}</div>` : ""}
        ${ai?.summary ? `<div style="font-size:10px;color:var(--text-2);margin-top:4px;line-height:1.4">${ai.summary.substring(0, 100)}…</div>` : ""}
      </div>
    `;
    card.addEventListener("click", () => chrome.tabs.create({ url: v.url }));
    $("modalVideosList").appendChild(card);
  });


  const hook = data.hookPatterns;
  $("modalHooksContent").innerHTML = hook ? renderHookSection(hook) : `
    <div style="text-align:center;padding:20px;">
      <div style="color:var(--text-3);margin-bottom:10px">Run AI hook analysis for this channel's last 6 months</div>
      <button class="btn-primary" style="max-width:220px" id="modalFetchHooksBtn">Analyse Hooks (AI)</button>
    </div>`;

  $("modalFetchHooksBtn")?.addEventListener("click", async () => {
    await fetchHooksForChannel(ch);
    renderModalContent(ch);
  });

  // JSON tab
  const exportData = buildExportJSON(ch, data);
  $("jsonViewer").textContent = JSON.stringify(exportData, null, 2);
}

async function fetchChannelDataWithProgress(ch) {
  const { ytApiKey, claudeApiKey } = await getKeys();
  if (!ytApiKey) {
    showToast("⚠️ YouTube API key missing — open Settings");
    return;
  }

  const progressEl = $("fetchProgress");
  const fill = $("progressFill");
  const label = $("progressLabel");
  const fetchBtn = $("fetchChannelBtn");

  progressEl.style.display = "block";
  fetchBtn.disabled = true;

  const setProgress = (pct, msg) => {
    fill.style.width = `${pct}%`;
    label.textContent = msg;
  };

  try {
    setProgress(10, "Fetching channel info...");
    const result = await fetchLatestVideos(ch.id, ytApiKey, 20);
    setProgress(35, "Computing analytics...");
    const analytics = computeAnalytics(result.videos);

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const videos6m = result.videos.filter((v) => new Date(v.publishedAt) >= sixMonthsAgo);

    let aiAnalysis = channelDataCache[ch.id]?.aiAnalysis || {};

    if (claudeApiKey) {
      setProgress(50, "Running AI analysis on latest video...");
      const latestVideo = result.videos[0];
      if (latestVideo && !aiAnalysis[latestVideo.videoId]) {
        try {
          aiAnalysis[latestVideo.videoId] = await analyzeVideo(latestVideo, claudeApiKey);
        } catch (e) {
          console.warn("AI analysis failed:", e.message);
        }
      }
    }

    setProgress(90, "Saving data...");

    const payload = {
      channelMeta: result.channelMeta,
      videos: result.videos,
      analytics,
      videos6m,
      aiAnalysis,
      fetchedAt: new Date().toISOString(),
    };

    channelDataCache[ch.id] = payload;
    await chrome.storage.local.set({ fullChannelData: channelDataCache });

    setProgress(100, "Done!");

    renderChannelsGrid();
    renderChannelsList();
    showToast(`✅ ${ch.name} updated!`);
  } catch (e) {
    label.textContent = `Error: ${e.message}`;
    console.error(e);
  } finally {
    setTimeout(() => {
      progressEl.style.display = "none";
      fetchBtn.disabled = false;
    }, 1500);
  }
}

async function fetchHooksForChannel(ch) {
  const { claudeApiKey } = await getKeys();
  if (!claudeApiKey) { showToast("⚠️ Claude API key missing — open Settings"); return; }

  const data = channelDataCache[ch.id];
  if (!data || !data.videos6m?.length) { showToast("Fetch video data first"); return; }

  showToast("🤖 Analysing hooks...");
  try {
    const hookPatterns = await analyzeHookPatterns(ch.name, data.videos6m, claudeApiKey);
    channelDataCache[ch.id].hookPatterns = hookPatterns;
    await chrome.storage.local.set({ fullChannelData: channelDataCache });
    showToast("✅ Hook analysis complete!");
  } catch (e) {
    showToast("❌ Hook analysis failed");
    console.error(e);
  }
}

function buildExportJSON(ch, data) {
  return {
    export_meta: {
      tool: "FinanceYT Intel v1.0",
      exported_at: new Date().toISOString(),
      channel_id: ch.id,
    },
    channel: {
      ...ch,
      live_data: data.channelMeta,
    },
    analytics: data.analytics,
    hook_patterns_6m: data.hookPatterns || null,
    videos: (data.videos || []).map((v) => ({
      ...v,
      ai_analysis: data.aiAnalysis?.[v.videoId] || null,
    })),
  };
}

function downloadChannelJSON() {
  if (!activeChannel || !channelDataCache[activeChannel.id]) return;
  const data = buildExportJSON(activeChannel, channelDataCache[activeChannel.id]);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `financeyt-${activeChannel.name.replace(/\s+/g, "-")}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function exportAllJSON() {
  const allData = FINANCE_CHANNELS.map((ch) => ({
    channel: ch,
    data: channelDataCache[ch.id] || null,
  })).filter((c) => c.data);

  if (allData.length === 0) { showToast("No data fetched yet"); return; }

  const exportObj = {
    export_meta: { tool: "FinanceYT Intel v1.0", exported_at: new Date().toISOString(), channel_count: allData.length },
    channels: allData.map(({ channel, data }) => buildExportJSON(channel, data)),
  };

  const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `financeyt-all-channels-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`✅ Exported ${allData.length} channels`);
}


function forceCheck() {
  setStatus("active", "Checking...");
  chrome.runtime.sendMessage({ type: "FORCE_CHECK" }, () => {
    setTimeout(async () => {
      await loadStoredData();
      loadAlerts();
      setStatus("idle", "Idle");
      showToast("Check complete!");
    }, 3000);
  });
}


function setStatus(state, text) {
  statusPill.className = `status-pill ${state}`;
  statusText.textContent = text;
}

function getKeys() {
  return new Promise((res) => chrome.storage.sync.get(["ytApiKey", "claudeApiKey"], res));
}

function showToast(msg, ms = 2500) {
  const t = $("toast");
  t.textContent = msg;
  t.style.display = "block";
  setTimeout(() => (t.style.display = "none"), ms);
}

function fmtNum(n) {
  if (n == null) return "—";
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function flagEmoji(code) {
  const flags = { IN: "🇮🇳", US: "🇺🇸", GB: "🇬🇧", AU: "🇦🇺", CA: "🇨🇦", DE: "🇩🇪", FR: "🇫🇷" };
  return flags[code] || "🌍";
}
