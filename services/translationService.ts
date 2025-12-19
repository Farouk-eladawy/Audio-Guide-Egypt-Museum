import { AudioSection } from '../types';

// Simple in-memory cache to store translated results
// Key: `${language}_${first_track_id}` (assuming first track ID represents the dataset version mostly)
// Or better: Store the entire translated structure mapped by language.
const translationCache: Record<string, AudioSection[]> = {};

/**
 * Translates a list of AudioSections using the backend API.
 */
export const translateSections = async (
  sections: AudioSection[], 
  targetLang: string
): Promise<AudioSection[]> => {
  if (!sections || sections.length === 0) return [];
  // NOTE: We removed the check `if (targetLang === 'en')` to ensure English content 
  // is also standardized/translated if the source DB contains mixed languages (Arabic/English).

  // 1. Check Cache
  // We create a simple cache key based on language and the ID of the first section/track to identify the dataset
  const cacheKey = `${targetLang}_${sections[0]?.id}_${sections.length}`;
  
  if (translationCache[cacheKey]) {
    console.log(`Returning cached translation for ${targetLang}`);
    return translationCache[cacheKey];
  }

  // 2. Flatten: Extract all track titles that need translation
  const tracksToTranslate: { sectionIndex: number; trackIndex: number; text: string }[] = [];
  
  sections.forEach((section, sIdx) => {
    section.tracks.forEach((track, tIdx) => {
      // Only translate if title exists
      if (track.title) {
        tracksToTranslate.push({
          sectionIndex: sIdx,
          trackIndex: tIdx,
          text: track.title
        });
      }
    });
  });

  if (tracksToTranslate.length === 0) return sections;

  const texts = tracksToTranslate.map(t => t.text);
  
  try {
    // 3. Call the Netlify Function
    const response = await fetch('/.netlify/functions/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts, targetLang }),
    });
    
    if (!response.ok) throw new Error('Translation request failed');

    const { translated } = await response.json();
    
    if (!translated || !Array.isArray(translated) || translated.length !== texts.length) {
      console.warn("Translation count mismatch or invalid format. Returning original.");
      return sections;
    }

    // 4. Reconstruct: Clone sections and apply translations
    const newSections = JSON.parse(JSON.stringify(sections)); // Deep clone

    tracksToTranslate.forEach((item, idx) => {
      newSections[item.sectionIndex].tracks[item.trackIndex].title = translated[idx];
    });

    // 5. Save to Cache
    translationCache[cacheKey] = newSections;

    return newSections;

  } catch (error) {
    console.error("Translation service error:", error);
    // On error, return original English content gracefully
    return sections; 
  }
};