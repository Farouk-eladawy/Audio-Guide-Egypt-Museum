export interface AIResult {
  text: string;
  sources?: { title: string; uri: string }[];
}

const scriptCache: Record<string, string> = {};

async function ask(body: Record<string, unknown>, fallback: string): Promise<AIResult & { ok: boolean }> {
  try {
    const response = await fetch("/.netlify/functions/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || typeof data.text !== "string" || data.text.length === 0) {
      return { ok: false, text: fallback };
    }
    return {
      ok: true,
      text: data.text,
      sources: Array.isArray(data.sources) ? data.sources : undefined
    };
  } catch (error) {
    console.error("AI Service Error:", error);
    return { ok: false, text: fallback };
  }
}

export const transcribeAudio = async (base64Audio: string, mimeType: string = "audio/webm"): Promise<string> => {
  const result = await ask(
    { action: "transcribe", data: base64Audio, mimeType },
    "Transcription unavailable currently."
  );
  return result.text;
};

export const analyzeImage = async (base64Image: string): Promise<string> => {
  const result = await ask(
    { action: "analyze", data: base64Image },
    "Image analysis unavailable currently."
  );
  return result.text;
};

export const searchGrounded = async (query: string): Promise<AIResult> => {
  return ask({ action: "search", query }, "Could not connect to AI search.");
};

export const generateArtifactScript = async (
  title: string,
  category: string,
  language: string,
  existingScript?: string
): Promise<string> => {
  const cacheKey = `${language}_${title}_${category}`;
  if (scriptCache[cacheKey]) return scriptCache[cacheKey];

  const fallbackText = existingScript || "Description unavailable.";
  const result = await ask(
    { action: "script", title, category, language, existingScript },
    fallbackText
  );
  if (result.ok && result.text) scriptCache[cacheKey] = result.text;
  return result.text || fallbackText;
};
