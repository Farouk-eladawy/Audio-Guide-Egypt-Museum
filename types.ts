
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
  tourType: string; // Changed from Enum to string to support dynamic types from Baserow
  status: TicketStatus;
  guide?: 'GM' | 'PY';
  guideUrl?: string;
}

export interface AudioTrack {
  id: string;
  title: string;
  src: string[];
  images?: string[];
  category: string;
  order: number;
  description?: string; // New field for description (AI generated or from DB)
  generatedScript?: boolean; // Flag to indicate if script was AI generated
}

export interface AudioSection {
  id: string;
  titleKey: string;
  tracks: AudioTrack[];
}

export interface ToursData {
  [tourName: string]: AudioSection[];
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
