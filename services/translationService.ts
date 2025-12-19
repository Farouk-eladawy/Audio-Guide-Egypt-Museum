import { ToursData, AudioSection } from '../types';

// Cache for translated structures
const translationCache: Record<string, ToursData> = {};

/**
 * Translates the entire ToursData structure.
 */
export const translateToursData = async (
  data: ToursData, 
  targetLang: string
): Promise<ToursData> => {
  if (!data || Object.keys(data).length === 0) return {};
  
  // Create cache key based on language and number of tours
  const tourKeys = Object.keys(data).sort().join('_');
  const cacheKey = `${targetLang}_${tourKeys}`;
  
  if (translationCache[cacheKey]) {
    return translationCache[cacheKey];
  }

  // Flatten text to translate
  const tracksToTranslate: { tourKey: string; sectionIndex: number; trackIndex: number; text: string }[] = [];
  
  Object.keys(data).forEach(tourKey => {
    data[tourKey].forEach((section, sIdx) => {
      section.tracks.forEach((track, tIdx) => {
        if (track.title) {
          tracksToTranslate.push({
            tourKey,
            sectionIndex: sIdx,
            trackIndex: tIdx,
            text: track.title
          });
        }
      });
    });
  });

  if (tracksToTranslate.length === 0) return data;

  const texts = tracksToTranslate.map(t => t.text);
  
  try {
    const response = await fetch('/.netlify/functions/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts, targetLang }),
    });
    
    if (!response.ok) throw new Error('Translation request failed');

    const { translated } = await response.json();
    
    if (!translated || !Array.isArray(translated) || translated.length !== texts.length) {
      return data;
    }

    // Deep clone logic using JSON stringify/parse is safest/easiest for deep objects
    const newData = JSON.parse(JSON.stringify(data));

    tracksToTranslate.forEach((item, idx) => {
      newData[item.tourKey][item.sectionIndex].tracks[item.trackIndex].title = translated[idx];
    });

    translationCache[cacheKey] = newData;
    return newData;

  } catch (error) {
    console.error("Translation service error:", error);
    return data; 
  }
};

// Keep old function signature for backward compatibility if needed, but adapt it
export const translateSections = async (sections: AudioSection[], targetLang: string) => sections;
