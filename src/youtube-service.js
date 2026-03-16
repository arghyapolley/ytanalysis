// YouTube Data API v3 — Service Layer

const YT_API_BASE = "https://www.googleapis.com/youtube/v3";

export async function fetchLatestVideos(channelId, apiKey, maxResults = 8) {
  const channelRes = await fetch(
    `${YT_API_BASE}/channels?part=contentDetails,statistics,snippet&id=${channelId}&key=${apiKey}`
  );
  const channelData = await channelRes.json();

  if (!channelData.items || channelData.items.length === 0) {
    throw new Error(`Channel not found: ${channelId}`);
  }

  const channel = channelData.items[0];
  const uploadsPlaylistId = channel.contentDetails.relatedPlaylists.uploads;
  const channelStats = channel.statistics;
  const channelSnippet = channel.snippet;

  const playlistRes = await fetch(
    `${YT_API_BASE}/playlistItems?part=snippet,contentDetails&playlistId=${uploadsPlaylistId}&maxResults=${maxResults}&key=${apiKey}`
  );
  const playlistData = await playlistRes.json();

  if (!playlistData.items) return [];

  const videoIds = playlistData.items.map(
    (item) => item.contentDetails.videoId
  );

  const statsRes = await fetch(
    `${YT_API_BASE}/videos?part=statistics,snippet,contentDetails&id=${videoIds.join(",")}&key=${apiKey}`
  );
  const statsData = await statsRes.json();

  const videos = statsData.items.map((video) => {
    const stats = video.statistics;
    const snippet = video.snippet;
    const duration = parseDuration(video.contentDetails?.duration || "PT0S");

    return {
      videoId: video.id,
      url: `https://www.youtube.com/watch?v=${video.id}`,
      title: snippet.title,
      description: snippet.description?.substring(0, 500) || "",
      publishedAt: snippet.publishedAt,
      thumbnail: {
        default: snippet.thumbnails?.default?.url,
        medium: snippet.thumbnails?.medium?.url,
        high: snippet.thumbnails?.high?.url,
        maxres: snippet.thumbnails?.maxres?.url || snippet.thumbnails?.high?.url,
      },
      duration_seconds: duration,
      duration_formatted: formatDuration(duration),
      stats: {
        views: parseInt(stats.viewCount || 0),
        likes: parseInt(stats.likeCount || 0),
        comments: parseInt(stats.commentCount || 0),
        // Note: saves & shares not available in public YouTube API
        // These are YouTube Studio-only metrics
        saves: null,
        shares: null,
        watch_time_minutes: null, // YouTube Analytics API (OAuth required)
      },
      channelId: snippet.channelId,
      channelTitle: snippet.channelTitle,
      tags: snippet.tags || [],
      categoryId: snippet.categoryId,
      defaultLanguage: snippet.defaultLanguage || "unknown",
    };
  });

  return {
    channelMeta: {
      channelId,
      title: channelSnippet.title,
      description: channelSnippet.description?.substring(0, 300),
      thumbnail: channelSnippet.thumbnails?.high?.url,
      country: channelSnippet.country || "unknown",
      publishedAt: channelSnippet.publishedAt,
      subscribers: parseInt(channelStats.subscriberCount || 0),
      totalViews: parseInt(channelStats.viewCount || 0),
      videoCount: parseInt(channelStats.videoCount || 0),
    },
    videos,
  };
}

export function computeAnalytics(videos) {
  if (!videos || videos.length === 0) return null;

  const latest = videos[0];
  const historical = videos.slice(1); // everything except the latest

  if (historical.length === 0) return { latest, averages: null, comparison: null };

  const avg = (key) => {
    const vals = historical.map((v) => v.stats[key]).filter((n) => n !== null && !isNaN(n));
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };

  const avgViews = avg("views");
  const avgLikes = avg("likes");
  const avgComments = avg("comments");
  const avgDuration = historical.length
    ? Math.round(historical.reduce((a, v) => a + v.duration_seconds, 0) / historical.length)
    : null;

  const pct = (newVal, avgVal) => {
    if (!avgVal || avgVal === 0) return null;
    return parseFloat((((newVal - avgVal) / avgVal) * 100).toFixed(1));
  };

  const likeRatio = (v) =>
    v.stats.views > 0 ? parseFloat(((v.stats.likes / v.stats.views) * 100).toFixed(2)) : 0;

  const avgLikeRatio = historical.length
    ? parseFloat(
        (historical.reduce((a, v) => a + likeRatio(v), 0) / historical.length).toFixed(2)
      )
    : null;

  return {
    latest_video: {
      videoId: latest.videoId,
      title: latest.title,
      publishedAt: latest.publishedAt,
      thumbnail: latest.thumbnail.maxres,
      url: latest.url,
      duration_formatted: latest.duration_formatted,
    },
    averages: {
      views: avgViews,
      likes: avgLikes,
      comments: avgComments,
      duration_seconds: avgDuration,
      duration_formatted: formatDuration(avgDuration),
      like_ratio_pct: avgLikeRatio,
    },
    latest_stats: {
      views: latest.stats.views,
      likes: latest.stats.likes,
      comments: latest.stats.comments,
      duration_seconds: latest.duration_seconds,
      like_ratio_pct: likeRatio(latest),
    },
    delta: {
      views_pct: pct(latest.stats.views, avgViews),
      likes_pct: pct(latest.stats.likes, avgLikes),
      comments_pct: pct(latest.stats.comments, avgComments),
      like_ratio_pct: avgLikeRatio
        ? pct(likeRatio(latest), avgLikeRatio)
        : null,
    },
    note: "watch_time, saves, shares require YouTube Studio / Analytics OAuth — not available via public API",
  };
}

function parseDuration(iso) {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return (parseInt(m[1] || 0) * 3600) + (parseInt(m[2] || 0) * 60) + parseInt(m[3] || 0);
}

export function formatDuration(seconds) {
  if (!seconds) return "0:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function isNewVideo(publishedAt) {
  const diff = Date.now() - new Date(publishedAt).getTime();
  return diff < 48 * 60 * 60 * 1000;
}
