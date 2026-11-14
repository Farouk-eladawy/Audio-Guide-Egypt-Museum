import { ToursData } from '../types';

export interface ContentResponse {
  success: boolean;
  data?: ToursData;
  backgroundImages?: string[];
  message?: string;
}

// In-memory cache to store result during session
let cachedResponse: ContentResponse | null = null;
let fetchPromise: Promise<ContentResponse> | null = null;

export const fetchAudioContent = async (): Promise<ContentResponse> => {
  // 1. Return cached data if available
  if (cachedResponse) {
    return cachedResponse;
  }

  // 2. Return existing promise if a fetch is already in progress (deduplication)
  if (fetchPromise) {
    return fetchPromise;
  }

  // 3. Initiate new fetch
  fetchPromise = (async () => {
    try {
      const response = await fetch('/.netlify/functions/get-content');
      
      if (!response.ok) {
        const detail = await response.text();
        console.error(`Server returned ${response.status}: ${detail.slice(0, 300)}`);
        return { success: false, message: `Server error: ${response.status}` };
      }

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        return { success: false, message: "Invalid server response format" };
      }

      const result = await response.json();
      
      // Cache success results
      if (result.success) {
        cachedResponse = result;
      }
      
      return result;
    } catch (error) {
      console.error("Failed to fetch content:", error);
      return { success: false, message: "Network error loading content" };
    } finally {
      // Clear promise reference so subsequent failed calls can retry if needed
      fetchPromise = null;
    }
  })();

  return fetchPromise;
};