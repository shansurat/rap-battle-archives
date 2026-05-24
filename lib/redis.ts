import { Redis } from "@upstash/redis";

if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
  console.warn("Upstash Redis environment variables are missing. Caching will be disabled.");
}

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || "",
  token: process.env.UPSTASH_REDIS_REST_TOKEN || "",
});

// Cache keys helper
export const CACHE_KEYS = {
  transcription: (videoId: string) => `transcription:${videoId}`,
  transcriptionStatus: (assemblyId: string) => `transcription_status:${assemblyId}`,
  chapterStatus: (videoId: string) => `chapter_status:${videoId}`,
};
