import { AudioSection } from '../types';

export interface ContentResponse {
  success: boolean;
  data?: {
    museum: AudioSection[];
    citadel: AudioSection[];
  };
  message?: string;
}

export const fetchAudioContent = async (): Promise<ContentResponse> => {
  try {
    const response = await fetch('/.netlify/functions/get-content');
    
    // Check if response is successful
    if (!response.ok) {
      console.error(`Server returned ${response.status}: ${response.statusText}`);
      try {
        const text = await response.text();
        console.error('Response body:', text);
      } catch (e) { /* ignore */ }
      return { success: false, message: `Server error: ${response.status}` };
    }

    // Check Content-Type header
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const text = await response.text();
      console.error('Received non-JSON response:', text.substring(0, 100)); // Log first 100 chars
      return { success: false, message: "Invalid server response format" };
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Failed to fetch content:", error);
    return { success: false, message: "Network error loading content" };
  }
};