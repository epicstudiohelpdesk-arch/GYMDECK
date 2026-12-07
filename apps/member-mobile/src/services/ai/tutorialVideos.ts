/**
 * GymDeck Member Mobile - HD Exercise Tutorial Video Registry
 * Maps exercise IDs to smooth 60fps MP4 tutorial URLs (CDN / S3 / R2).
 * When EXPO_PUBLIC_TUTORIAL_VIDEO_BASE_URL is configured or an exercise has an
 * explicit URL below, ExerciseTutorialPlayer streams hardware-accelerated MP4
 * via expo-video; otherwise it falls back to the offline studio keyframe stage.
 */

const BASE_VIDEO_URL = (process.env.EXPO_PUBLIC_TUTORIAL_VIDEO_BASE_URL || '').replace(/\/+$/, '');

/**
 * Optional per-exercise MP4 overrides (e.g. Veo / Studio-rendered loops).
 */
export const EXERCISE_VIDEO_URLS: Record<string, string> = {};

/**
 * Resolves an MP4 video URL for a given exercise or machine ID, or null if none is configured.
 */
export function getTutorialVideoUrl(itemId: string): string | null {
  if (!itemId) return null;
  if (EXERCISE_VIDEO_URLS[itemId]) {
    return EXERCISE_VIDEO_URLS[itemId];
  }
  if (BASE_VIDEO_URL) {
    const safeId = itemId.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
    return `${BASE_VIDEO_URL}/${safeId}.mp4`;
  }
  return null;
}
