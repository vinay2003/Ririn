export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      diary_entries: {
        Row: {
          id: string;
          title: string;
          body: string;
          mood: string;
          entry_date: string;
          language: string;
          created_at: string;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          title: string;
          body: string;
          mood?: string;
          entry_date?: string;
          language?: string;
          created_at?: string;
          created_by?: string | null;
        };
        Update: {
          id?: string;
          title?: string;
          body?: string;
          mood?: string;
          entry_date?: string;
          language?: string;
          created_at?: string;
          created_by?: string | null;
        };
        Relationships: [];
      };
      photos: {
        Row: {
          id: string;
          entry_id: string | null;
          milestone_key: string | null;
          storage_path: string;
          caption: string;
          taken_on: string | null;
          created_at: string;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          entry_id?: string | null;
          milestone_key?: string | null;
          storage_path: string;
          caption?: string;
          taken_on?: string | null;
          created_at?: string;
          created_by?: string | null;
        };
        Update: {
          id?: string;
          entry_id?: string | null;
          milestone_key?: string | null;
          storage_path?: string;
          caption?: string;
          taken_on?: string | null;
          created_at?: string;
          created_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "photos_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "diary_entries";
            referencedColumns: ["id"];
          },
        ];
      };
      comfort_notes: {
        Row: {
          id: string;
          mood_key: string;
          title_id: string;
          body_id: string;
          title_en: string;
          body_en: string;
          updated_at: string;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          mood_key: string;
          title_id: string;
          body_id: string;
          title_en: string;
          body_en: string;
          updated_at?: string;
          created_by?: string | null;
        };
        Update: {
          id?: string;
          mood_key?: string;
          title_id?: string;
          body_id?: string;
          title_en?: string;
          body_en?: string;
          updated_at?: string;
          created_by?: string | null;
        };
        Relationships: [];
      };
      songs: {
        Row: {
          id: string;
          title: string;
          artist: string;
          note: string;
          source_type: "upload" | "youtube" | "spotify" | "link";
          storage_path: string | null;
          external_url: string | null;
          created_at: string;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          title: string;
          artist?: string;
          note?: string;
          source_type: "upload" | "youtube" | "spotify" | "link";
          storage_path?: string | null;
          external_url?: string | null;
          created_at?: string;
          created_by?: string | null;
        };
        Update: {
          id?: string;
          title?: string;
          artist?: string;
          note?: string;
          source_type?: "upload" | "youtube" | "spotify" | "link";
          storage_path?: string | null;
          external_url?: string | null;
          created_at?: string;
          created_by?: string | null;
        };
        Relationships: [];
      };
      shared_locations: {
        Row: {
          id: string;
          person_key: string;
          display_name: string;
          lat: number;
          lng: number;
          accuracy: number | null;
          place_label: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          person_key: string;
          display_name: string;
          lat: number;
          lng: number;
          accuracy?: number | null;
          place_label?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          person_key?: string;
          display_name?: string;
          lat?: number;
          lng?: number;
          accuracy?: number | null;
          place_label?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
