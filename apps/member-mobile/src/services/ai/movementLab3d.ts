/**
 * GymDeck Member Mobile - Movement Lab 3D Anatomy Exercise Registry
 * Maps ONLY exact matching ExerciseDB, PoseCoach, and Machine IDs to
 * movement-lab-main 3D demonstrations. Exercises without an exact 3D model
 * return null so the player displays only the 2D view.
 */

const MOVEMENT_LAB_BASE_URL = (
  process.env.EXPO_PUBLIC_MOVEMENT_LAB_URL || 'https://movement-lab.pages.dev'
).replace(/\/+$/, '');

export const MOVEMENT_LAB_SLUG_MAP: Record<string, string> = {
  // Chest (exact matches)
  ex_bench_press: 'bench',
  ex_push_up: 'pushup',

  // Back (exact matches)
  ex_lat_pulldown: 'lat-pulldown',
  ex_barbell_bent_row: 'row',
  ex_seated_cable_row: 'cable-row',
  ex_assisted_pullup: 'pullup',
  ex_single_arm_db_row: 'dumbbell-row',

  // Legs (exact matches)
  ex_barbell_squat: 'squat',
  ex_romanian_deadlift: 'barbell-rdl',
  ex_leg_extension: 'leg-extension',
  ex_bulgarian_split_squat: 'dumbbell-split-squat',
  ex_kettlebell_goblet_squat: 'goblet-squat',
  ex_barbell_deadlift: 'deadlift',

  // Shoulders (exact matches)
  ex_overhead_press: 'press',
  ex_machine_shoulder_press: 'machine-shoulder-press',
  ex_lateral_raise: 'lateral-raise',
  ex_face_pull: 'face-pull',
  ex_rear_delt_fly: 'reverse-fly',

  // Arms (exact matches)
  ex_barbell_curl: 'curl',
  ex_hammer_curl: 'hammer-curl',
  ex_tricep_rope_pushdown: 'cable-pushdown',

  // Core (exact matches)
  ex_plank: 'plank',

  // PoseCoach & Machine aliases (exact matches)
  SQUAT: 'squat',
  PUSH_UP: 'pushup',
  BICEP_CURL: 'curl',
  SHOULDER_PRESS: 'press',
  LATERAL_RAISE: 'lateral-raise',
  'Barbell Flat Bench Press': 'bench',
  'Barbell Back Squat': 'squat',
  'Standard Bodyweight Push-Up': 'pushup',
  'Standing Barbell Bicep Curl': 'curl',
  'Standing Military Overhead Press': 'press',
  'Conventional Barbell Deadlift': 'deadlift',
};

export function getMovementLabSlug(itemId: string): string | null {
  if (!itemId) return null;
  if (MOVEMENT_LAB_SLUG_MAP[itemId]) {
    return MOVEMENT_LAB_SLUG_MAP[itemId];
  }
  return null;
}

export function getMovementLab3dUrl(itemId: string): string | null {
  const slug = getMovementLabSlug(itemId);
  if (!slug) return null;
  return `${MOVEMENT_LAB_BASE_URL}/en/exercises/${slug}/`;
}
