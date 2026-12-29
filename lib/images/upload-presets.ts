import type Compressor from "compressorjs";

export type ImageUploadPresetName =
  | "avatar"
  | "logoSquare"
  | "logoContain"
  | "poster"
  | "posterAnalysis"
  | "battleCover";

/**
 * Shared client-side WebP compression presets for Supabase Storage uploads.
 * Keeps stored assets right-sized so direct (unoptimized) delivery stays fast
 * without incurring Vercel or Supabase image transformation costs.
 */
export const IMAGE_UPLOAD_PRESETS = {
  avatar: {
    quality: 0.82,
    width: 800,
    height: 800,
    resize: "cover",
    mimeType: "image/webp",
  },
  logoSquare: {
    quality: 0.82,
    width: 512,
    height: 512,
    resize: "cover",
    mimeType: "image/webp",
  },
  logoContain: {
    quality: 0.82,
    maxWidth: 512,
    maxHeight: 512,
    mimeType: "image/webp",
  },
  poster: {
    quality: 0.8,
    maxWidth: 1200,
    maxHeight: 1600,
    mimeType: "image/webp",
  },
  posterAnalysis: {
    quality: 0.82,
    maxWidth: 1200,
    maxHeight: 1600,
    mimeType: "image/webp",
  },
  battleCover: {
    quality: 0.8,
    width: 1280,
    height: 720,
    resize: "cover",
    mimeType: "image/webp",
  },
} as const satisfies Record<ImageUploadPresetName, Compressor.Options>;
