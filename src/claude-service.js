// Claude (Anthropic) API — AI Analysis Service

const CLAUDE_API = "https://api.anthropic.com/v1/messages";
const CLAUDE_MODEL = "claude-sonnet-4-20250514";


export async function analyzeVideo(video, claudeApiKey) {
  const prompt = `You are a YouTube finance content analyst. Analyze this finance YouTube video and return ONLY a valid JSON object.

VIDEO DETAILS:
Title: ${video.title}
Channel: ${video.channelTitle}
Published: ${video.publishedAt}
Duration: ${video.duration_formatted}
Description (first 500 chars): ${video.description}
Tags: ${(video.tags || []).slice(0, 10).join(", ")}

Return this exact JSON structure (no markdown, no explanation, pure JSON):
{
  "summary": "2-3 sentence summary of what this video likely covers based on title/description",
  "main_topic": "Single line — core financial topic",
  "target_audience": "Who this video is for",
  "hook_analysis": {
    "predicted_hook_type": "One of: Question Hook / Bold Claim / Curiosity Gap / Story Hook / Stat Hook / Controversy Hook / FOMO Hook",
    "hook_effectiveness_score": 8,
    "hook_description": "What the hook likely does in the first 30-60 seconds based on title patterns",
    "emotional_trigger": "Primary emotion targeted (Fear of Missing Out / Curiosity / Urgency / Aspiration / etc.)"
  },
  "content_type": "One of: Tutorial / Opinion / News Analysis / Case Study / Interview / List / Explainer",
  "monetization_signals": ["list", "of", "detected", "signals"],
  "seo_keywords": ["top", "5", "keywords"],
  "predicted_virality": "Low / Medium / High",
  "finance_subtopic": "e.g. Stock Market / Tax / Real Estate / Crypto / Budgeting / Passive Income"
}`;

  const res = await fetch(CLAUDE_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": claudeApiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: 800,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Claude API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const raw = data.content?.[0]?.text || "{}";

  try {
    return JSON.parse(raw.replace(/```json|```/g, "").trim());
  } catch {
    return { error: "Failed to parse AI response", raw };
  }
}

export async function analyzeHookPatterns(channelName, videos6Months, claudeApiKey) {
  if (!videos6Months || videos6Months.length === 0) return null;

  const titleList = videos6Months
    .slice(0, 20)
    .map((v, i) => `${i + 1}. "${v.title}" (${new Date(v.publishedAt).toLocaleDateString()})`)
    .join("\n");

  const prompt = `You are an expert YouTube content strategist analyzing hook patterns for finance creators.

Channel: ${channelName}
Analyzing last 6 months of video titles:
${titleList}

Return ONLY valid JSON (no markdown):
{
  "dominant_hook_types": [
    {"type": "Question Hook", "frequency_pct": 35, "examples": ["title1", "title2"]},
    {"type": "FOMO Hook", "frequency_pct": 25, "examples": ["title1"]}
  ],
  "title_formulas": [
    "Formula 1 description",
    "Formula 2 description"
  ],
  "emotional_triggers_used": ["Fear", "Curiosity", "Aspiration"],
  "avg_title_word_count": 8,
  "trending_topics_6m": ["topic1", "topic2", "topic3"],
  "upload_consistency": "Daily / 3x week / Weekly / Bi-weekly / Irregular",
  "hook_evolution": "How their hook strategy has changed over these 6 months",
  "top_performing_pattern": "The single most common high-engagement title pattern",
  "recommendations": ["Improvement 1", "Improvement 2"]
}`;

  const res = await fetch(CLAUDE_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": claudeApiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) return null;

  const data = await res.json();
  const raw = data.content?.[0]?.text || "{}";

  try {
    return JSON.parse(raw.replace(/```json|```/g, "").trim());
  } catch {
    return null;
  }
}
