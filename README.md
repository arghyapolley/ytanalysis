# 📈 FinanceYT Intel — Chrome Extension

> **Track, Analyse & Get Notified** about the Top 20 Global Finance YouTube Channels in real-time.

---

## 🌍 Channels Tracked (20 Total)

| Region | Channels |
|--------|----------|
| 🇮🇳 **India** | CA Rachana Ranade, Pranjal Kamra, Labour Law Advisor, Asset Yogi, Akshat Shrivastava |
| 🇺🇸 **USA** | Graham Stephan, Andrei Jikh, Meet Kevin, The Ramsey Show, Two Cents, Whiteboard Finance |
| 🇬🇧 **Europe** | Patrick Boyle, Mark Tilbury, Damien Talks Money |
| 🇦🇺 **Australia** | Rask Australia, Invest with Queenie |
| 🇨🇦 **Canada** | Heelan Associates |
| 🌍 **Global** | Minority Mindset, Nate O'Brien, Humphrey Yang |

---

## ✨ Features

### 📊 Analytics Dashboard
- Latest video thumbnails for all 20 channels
- Filter by region (India / USA / Europe / Australia / Canada / Global)
- Search channels by name or category
- `NEW` badge on videos published within the last 48 hours

### 📈 Per-Channel Analytics (Latest Video vs Channel Averages)
| Metric | Available |
|--------|-----------|
| 👁 Views | ✅ via YouTube Data API |
| 👍 Likes | ✅ via YouTube Data API |
| 💬 Comments | ✅ via YouTube Data API |
| ❤️ Like Ratio % | ✅ Calculated |
| ⏱ Video Duration | ✅ via YouTube Data API |
| ⏳ Watch Time | ⚠️ YouTube Studio only (OAuth required) |
| 🔖 Saves | ⚠️ YouTube Studio only (OAuth required) |
| 📤 Shares | ⚠️ YouTube Studio only (OAuth required) |

> Watch Time, Saves, and Shares are private metrics only accessible via YouTube Studio's internal Analytics OAuth. They cannot be fetched via the public YouTube Data API v3.

### 🤖 AI Analysis (Claude API — Optional)
- **Video Summary**: 2-3 sentence summary of what each video covers
- **Content Type**: Tutorial / Opinion / News Analysis / Explainer / etc.
- **Hook Analysis per video**: Type, effectiveness score, emotional trigger
- **Hook Pattern Analysis (Last 6 Months)**: Dominant hook types with frequency bars

### 🔔 Auto-Detection of New Videos
- Runs every 30 minutes (configurable: 15min / 30min / 1hr / 2hr / 6hr)
- Browser notification when new video is detected
- "New Videos" tab shows all recently detected uploads

### 📤 JSON Export
- Export per-channel or all channels as structured JSON
- Includes: channel meta, all videos, stats, AI analysis, hook patterns

---

## 🚀 Installation

### Step 1 — Load the extension in Chrome

1. Open Chrome → `chrome://extensions/`
2. Enable **Developer Mode** (toggle top-right)
3. Click **"Load unpacked"**
4. Select the `finance-yt-extension` folder
5. The extension icon appears in your toolbar

### Step 2 — Get a YouTube Data API v3 Key (Free)

1. Go to [Google Cloud Console](https://console.developers.google.com/)
2. Create a new project (or use existing)
3. Navigate to **APIs & Services → Library**
4. Search for **"YouTube Data API v3"** → Enable
5. Go to **APIs & Services → Credentials → Create Credentials → API Key**
6. Copy the key

> **Free quota**: 10,000 units/day. Fetching one channel's 20 videos costs ~3 units.

### Step 3 — Get a Claude API Key (Optional — for AI features)

1. Go to [console.anthropic.com](https://console.anthropic.com/)
2. Sign in → **API Keys → Create Key**
3. Copy the key (starts with `sk-ant-`)

### Step 4 — Configure Settings

1. Click the extension icon → **⚙️ Settings button** (or right-click → Options)
2. Paste your YouTube API key
3. Paste your Claude API key (optional)
4. Click **Save Keys**
5. Click **Test Connection** to verify

---

## 📦 JSON Output Format

```json
{
  "export_meta": {
    "tool": "FinanceYT Intel v1.0",
    "exported_at": "2025-03-16T10:00:00.000Z",
    "channel_id": "UCsvqVGtbbyHaMoevxPAq9Fg"
  },
  "channel": {
    "id": "UCsvqVGtbbyHaMoevxPAq9Fg",
    "name": "CA Rachana Ranade",
    "region": "India",
    "category": "Stock Market / Personal Finance",
    "live_data": {
      "subscribers": 4800000,
      "totalViews": 310000000,
      "videoCount": 620
    }
  },
  "analytics": {
    "latest_video": { "title": "...", "url": "...", "thumbnail": "..." },
    "averages": {
      "views": 250000,
      "likes": 8200,
      "comments": 430,
      "duration_formatted": "18:30"
    },
    "latest_stats": {
      "views": 312000,
      "likes": 9800,
      "comments": 520
    },
    "delta": {
      "views_pct": 24.8,
      "likes_pct": 19.5,
      "comments_pct": 20.9
    }
  },
  "hook_patterns_6m": {
    "dominant_hook_types": [
      { "type": "Question Hook", "frequency_pct": 40, "examples": ["..."] }
    ],
    "upload_consistency": "2x week",
    "top_performing_pattern": "...",
    "emotional_triggers_used": ["Curiosity", "FOMO", "Aspiration"]
  },
  "videos": [
    {
      "videoId": "...",
      "title": "...",
      "publishedAt": "2025-03-14T08:00:00Z",
      "thumbnail": { "medium": "...", "high": "...", "maxres": "..." },
      "duration_formatted": "22:15",
      "stats": { "views": 312000, "likes": 9800, "comments": 520 },
      "ai_analysis": {
        "summary": "...",
        "hook_analysis": {
          "predicted_hook_type": "FOMO Hook",
          "hook_effectiveness_score": 8,
          "emotional_trigger": "Fear of Missing Out"
        },
        "content_type": "Tutorial",
        "finance_subtopic": "Stock Market",
        "predicted_virality": "High"
      }
    }
  ]
}
```

---

## 🏗️ File Structure

```
finance-yt-extension/
├── manifest.json              # Chrome Extension MV3 manifest
├── popup.html                 # Main popup UI
├── options.html               # Settings page
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── styles/
│   └── popup.css              # Bloomberg Terminal dark UI
└── src/
    ├── popup.js               # Main popup controller
    ├── background.js          # Service worker (auto-detection)
    ├── channels-data.js       # 20 channel definitions
    ├── youtube-service.js     # YouTube Data API v3 client
    ├── claude-service.js      # Claude API (AI analysis)
    └── options.js             # Settings page logic
```

---

## ⚠️ Known Limitations

1. **Watch Time, Saves, Shares**: These metrics are only available in YouTube Studio (requires channel ownership + OAuth). The public YouTube Data API v3 does not expose them.

2. **Quota**: With 10,000 units/day free, you can fetch ~3,000 channel video lists daily. The extension fetches on-demand (not for all 20 channels automatically in background to preserve quota).

3. **Background auto-check**: Only checks the first 5 channels automatically every 30 minutes to preserve API quota. Open the extension and click "Fetch" per channel for full data.

4. **Transcript hooks**: Hook analysis is based on title/description pattern analysis (AI-inferred), not actual video transcripts. For exact hook text, manual review of the first 60 seconds is needed.

---

## 🔒 Privacy

- API keys are stored in `chrome.storage.sync` (encrypted by Chrome, synced across your devices)
- No data is sent to any third-party server except YouTube API and Anthropic API
- All channel data is cached locally in `chrome.storage.local`
