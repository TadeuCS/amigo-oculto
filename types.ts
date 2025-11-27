/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

export interface Participant {
  id: string;
  name: string;
  addedBy: string; // The session ID of the user who added this participant
  gifteeId?: string; // The ID of the person they need to give a gift to
  desiredGift?: string; // Optional gift suggestion
  hasViewed?: boolean; // Whether the user has acknowledged seeing the result
}

export interface Event {
  code: string;
  description: string;
  minPrice: number;
  date: string;
  participants: Participant[];
  isDrawn: boolean;
  creatorId: string;
}

export interface GiftSuggestion {
  title: string;
  reason: string;
}