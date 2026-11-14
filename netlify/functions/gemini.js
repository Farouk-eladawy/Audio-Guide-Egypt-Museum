const JSON_HEADERS = { "Content-Type": "application/json" };
const AUDIO_MODEL = "gemini-2.5-flash-native-audio-preview-09-2025";
const TEXT_MODEL = "gemini-3-flash-preview";
const MAX_MEDIA = 4000000;

function reply(statusCode, body) {
  return { statusCode, headers: JSON_HEADERS, body: JSON.stringify(body) };
}

function textOf(data) {
  const candidate = data && data.candidates && data.candidates[0];
  const parts = candidate && candidate.content && candidate.content.parts;
  if (!Array.isArray(parts)) return "";
  return parts.map((part) => part.text || "").join("");
}

function sourcesOf(data) {
  const candidate = data && data.candidates && data.candidates[0];
  const meta = candidate && (candidate.groundingMetadata || candidate.grounding_metadata);
  const chunks = meta && (meta.groundingChunks || meta.grounding_chunks);
  if (!Array.isArray(chunks)) return [];
  return chunks
    .filter((chunk) => chunk.web && chunk.web.uri)
    .map((chunk) => ({ title: chunk.web.title || chunk.web.uri, uri: chunk.web.uri }));
}

function fallbackFor(action) {
  if (action === "search") return "Could not connect to AI search.";
  if (action === "transcribe") return "Transcription unavailable currently.";
  if (action === "analyze") return "Image analysis unavailable currently.";
  return "Description unavailable.";
}

async function generate(apiKey, model, body) {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify(body)
    }
  );
  const data = await response.json().catch(() => ({}));
  if (response.status === 429) {
    const error = new Error("quota");
    error.status = 429;
    throw error;
  }
  if (!response.ok) {
    throw new Error("Gemini " + response.status);
  }
  return { text: textOf(data), sources: sourcesOf(data) };
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return reply(405, { text: "Method Not Allowed" });

  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.error("API_KEY is missing");
    return reply(500, { text: "AI service is not configured." });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (error) {
    return reply(400, { text: "Invalid request" });
  }

  try {
    if (payload.action === "transcribe") {
      if (typeof payload.data !== "string" || payload.data.length === 0 || payload.data.length > MAX_MEDIA) {
        return reply(400, { text: "Transcription unavailable currently." });
      }
      const result = await generate(apiKey, AUDIO_MODEL, {
        contents: [{
          parts: [
            { inline_data: { mime_type: payload.mimeType || "audio/webm", data: payload.data } },
            { text: "Transcribe this audio precisely." }
          ]
        }]
      });
      return reply(200, { text: result.text || "Transcription unavailable currently." });
    }

    if (payload.action === "analyze") {
      if (typeof payload.data !== "string" || payload.data.length === 0 || payload.data.length > MAX_MEDIA) {
        return reply(400, { text: "Image analysis unavailable currently." });
      }
      const result = await generate(apiKey, TEXT_MODEL, {
        contents: [{
          parts: [
            { inline_data: { mime_type: "image/jpeg", data: payload.data } },
            { text: "Analyze this image and provide historical context about the artifact or scene. Keep it concise." }
          ]
        }]
      });
      return reply(200, { text: result.text || "Image analysis unavailable currently." });
    }

    if (payload.action === "search") {
      const query = typeof payload.query === "string" ? payload.query.trim().slice(0, 500) : "";
      if (!query) return reply(400, { text: "Could not connect to AI search." });
      const result = await generate(apiKey, TEXT_MODEL, {
        contents: [{ parts: [{ text: query }] }],
        tools: [{ google_search: {} }]
      });
      return reply(200, {
        text: result.text || "No answer found.",
        sources: result.sources.length > 0 ? result.sources : undefined
      });
    }

    if (payload.action === "script") {
      const title = typeof payload.title === "string" ? payload.title.slice(0, 200) : "";
      const category = typeof payload.category === "string" ? payload.category.slice(0, 200) : "";
      const language = typeof payload.language === "string" ? payload.language.slice(0, 40) : "";
      const existingScript = typeof payload.existingScript === "string" ? payload.existingScript.slice(0, 8000) : "";
      const prompt = existingScript.length > 10
        ? "You are a professional translator for a museum audio guide. Translate the following script to " + language + ". Keep the tone engaging, educational, and preserve the historical accuracy. Do not add commentary, just translate.\n\nOriginal Script:\n\"" + existingScript + "\""
        : "You are an expert Egyptologist tour guide. Generate a short, engaging, and historically accurate script (approx 100 words) for an audio guide about: \"" + title + "\" located in the \"" + category + "\" section. Output language: " + language + ". Focus on key historical facts, dynasty, and artistic significance. Format: Plain text.";
      const result = await generate(apiKey, TEXT_MODEL, {
        contents: [{ parts: [{ text: prompt }] }]
      });
      return reply(200, { text: result.text || "" });
    }

    return reply(400, { text: "Unknown action" });
  } catch (error) {
    console.error("Gemini function error:", error.status || error.message);
    if (error.status === 429) {
      const busy = payload.action === "search"
        ? "System is busy (Quota Limit). Please try again in a minute."
        : "AI service is temporarily busy. Showing original content.";
      return reply(200, { text: busy });
    }
    return reply(200, { text: fallbackFor(payload.action) });
  }
};
