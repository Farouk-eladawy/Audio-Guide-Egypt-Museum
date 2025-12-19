import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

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
  } catch (error) {
    console.error("Search Error:", error);
    throw error;
  }
};

/**
 * Auto-Generate Script/Description for an Artifact
 * Used when database description is missing OR needs translation.
 */
export const generateArtifactScript = async (
  title: string, 
  category: string, 
  language: string,
  existingScript?: string
): Promise<string> => {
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
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });

    return response.text || "";
  } catch (error) {
    console.error("Script Generation Error:", error);
    return existingScript || ""; // Fallback to original if translation fails
  }
};