import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export interface AIResult {
  text: string;
  sources?: { title: string; uri: string }[];
}

/**
 * Transcribe Audio using gemini-3-flash-preview
 */
export const transcribeAudio = async (base64Audio: string, mimeType: string = 'audio/webm'): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Audio,
            },
          },
          {
            text: 'Transcribe this audio precisely.',
          },
        ],
      },
    });
    return response.text || "No transcription available.";
  } catch (error) {
    console.error("Transcription Error:", error);
    throw error;
  }
};

/**
 * Analyze Image using gemini-3-pro-preview
 */
export const analyzeImage = async (base64Image: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Image,
            },
          },
          {
            text: 'Analyze this image and provide historical context about the artifact or scene. Keep it concise.',
          },
        ],
      },
    });
    return response.text || "No analysis available.";
  } catch (error) {
    console.error("Image Analysis Error:", error);
    throw error;
  }
};

/**
 * Grounded Search using gemini-3-flash-preview with googleSearch
 */
export const searchGrounded = async (query: string): Promise<AIResult> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: query,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    // Extract sources if available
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
  } catch (error) {
    console.error("Search Error:", error);
    throw error;
  }
};