import { ToursData } from '../types';

export interface ContentResponse {
  success: boolean;
  data?: ToursData;
  backgroundImages?: string[];
  message?: string;
}

export const fetchAudioContent = async (): Promise<ContentResponse> => {
  try {
    const response = await fetch('/.netlify/functions/get-content');
    
    if (!response.ok) {
      console.error(`Server returned ${response.status}: ${response.statusText}`);
      return { success: false, message: `Server error: ${response.status}` };
    }

    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      return { success: false, message: "Invalid server response format" };
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Failed to fetch content:", error);
    return { success: false, message: "Network error loading content" };
  }
};