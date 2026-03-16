

import { FINANCE_CHANNELS } from "./channels-data.js";
import { fetchLatestVideos, computeAnalytics, isNewVideo } from "./youtube-service.js";

const ALARM_NAME = "financeyt-check";
const CHECK_INTERVAL_MINUTES = 30; // Check every 30 minutes


chrome.runtime.onInstalled.addListener(async () => {
  console.log("[FinanceYT] Extension installed — setting up alarms");
  await setupAlarm();
  await chrome.storage.local.set({ lastCheck: null, newVideosDetected: [] });
});


async function setupAlarm() {
  await chrome.alarms.clearAll();
  chrome.alarms.create(ALARM_NAME, {
    periodInMinutes: CHECK_INTERVAL_MINUTES,
    delayInMinutes: 1,
  });
  console.log(`[FinanceYT] Alarm set — checks every ${CHECK_INTERVAL_MINUTES} minutes`);
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_NAME) return;
  console.log("[FinanceYT] Running scheduled check...");
  await checkForNewVideos();
});


chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "FORCE_CHECK") {
    checkForNewVideos().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "FETCH_CHANNEL_DATA") {
    fetchAndStoreChannel(msg.channelId).then((data) => sendResponse({ data })).catch(e => sendResponse({ error: e.message }));
    return true;
  }
  if (msg.type === "GET_STATUS") {
    chrome.storage.local.get(["lastCheck", "newVideosDetected", "channelCache"], (r) => {
      sendResponse(r);
    });
    return true;
  }
});


async function checkForNewVideos() {
  const { ytApiKey } = await chrome.storage.sync.get(["ytApiKey"]);
  if (!ytApiKey) {
    console.warn("[FinanceYT] No YouTube API key set — skipping check");
    return;
  }

  const { channelCache = {} } = await chrome.storage.local.get("channelCache");
  const newVideos = [];

  for (const channel of FINANCE_CHANNELS.slice(0, 5)) {

    try {
      const cached = channelCache[channel.id];
      const result = await fetchLatestVideos(channel.id, ytApiKey, 5);

      if (result.videos.length === 0) continue;

      const latestVideo = result.videos[0];
      const prevLatestId = cached?.latestVideoId;

      if (prevLatestId && latestVideo.videoId !== prevLatestId && isNewVideo(latestVideo.publishedAt)) {
        newVideos.push({
          channelName: channel.name,
          channelId: channel.id,
          region: channel.region,
          videoId: latestVideo.videoId,
          title: latestVideo.title,
          url: latestVideo.url,
          thumbnail: latestVideo.thumbnail.high,
          publishedAt: latestVideo.publishedAt,
          detectedAt: new Date().toISOString(),
        });
      }


      channelCache[channel.id] = {
        latestVideoId: latestVideo.videoId,
        latestTitle: latestVideo.title,
        updatedAt: new Date().toISOString(),
      };
    } catch (e) {
      console.error(`[FinanceYT] Error checking ${channel.name}:`, e.message);
    }
  }

  await chrome.storage.local.set({
    channelCache,
    lastCheck: new Date().toISOString(),
  });


  if (newVideos.length > 0) {
    const existing = (await chrome.storage.local.get("newVideosDetected")).newVideosDetected || [];
    await chrome.storage.local.set({
      newVideosDetected: [...newVideos, ...existing].slice(0, 50), 
    });

    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: `📈 ${newVideos.length} New Finance Video${newVideos.length > 1 ? "s" : ""}`,
      message: newVideos.map((v) => `${v.channelName}: ${v.title}`).slice(0, 3).join("\n"),
      priority: 1,
    });
  }
}


async function fetchAndStoreChannel(channelId) {
  const { ytApiKey } = await chrome.storage.sync.get(["ytApiKey"]);
  if (!ytApiKey) throw new Error("YouTube API key not configured");

  const result = await fetchLatestVideos(channelId, ytApiKey, 20);
  const analytics = computeAnalytics(result.videos);


  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const videos6m = result.videos.filter(
    (v) => new Date(v.publishedAt) >= sixMonthsAgo
  );

  const payload = {
    channelMeta: result.channelMeta,
    videos: result.videos,
    analytics,
    videos6m,
    fetchedAt: new Date().toISOString(),
  };


  const { fullChannelData = {} } = await chrome.storage.local.get("fullChannelData");
  fullChannelData[channelId] = payload;
  await chrome.storage.local.set({ fullChannelData });

  return payload;
}
