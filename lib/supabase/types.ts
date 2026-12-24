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
          author_key: "vinay" | "ririn" | null;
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
          author_key?: "vinay" | "ririn" | null;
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
          author_key?: "vinay" | "ririn" | null;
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
          author_key: "vinay" | "ririn" | null;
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
          author_key?: "vinay" | "ririn" | null;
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
          author_key?: "vinay" | "ririn" | null;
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
          couple_id?: string;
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
          couple_id?: string;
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
          couple_id?: string;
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
          couple_id?: string;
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
      photo_reactions: {
        Row: {
          id: string;
          photo_id: string;
          emoji: string;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          photo_id: string;
          emoji: string;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          photo_id?: string;
          emoji?: string;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_reactions_photo_id_fkey";
            columns: ["photo_id"];
            isOneToOne: false;
            referencedRelation: "photos";
            referencedColumns: ["id"];
          },
        ];
      };
      photo_comments: {
        Row: {
          id: string;
          photo_id: string;
          body: string;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          photo_id: string;
          body: string;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          photo_id?: string;
          body?: string;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_comments_photo_id_fkey";
            columns: ["photo_id"];
            isOneToOne: false;
            referencedRelation: "photos";
            referencedColumns: ["id"];
          },
        ];
      };
      entry_reactions: {
        Row: {
          id: string;
          entry_id: string;
          emoji: string;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          entry_id: string;
          emoji: string;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          entry_id?: string;
          emoji?: string;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "entry_reactions_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "diary_entries";
            referencedColumns: ["id"];
          },
        ];
      };
      entry_comments: {
        Row: {
          id: string;
          entry_id: string;
          body: string;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          entry_id: string;
          body: string;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          entry_id?: string;
          body?: string;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "entry_comments_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "diary_entries";
            referencedColumns: ["id"];
          },
        ];
      };
      game_prompts: {
        Row: {
          id: string;
          kind: "truth" | "dare";
          level: "sweet" | "deep" | "flirty";
          text_id: string;
          text_en: string;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          kind: "truth" | "dare";
          level: "sweet" | "deep" | "flirty";
          text_id: string;
          text_en?: string;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          kind?: "truth" | "dare";
          level?: "sweet" | "deep" | "flirty";
          text_id?: string;
          text_en?: string;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      game_history: {
        Row: {
          id: string;
          kind: "truth" | "dare";
          level: "sweet" | "deep" | "flirty";
          prompt_text: string;
          player_key: "vinay" | "ririn";
          outcome: "done" | "skipped";
          note: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          kind: "truth" | "dare";
          level: "sweet" | "deep" | "flirty";
          prompt_text: string;
          player_key: "vinay" | "ririn";
          outcome: "done" | "skipped";
          note?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          kind?: "truth" | "dare";
          level?: "sweet" | "deep" | "flirty";
          prompt_text?: string;
          player_key?: "vinay" | "ririn";
          outcome?: "done" | "skipped";
          note?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      booth_sessions: {
        Row: {
          id: string;
          layout: "split2" | "grid4" | "strip4";
          slots: Json;
          filter_key: string;
          frame_key: string;
          stamp_key: string;
          caption: string;
          status: "open" | "saved";
          created_by_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          layout: "split2" | "grid4" | "strip4";
          slots?: Json;
          filter_key?: string;
          frame_key?: string;
          stamp_key?: string;
          caption?: string;
          status?: "open" | "saved";
          created_by_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          layout?: "split2" | "grid4" | "strip4";
          slots?: Json;
          filter_key?: string;
          frame_key?: string;
          stamp_key?: string;
          caption?: string;
          status?: "open" | "saved";
          created_by_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      dream_items: {
        Row: {
          id: string;
          category: "japan_place" | "food_dish";
          region: string;
          title: string;
          note: string;
          halal_friendly: boolean;
          voucher_from: "vinay" | "ririn" | null;
          rating: number | null;
          is_done: boolean;
          photo_path: string | null;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          category: "japan_place" | "food_dish";
          region?: string;
          title: string;
          note?: string;
          halal_friendly?: boolean;
          voucher_from?: "vinay" | "ririn" | null;
          rating?: number | null;
          is_done?: boolean;
          photo_path?: string | null;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          category?: "japan_place" | "food_dish";
          region?: string;
          title?: string;
          note?: string;
          halal_friendly?: boolean;
          voucher_from?: "vinay" | "ririn" | null;
          rating?: number | null;
          is_done?: boolean;
          photo_path?: string | null;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      treat_orders: {
        Row: {
          id: string;
          from_person: "vinay" | "ririn";
          to_person: "vinay" | "ririn";
          country_code: string;
          platform: string;
          item_title: string;
          note: string;
          amount_label: string;
          status: "planned" | "ordered" | "on_the_way" | "delivered" | "loved";
          is_mystery: boolean;
          order_date: string;
          dream_item_id: string | null;
          photo_path: string | null;
          gallery_photo_id: string | null;
          reply_note: string;
          reply_emoji: string;
          replied_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          from_person: "vinay" | "ririn";
          to_person: "vinay" | "ririn";
          country_code?: string;
          platform?: string;
          item_title: string;
          note?: string;
          amount_label?: string;
          status?: "planned" | "ordered" | "on_the_way" | "delivered" | "loved";
          is_mystery?: boolean;
          order_date?: string;
          dream_item_id?: string | null;
          photo_path?: string | null;
          gallery_photo_id?: string | null;
          reply_note?: string;
          reply_emoji?: string;
          replied_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          from_person?: "vinay" | "ririn";
          to_person?: "vinay" | "ririn";
          country_code?: string;
          platform?: string;
          item_title?: string;
          note?: string;
          amount_label?: string;
          status?: "planned" | "ordered" | "on_the_way" | "delivered" | "loved";
          is_mystery?: boolean;
          order_date?: string;
          dream_item_id?: string | null;
          photo_path?: string | null;
          gallery_photo_id?: string | null;
          reply_note?: string;
          reply_emoji?: string;
          replied_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "treat_orders_dream_item_id_fkey";
            columns: ["dream_item_id"];
            isOneToOne: false;
            referencedRelation: "dream_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "treat_orders_gallery_photo_id_fkey";
            columns: ["gallery_photo_id"];
            isOneToOne: false;
            referencedRelation: "photos";
            referencedColumns: ["id"];
          },
        ];
      };
      love_coupons: {
        Row: {
          id: string;
          title: string;
          description: string;
          emoji: string;
          from_person: "vinay" | "ririn";
          to_person: "vinay" | "ririn";
          status: "available" | "redeemed" | "completed";
          redeem_note: string;
          redeemed_at: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string;
          emoji?: string;
          from_person: "vinay" | "ririn";
          to_person: "vinay" | "ririn";
          status?: "available" | "redeemed" | "completed";
          redeem_note?: string;
          redeemed_at?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string;
          emoji?: string;
          from_person?: "vinay" | "ririn";
          to_person?: "vinay" | "ririn";
          status?: "available" | "redeemed" | "completed";
          redeem_note?: string;
          redeemed_at?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      watchlist_items: {
        Row: {
          id: string;
          title: string;
          media_type: "movie" | "anime" | "kdrama" | "series";
          platform: string;
          status: "to_watch" | "watching" | "watched";
          rating: number | null;
          memory_note: string;
          watched_on: string | null;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          media_type?: "movie" | "anime" | "kdrama" | "series";
          platform?: string;
          status?: "to_watch" | "watching" | "watched";
          rating?: number | null;
          memory_note?: string;
          watched_on?: string | null;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          media_type?: "movie" | "anime" | "kdrama" | "series";
          platform?: string;
          status?: "to_watch" | "watching" | "watched";
          rating?: number | null;
          memory_note?: string;
          watched_on?: string | null;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      voice_notes: {
        Row: {
          id: string;
          title: string;
          mood: "morning" | "goodnight" | "calm" | "miss_you" | "warm";
          storage_path: string;
          duration_sec: number | null;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          mood?: "morning" | "goodnight" | "calm" | "miss_you" | "warm";
          storage_path: string;
          duration_sec?: number | null;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          mood?: "morning" | "goodnight" | "calm" | "miss_you" | "warm";
          storage_path?: string;
          duration_sec?: number | null;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      couple_countdowns: {
        Row: {
          id: string;
          title: string;
          target_date: string;
          emoji: string;
          is_yearly: boolean;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          target_date: string;
          emoji?: string;
          is_yearly?: boolean;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          target_date?: string;
          emoji?: string;
          is_yearly?: boolean;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      mood_checkins: {
        Row: {
          couple_id?: string;
          person_key: "vinay" | "ririn";
          mood_key: "calm" | "happy" | "tired" | "overthinking" | "missing" | "craving";
          note: string;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          couple_id?: string;
          person_key: "vinay" | "ririn";
          mood_key?: "calm" | "happy" | "tired" | "overthinking" | "missing" | "craving";
          note?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          person_key?: "vinay" | "ririn";
          mood_key?: "calm" | "happy" | "tired" | "overthinking" | "missing" | "craving";
          note?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      love_pulses: {
        Row: {
          id: string;
          from_person: "vinay" | "ririn";
          to_person: "vinay" | "ririn";
          message: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          from_person: "vinay" | "ririn";
          to_person: "vinay" | "ririn";
          message?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          from_person?: "vinay" | "ririn";
          to_person?: "vinay" | "ririn";
          message?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      sleep_status: {
        Row: {
          couple_id?: string;
          person_key: "vinay" | "ririn";
          state: "awake" | "sleepy" | "asleep";
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          couple_id?: string;
          person_key: "vinay" | "ririn";
          state?: "awake" | "sleepy" | "asleep";
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          person_key?: "vinay" | "ririn";
          state?: "awake" | "sleepy" | "asleep";
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      time_capsules: {
        Row: {
          id: string;
          title: string;
          body: string;
          unlock_date: string;
          seal_emoji: string;
          from_person: "vinay" | "ririn";
          to_person: "vinay" | "ririn";
          opened_at: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          body: string;
          unlock_date: string;
          seal_emoji?: string;
          from_person: "vinay" | "ririn";
          to_person: "vinay" | "ririn";
          opened_at?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          body?: string;
          unlock_date?: string;
          seal_emoji?: string;
          from_person?: "vinay" | "ririn";
          to_person?: "vinay" | "ririn";
          opened_at?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      life_moments: {
        Row: {
          id: string;
          chapter: "beginning" | "long_distance" | "wedding" | "first_home" | "adventures" | "forever";
          title: string;
          story: string;
          moment_date: string;
          emoji: string;
          photo_path: string | null;
          gallery_photo_id: string | null;
          is_milestone: boolean;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          chapter?: "beginning" | "long_distance" | "wedding" | "first_home" | "adventures" | "forever";
          title: string;
          story?: string;
          moment_date?: string;
          emoji?: string;
          photo_path?: string | null;
          gallery_photo_id?: string | null;
          is_milestone?: boolean;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          chapter?: "beginning" | "long_distance" | "wedding" | "first_home" | "adventures" | "forever";
          title?: string;
          story?: string;
          moment_date?: string;
          emoji?: string;
          photo_path?: string | null;
          gallery_photo_id?: string | null;
          is_milestone?: boolean;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "life_moments_gallery_photo_id_fkey";
            columns: ["gallery_photo_id"];
            isOneToOne: false;
            referencedRelation: "photos";
            referencedColumns: ["id"];
          },
        ];
      };
      couple_reminders: {
        Row: {
          id: string;
          title: string;
          note: string;
          remind_date: string;
          remind_time: string;
          repeat_rule: "once" | "monthly" | "yearly";
          category: "love" | "anniversary" | "care" | "call" | "gift";
          emoji: string;
          for_person: "both" | "vinay" | "ririn";
          is_done: boolean;
          last_done_date: string | null;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          note?: string;
          remind_date?: string;
          remind_time?: string;
          repeat_rule?: "once" | "monthly" | "yearly";
          category?: "love" | "anniversary" | "care" | "call" | "gift";
          emoji?: string;
          for_person?: "both" | "vinay" | "ririn";
          is_done?: boolean;
          last_done_date?: string | null;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          note?: string;
          remind_date?: string;
          remind_time?: string;
          repeat_rule?: "once" | "monthly" | "yearly";
          category?: "love" | "anniversary" | "care" | "call" | "gift";
          emoji?: string;
          for_person?: "both" | "vinay" | "ririn";
          is_done?: boolean;
          last_done_date?: string | null;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      meetup_steps: {
        Row: {
          id: string;
          phase: "prep" | "travel" | "first_day" | "dream";
          title: string;
          note: string;
          emoji: string;
          is_done: boolean;
          target_date: string | null;
          sort_order: number;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          phase?: "prep" | "travel" | "first_day" | "dream";
          title: string;
          note?: string;
          emoji?: string;
          is_done?: boolean;
          target_date?: string | null;
          sort_order?: number;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          phase?: "prep" | "travel" | "first_day" | "dream";
          title?: string;
          note?: string;
          emoji?: string;
          is_done?: boolean;
          target_date?: string | null;
          sort_order?: number;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      savings_goals: {
        Row: {
          id: string;
          title: string;
          emoji: string;
          currency: "INR" | "IDR" | "USD" | "JPY";
          target_amount: number;
          saved_amount: number;
          note: string;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          updated_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          emoji?: string;
          currency?: "INR" | "IDR" | "USD" | "JPY";
          target_amount: number;
          saved_amount?: number;
          note?: string;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          updated_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          emoji?: string;
          currency?: "INR" | "IDR" | "USD" | "JPY";
          target_amount?: number;
          saved_amount?: number;
          note?: string;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          updated_at?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          person_key: "vinay" | "ririn";
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          person_key: "vinay" | "ririn";
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          person_key?: "vinay" | "ririn";
          endpoint?: string;
          p256dh?: string;
          auth?: string;
          user_agent?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      custom_stickers: {
        Row: {
          id: string;
          kind: "sticker" | "emoji";
          label: string;
          shortcode: string;
          emoji_char: string | null;
          storage_path: string | null;
          style_tag: string;
          bg_color: string;
          author_key: "vinay" | "ririn";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          kind?: "sticker" | "emoji";
          label: string;
          shortcode?: string;
          emoji_char?: string | null;
          storage_path?: string | null;
          style_tag?: string;
          bg_color?: string;
          author_key: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          kind?: "sticker" | "emoji";
          label?: string;
          shortcode?: string;
          emoji_char?: string | null;
          storage_path?: string | null;
          style_tag?: string;
          bg_color?: string;
          author_key?: "vinay" | "ririn";
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      couples: {
        Row: {
          id: string;
          name: string;
          anniversary_date: string | null;
          invite_code: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          anniversary_date?: string | null;
          invite_code?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          anniversary_date?: string | null;
          invite_code?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      couple_members: {
        Row: {
          couple_id: string;
          user_id: string;
          display_name: string;
          role: "partner_a" | "partner_b";
          avatar_url: string | null;
          joined_at: string;
        };
        Insert: {
          couple_id: string;
          user_id: string;
          display_name: string;
          role: "partner_a" | "partner_b";
          avatar_url?: string | null;
          joined_at?: string;
        };
        Update: {
          couple_id?: string;
          user_id?: string;
          display_name?: string;
          role?: "partner_a" | "partner_b";
          avatar_url?: string | null;
          joined_at?: string;
        };
        Relationships: [];
      };
      game_rooms: {
        Row: {
          id: string;
          code: string;
          couple_id: string;
          game_slug: string;
          host_user_id: string;
          mode: "online" | "local" | "solo";
          status: "lobby" | "active" | "finished" | "expired";
          settings_json: Json;
          expires_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          couple_id: string;
          game_slug: string;
          host_user_id: string;
          mode?: "online" | "local" | "solo";
          status?: "lobby" | "active" | "finished" | "expired";
          settings_json?: Json;
          expires_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          couple_id?: string;
          game_slug?: string;
          host_user_id?: string;
          mode?: "online" | "local" | "solo";
          status?: "lobby" | "active" | "finished" | "expired";
          settings_json?: Json;
          expires_at?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      partner_preferences: {
        Row: {
          couple_id?: string;
          person_key: "vinay" | "ririn";
          country_code: string;
          fav_food_drinks: string;
          diet_spice_note: string;
          wishlist_gifts: string;
          sizes_colors: string;
          delivery_note: string;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          couple_id?: string;
          person_key: "vinay" | "ririn";
          country_code?: string;
          fav_food_drinks?: string;
          diet_spice_note?: string;
          wishlist_gifts?: string;
          sizes_colors?: string;
          delivery_note?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          person_key?: "vinay" | "ririn";
          country_code?: string;
          fav_food_drinks?: string;
          diet_spice_note?: string;
          wishlist_gifts?: string;
          sizes_colors?: string;
          delivery_note?: string;
          updated_by?: string | null;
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
