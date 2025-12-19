import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.API_KEY;
if (!apiKey) {
    console.warn("GoogleGenAI: API Key is missing!");
}

const ai = new GoogleGenAI({ apiKey: apiKey });

export interface AIResult {
  text: string;
  sources?: { title: string; uri: string }[];
}

/**
 * Transcribe Audio
 */
export const transcribeAudio = async (base64Audio: string, mimeType: string = 'audio/webm'): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { mimeType: mimeType, data: base64Audio } },
          { text: 'Transcribe this audio precisely.' },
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
 * Analyze Image
 */
export const analyzeImage = async (base64Image: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
          { text: 'Analyze this image and provide historical context about the artifact or scene. Keep it concise.' },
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
 * Grounded Search
 */
export const searchGrounded = async (query: string): Promise<AIResult> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: query,
      config: { 
        tools: [{ googleSearch: {} }] 
      },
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
    console.error("Search Error:", error);
    // Provide a more descriptive error if possible
    let msg = error.message || "Unknown error";
    if (msg.includes("API key")) msg = "API Key Invalid/Missing";
    else if (msg.includes("404")) msg = "Model Not Found";
    else if (msg.includes("400")) msg = "Bad Request (Tool Config)";
    
    throw new Error(msg);
  }
};

/**
 * Auto-Generate Script/Description for an Artifact
 * Used when database description is missing.
 */
export const generateArtifactScript = async (title: string, category: string, language: string): Promise<string> => {
  try {
    const prompt = `
      You are an expert Egyptologist tour guide. 
      Generate a short, engaging, and historically accurate script (approx 100 words) for an audio guide about: "${title}" located in the "${category}" section.
      Output language: ${language}.
      Focus on key historical facts, dynasty, and artistic significance.
      Format: Plain text.
    `;
    
    // Using flash model for speed and cost effectiveness
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });

    return response.text || "";
  } catch (error) {
    console.error("Script Generation Error:", error);
    return "";
  }
};