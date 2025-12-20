import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export interface AIResult {
  text: string;
  sources?: { title: string; uri: string }[];
}

// --- Simple In-Memory Cache ---
const scriptCache: Record<string, string> = {};

/**
 * Helper to handle API calls with error handling for Quota Exceeded
 */
const safeGenerate = async (call: () => Promise<any>, fallback: string): Promise<any> => {
    try {
        return await call();
    } catch (error: any) {
        if (error.message?.includes('429') || error.status === 429 || error.message?.includes('Quota exceeded')) {
            console.warn("Gemini API Quota Exceeded. Using fallback.");
            return { text: fallback + "\n\n(Note: AI service is temporarily busy. Showing original content.)" };
        }
        console.error("AI Service Error:", error);
        return { text: fallback };
    }
};

/**
 * Transcribe Audio
 */
export const transcribeAudio = async (base64Audio: string, mimeType: string = 'audio/webm'): Promise<string> => {
  return (await safeGenerate(async () => {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025', // Optimized for audio
        contents: {
            parts: [
            { inlineData: { mimeType: mimeType, data: base64Audio } },
            { text: 'Transcribe this audio precisely.' },
            ],
        },
    });
    return response;
  }, "Transcription unavailable currently.")).text;
};

/**
 * Analyze Image
 */
export const analyzeImage = async (base64Image: string): Promise<string> => {
   return (await safeGenerate(async () => {
        const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview', // Switch to Flash for speed/cost if Pro is hitting limits
        contents: {
            parts: [
            { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
            { text: 'Analyze this image and provide historical context about the artifact or scene. Keep it concise.' },
            ],
        },
        });
        return response;
   }, "Image analysis unavailable currently.")).text;
};

/**
 * Grounded Search
 */
export const searchGrounded = async (query: string): Promise<AIResult> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: query,
      config: { tools: [{ googleSearch: {} }] },
    });

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = chunks
      .filter((c: any) => c.web)
      .map((c: any) => ({
        title: c.web.title,
        uri: c.web.uri,
      }));

    return {
      text: response.text || "No answer found.",
      sources: sources.length > 0 ? sources : undefined
    };
  } catch (error: any) {
    if (error.message?.includes('429')) {
        return { text: "System is busy (Quota Limit). Please try again in a minute." };
    }
    console.error("Search Error:", error);
    return { text: "Could not connect to AI search." };
  }
};

/**
 * Auto-Generate Script/Description for an Artifact
 * Includes Caching to reduce API calls.
 */
export const generateArtifactScript = async (
  title: string, 
  category: string, 
  language: string,
  existingScript?: string
): Promise<string> => {
  
  // 1. Check Cache
  const cacheKey = `${language}_${title}_${category}`;
  if (scriptCache[cacheKey]) {
      return scriptCache[cacheKey];
  }

  // 2. Prepare Fallback
  // If we have an existing script and we fail to translate, return the existing one.
  const fallbackText = existingScript || "Description unavailable.";

  try {
    let prompt = "";

    if (existingScript && existingScript.length > 10) {
        // Translation Mode
        prompt = `
          You are a professional translator for a museum audio guide.
          Translate the following script to ${language}.
          Keep the tone engaging, educational, and preserve the historical accuracy.
          Do not add commentary, just translate.
          
          Original Script:
          "${existingScript}"
        `;
    } else {
        // Generation Mode
        prompt = `
          You are an expert Egyptologist tour guide. 
          Generate a short, engaging, and historically accurate script (approx 100 words) for an audio guide about: "${title}" located in the "${category}" section.
          Output language: ${language}.
          Focus on key historical facts, dynasty, and artistic significance.
          Format: Plain text.
        `;
    }
    
    // Using flash model for speed and cost effectiveness
    // Added retry logic or graceful fail handled by try/catch
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });

    const resultText = response.text || "";
    
    // 3. Save to Cache if successful
    if (resultText) {
        scriptCache[cacheKey] = resultText;
    }

    return resultText;

  } catch (error: any) {
    console.error("Script Generation Error:", error);
    
    // If quota exceeded, return fallback but notify console
    if (error.message?.includes('429') || error.status === 429) {
        console.warn("Using fallback description due to API Quota.");
        return fallbackText;
    }
    
    return fallbackText; 
  }
};