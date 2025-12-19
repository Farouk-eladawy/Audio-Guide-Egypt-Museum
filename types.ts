export enum LanguageCode {
  AR = 'ar',
  EN = 'en',
  FR = 'fr',
  ES = 'es',
  DE = 'de',
  IT = 'it',
  ZH = 'zh',
  JA = 'ja'
}

export enum TourType {
  MUSEUM = 'Museum',
  CITADEL = 'Citadel',
  BOTH = 'Both'
}

export enum TicketStatus {
  ACTIVE = 'Active',
  USED = 'Used',
  EXPIRED = 'Expired',
  CANCELLED = 'Cancelled'
}

export interface TicketData {
  ticketId: string;
  dateTrip: string;
  customerName?: string;
  language: LanguageCode;
  tourType: TourType;
  status: TicketStatus;
}

export interface AudioTrack {
  id: string;
  title: string; // The key for translation
  src: string[]; // Changed to array of strings
  images?: string[]; // Array of image URLs for this track
  category: string; // Section ID
  order: number;
}

export interface AudioSection {
  id: string;
  titleKey: string;
  tracks: AudioTrack[];
}

export interface AuthResponse {
  success: boolean;
  error?: string;
  message?: string;
  ticket?: TicketData;
  status?: string;
}

export interface TranslationMap {
  [key: string]: {
    [key: string]: string;
  };
}