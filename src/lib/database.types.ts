export type CommentStatus = "pending" | "approved" | "rejected";
export type VideoQuality = "720p" | "1080p" | "4K";
export type MediaAudioLanguage = "en" | "fr" | "es";
export type VideoContentType = "video/mp4" | "video/webm" | "video/quicktime";
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
export type ProductionJobStatus = "awaiting_approval" | "queued" | "running" | "completed" | "cancelled" | "failed" | "blocked_by_budget";
export type ProductionAdapterId = "browser-local" | "local-mac" | "remote-gpu" | "api";
import type { SocialPlatform } from "./social-platforms";
export type { SocialPlatform } from "./social-platforms";

export type Database = {
  public: {
    Tables: {
      episode_comments: {
        Row: { id: string; episode_id: string; display_name: string; body: string; status: CommentStatus; created_at: string };
        Insert: { episode_id: string; display_name: string; body: string; status?: CommentStatus };
        Update: { status?: CommentStatus };
        Relationships: [];
      };
      published_episodes: { Row: { id: string; published: boolean }; Insert: { id: string; published?: boolean }; Update: never; Relationships: [] };
      comment_rate_limits: { Row: { fingerprint_hash: string; next_allowed_at: string }; Insert: never; Update: never; Relationships: [] };
      media_admins: { Row: { user_id: string; created_at: string }; Insert: { user_id: string; created_at?: string }; Update: never; Relationships: [] };
      media_characters: {
        Row: { id: string; name: string; role: string; summary: string; scripture_references: string; portrait_url: string | null; sort_order: number; published: boolean; created_at: string; updated_at: string };
        Insert: { id: string; name: string; role: string; summary: string; scripture_references?: string; portrait_url?: string | null; sort_order?: number; published?: boolean };
        Update: { name?: string; role?: string; summary?: string; scripture_references?: string; portrait_url?: string | null; sort_order?: number; published?: boolean; updated_at?: string };
        Relationships: [];
      };
      media_team_members: {
        Row: { id: string; name: string; role: string; bio: string; role_fr: string; bio_fr: string; role_es: string; bio_es: string; profile_image_url: string | null; sort_order: number; published: boolean; created_at: string; updated_at: string };
        Insert: { id: string; name: string; role?: string; bio?: string; role_fr?: string; bio_fr?: string; role_es?: string; bio_es?: string; profile_image_url?: string | null; sort_order?: number; published?: boolean };
        Update: { name?: string; role?: string; bio?: string; role_fr?: string; bio_fr?: string; role_es?: string; bio_es?: string; profile_image_url?: string | null; sort_order?: number; published?: boolean; updated_at?: string };
        Relationships: [];
      };
      media_social_links: {
        Row: { id: string; platform: SocialPlatform; label: string; url: string; sort_order: number; published: boolean; created_at: string; updated_at: string };
        Insert: { id?: string; platform: SocialPlatform; label: string; url: string; sort_order?: number; published?: boolean; created_at?: string; updated_at?: string };
        Update: { platform?: SocialPlatform; label?: string; url?: string; sort_order?: number; published?: boolean; updated_at?: string };
        Relationships: [];
      };
      media_episodes: {
        Row: { id: string; title: string; description: string; scripture_reference: string | null; thumbnail_url: string | null; youtube_id: string | null; audio_language: MediaAudioLanguage; transcript_text: string | null; asl_interpretation_url: string | null; duration_seconds: number | null; episode_number: number; orientation: "landscape" | "portrait"; published: boolean; created_at: string; updated_at: string };
        Insert: { id: string; title: string; description?: string; scripture_reference?: string | null; thumbnail_url?: string | null; youtube_id?: string | null; audio_language?: MediaAudioLanguage; transcript_text?: string | null; asl_interpretation_url?: string | null; duration_seconds?: number | null; episode_number?: number; orientation?: "landscape" | "portrait"; published?: boolean };
        Update: { title?: string; description?: string; scripture_reference?: string | null; thumbnail_url?: string | null; youtube_id?: string | null; audio_language?: MediaAudioLanguage; transcript_text?: string | null; asl_interpretation_url?: string | null; duration_seconds?: number | null; episode_number?: number; orientation?: "landscape" | "portrait"; published?: boolean; updated_at?: string };
        Relationships: [];
      };
      media_captions: {
        Row: { id: string; episode_id: string; language: string; label: string; kind: "captions" | "subtitles"; storage_path: string; is_default: boolean; created_at: string };
        Insert: { id?: string; episode_id: string; language: string; label: string; kind?: "captions" | "subtitles"; storage_path: string; is_default?: boolean };
        Update: { language?: string; label?: string; kind?: "captions" | "subtitles"; storage_path?: string; is_default?: boolean };
        Relationships: [];
      };
      media_video_sources: {
        Row: { id: string; episode_id: string; quality: VideoQuality; storage_path: string; content_type: VideoContentType; size_bytes: number; created_at: string };
        Insert: { id?: string; episode_id: string; quality: VideoQuality; storage_path: string; content_type: VideoContentType; size_bytes: number };
        Update: { storage_path?: string; content_type?: VideoContentType; size_bytes?: number };
        Relationships: [];
      };
      media_playlists: {
        Row: { id: string; title: string; description: string; sort_order: number; published: boolean; created_at: string; updated_at: string };
        Insert: { id?: string; title: string; description?: string; sort_order?: number; published?: boolean };
        Update: { title?: string; description?: string; sort_order?: number; published?: boolean; updated_at?: string };
        Relationships: [];
      };
      art_gallery_images: {
        Row: { id: string; title: string; description: string; category: string; character_name: string | null; storage_path: string; width: number; height: number; sort_order: number; published: boolean; created_by: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; title: string; description?: string; category?: string; character_name?: string | null; storage_path: string; width: number; height: number; sort_order?: number; published?: boolean; created_by?: string | null };
        Update: { title?: string; description?: string; category?: string; character_name?: string | null; storage_path?: string; width?: number; height?: number; sort_order?: number; published?: boolean; created_by?: string | null; updated_at?: string };
        Relationships: [];
      };
      art_gallery_settings: {
        Row: { id: string; watermark_logo_path: string; watermark_position: "bottom-right" | "bottom-left" | "top-right" | "top-left"; watermark_opacity: number; watermark_scale: number; updated_at: string };
        Insert: { id?: string; watermark_logo_path?: string; watermark_position?: "bottom-right" | "bottom-left" | "top-right" | "top-left"; watermark_opacity?: number; watermark_scale?: number; updated_at?: string };
        Update: { watermark_logo_path?: string; watermark_position?: "bottom-right" | "bottom-left" | "top-right" | "top-left"; watermark_opacity?: number; watermark_scale?: number; updated_at?: string };
        Relationships: [];
      };
      media_playlist_items: {
        Row: { playlist_id: string; episode_id: string; sort_order: number };
        Insert: { playlist_id: string; episode_id: string; sort_order?: number };
        Update: { sort_order?: number };
        Relationships: [];
      };
      production_projects: {
        Row: { id: string; owner_id: string; title: string; script: string; document: Json; created_at: string; updated_at: string };
        Insert: { id?: string; owner_id: string; title: string; script?: string; document?: Json; created_at?: string; updated_at?: string };
        Update: { title?: string; script?: string; document?: Json; updated_at?: string };
        Relationships: [];
      };
      production_jobs: {
        Row: {
          id: string; project_id: string; owner_id: string; job_type: "assemble-timeline-preview"; provider: "browser-local";
          status: ProductionJobStatus; approval_required: boolean; estimated_cost_usd: number; budget_limit_usd: number;
          payload: Json; result: Json | null; error_message: string | null; approved_at: string | null;
          cancel_requested_at: string | null; started_at: string | null; completed_at: string | null; created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; project_id: string; owner_id: string; job_type: "assemble-timeline-preview"; provider?: "browser-local";
          status?: ProductionJobStatus; approval_required?: boolean; estimated_cost_usd?: number; budget_limit_usd?: number;
          payload?: Json; result?: Json | null; error_message?: string | null; approved_at?: string | null;
          cancel_requested_at?: string | null; started_at?: string | null; completed_at?: string | null; created_at?: string; updated_at?: string;
        };
        Update: {
          status?: ProductionJobStatus; estimated_cost_usd?: number; budget_limit_usd?: number; payload?: Json;
          result?: Json | null; error_message?: string | null; approved_at?: string | null; cancel_requested_at?: string | null;
          started_at?: string | null; completed_at?: string | null; updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      submit_episode_comment: { Args: { p_episode_id: string; p_display_name: string; p_body: string; p_fingerprint_hash: string }; Returns: { id: string; status: string; created_at: string }[] };
      check_newsletter_rate_limit: { Args: { p_fingerprint_hash: string }; Returns: boolean };
      is_media_admin: { Args: Record<string, never>; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
