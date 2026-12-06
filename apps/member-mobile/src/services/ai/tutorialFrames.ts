/**
 * Offline 4-Keyframe Visual Exercise & Machine Tutorial Registry
 * Sourced from GYMDECK_AI_ML_MODEL-main/fud-ai/shared/workout-vectors
 */
import type { ImageSourcePropType } from 'react-native';

export type TutorialSequence = [ImageSourcePropType, ImageSourcePropType, ImageSourcePropType, ImageSourcePropType];

const SEQUENCES: Record<string, TutorialSequence> = {
  'ab_crunch_machine': [
    require('../../../assets/tutorials/ab_crunch_machine_0.png'),
    require('../../../assets/tutorials/ab_crunch_machine_1.png'),
    require('../../../assets/tutorials/ab_crunch_machine_2.png'),
    require('../../../assets/tutorials/ab_crunch_machine_3.png'),
  ],
  'ab_roller': [
    require('../../../assets/tutorials/ab_roller_0.png'),
    require('../../../assets/tutorials/ab_roller_1.png'),
    require('../../../assets/tutorials/ab_roller_2.png'),
    require('../../../assets/tutorials/ab_roller_3.png'),
  ],
  'arnold_dumbbell_press': [
    require('../../../assets/tutorials/arnold_dumbbell_press_0.png'),
    require('../../../assets/tutorials/arnold_dumbbell_press_1.png'),
    require('../../../assets/tutorials/arnold_dumbbell_press_2.png'),
    require('../../../assets/tutorials/arnold_dumbbell_press_3.png'),
  ],
  'band_assisted_pull_up': [
    require('../../../assets/tutorials/band_assisted_pull_up_0.png'),
    require('../../../assets/tutorials/band_assisted_pull_up_1.png'),
    require('../../../assets/tutorials/band_assisted_pull_up_2.png'),
    require('../../../assets/tutorials/band_assisted_pull_up_3.png'),
  ],
  'barbell_bench_press___medium_grip': [
    require('../../../assets/tutorials/barbell_bench_press___medium_grip_0.png'),
    require('../../../assets/tutorials/barbell_bench_press___medium_grip_1.png'),
    require('../../../assets/tutorials/barbell_bench_press___medium_grip_2.png'),
    require('../../../assets/tutorials/barbell_bench_press___medium_grip_3.png'),
  ],
  'barbell_curl': [
    require('../../../assets/tutorials/barbell_curl_0.png'),
    require('../../../assets/tutorials/barbell_curl_1.png'),
    require('../../../assets/tutorials/barbell_curl_2.png'),
    require('../../../assets/tutorials/barbell_curl_3.png'),
  ],
  'barbell_deadlift': [
    require('../../../assets/tutorials/barbell_deadlift_0.png'),
    require('../../../assets/tutorials/barbell_deadlift_1.png'),
    require('../../../assets/tutorials/barbell_deadlift_2.png'),
    require('../../../assets/tutorials/barbell_deadlift_3.png'),
  ],
  'barbell_squat': [
    require('../../../assets/tutorials/barbell_squat_0.png'),
    require('../../../assets/tutorials/barbell_squat_1.png'),
    require('../../../assets/tutorials/barbell_squat_2.png'),
    require('../../../assets/tutorials/barbell_squat_3.png'),
  ],
  'bent_over_barbell_row': [
    require('../../../assets/tutorials/bent_over_barbell_row_0.png'),
    require('../../../assets/tutorials/bent_over_barbell_row_1.png'),
    require('../../../assets/tutorials/bent_over_barbell_row_2.png'),
    require('../../../assets/tutorials/bent_over_barbell_row_3.png'),
  ],
  'butterfly': [
    require('../../../assets/tutorials/butterfly_0.png'),
    require('../../../assets/tutorials/butterfly_1.png'),
    require('../../../assets/tutorials/butterfly_2.png'),
    require('../../../assets/tutorials/butterfly_3.png'),
  ],
  'cable_crossover': [
    require('../../../assets/tutorials/cable_crossover_0.png'),
    require('../../../assets/tutorials/cable_crossover_1.png'),
    require('../../../assets/tutorials/cable_crossover_2.png'),
    require('../../../assets/tutorials/cable_crossover_3.png'),
  ],
  'cable_rope_overhead_triceps_extension': [
    require('../../../assets/tutorials/cable_rope_overhead_triceps_extension_0.png'),
    require('../../../assets/tutorials/cable_rope_overhead_triceps_extension_1.png'),
    require('../../../assets/tutorials/cable_rope_overhead_triceps_extension_2.png'),
    require('../../../assets/tutorials/cable_rope_overhead_triceps_extension_3.png'),
  ],
  'dips___chest_version': [
    require('../../../assets/tutorials/dips___chest_version_0.png'),
    require('../../../assets/tutorials/dips___chest_version_1.png'),
    require('../../../assets/tutorials/dips___chest_version_2.png'),
    require('../../../assets/tutorials/dips___chest_version_3.png'),
  ],
  'dumbbell_bench_press': [
    require('../../../assets/tutorials/dumbbell_bench_press_0.png'),
    require('../../../assets/tutorials/dumbbell_bench_press_1.png'),
    require('../../../assets/tutorials/dumbbell_bench_press_2.png'),
    require('../../../assets/tutorials/dumbbell_bench_press_3.png'),
  ],
  'ez_bar_skullcrusher': [
    require('../../../assets/tutorials/ez_bar_skullcrusher_0.png'),
    require('../../../assets/tutorials/ez_bar_skullcrusher_1.png'),
    require('../../../assets/tutorials/ez_bar_skullcrusher_2.png'),
    require('../../../assets/tutorials/ez_bar_skullcrusher_3.png'),
  ],
  'face_pull': [
    require('../../../assets/tutorials/face_pull_0.png'),
    require('../../../assets/tutorials/face_pull_1.png'),
    require('../../../assets/tutorials/face_pull_2.png'),
    require('../../../assets/tutorials/face_pull_3.png'),
  ],
  'goblet_squat': [
    require('../../../assets/tutorials/goblet_squat_0.png'),
    require('../../../assets/tutorials/goblet_squat_1.png'),
    require('../../../assets/tutorials/goblet_squat_2.png'),
    require('../../../assets/tutorials/goblet_squat_3.png'),
  ],
  'hammer_curls': [
    require('../../../assets/tutorials/hammer_curls_0.png'),
    require('../../../assets/tutorials/hammer_curls_1.png'),
    require('../../../assets/tutorials/hammer_curls_2.png'),
    require('../../../assets/tutorials/hammer_curls_3.png'),
  ],
  'hanging_leg_raise': [
    require('../../../assets/tutorials/hanging_leg_raise_0.png'),
    require('../../../assets/tutorials/hanging_leg_raise_1.png'),
    require('../../../assets/tutorials/hanging_leg_raise_2.png'),
    require('../../../assets/tutorials/hanging_leg_raise_3.png'),
  ],
  'hyperextensions_back_extensions': [
    require('../../../assets/tutorials/hyperextensions_back_extensions_0.png'),
    require('../../../assets/tutorials/hyperextensions_back_extensions_1.png'),
    require('../../../assets/tutorials/hyperextensions_back_extensions_2.png'),
    require('../../../assets/tutorials/hyperextensions_back_extensions_3.png'),
  ],
  'incline_dumbbell_curl': [
    require('../../../assets/tutorials/incline_dumbbell_curl_0.png'),
    require('../../../assets/tutorials/incline_dumbbell_curl_1.png'),
    require('../../../assets/tutorials/incline_dumbbell_curl_2.png'),
    require('../../../assets/tutorials/incline_dumbbell_curl_3.png'),
  ],
  'incline_dumbbell_press': [
    require('../../../assets/tutorials/incline_dumbbell_press_0.png'),
    require('../../../assets/tutorials/incline_dumbbell_press_1.png'),
    require('../../../assets/tutorials/incline_dumbbell_press_2.png'),
    require('../../../assets/tutorials/incline_dumbbell_press_3.png'),
  ],
  'leg_extensions': [
    require('../../../assets/tutorials/leg_extensions_0.png'),
    require('../../../assets/tutorials/leg_extensions_1.png'),
    require('../../../assets/tutorials/leg_extensions_2.png'),
    require('../../../assets/tutorials/leg_extensions_3.png'),
  ],
  'leg_press': [
    require('../../../assets/tutorials/leg_press_0.png'),
    require('../../../assets/tutorials/leg_press_1.png'),
    require('../../../assets/tutorials/leg_press_2.png'),
    require('../../../assets/tutorials/leg_press_3.png'),
  ],
  'lying_leg_curls': [
    require('../../../assets/tutorials/lying_leg_curls_0.png'),
    require('../../../assets/tutorials/lying_leg_curls_1.png'),
    require('../../../assets/tutorials/lying_leg_curls_2.png'),
    require('../../../assets/tutorials/lying_leg_curls_3.png'),
  ],
  'machine_shoulder_military_press': [
    require('../../../assets/tutorials/machine_shoulder_military_press_0.png'),
    require('../../../assets/tutorials/machine_shoulder_military_press_1.png'),
    require('../../../assets/tutorials/machine_shoulder_military_press_2.png'),
    require('../../../assets/tutorials/machine_shoulder_military_press_3.png'),
  ],
  'mountain_climbers': [
    require('../../../assets/tutorials/mountain_climbers_0.png'),
    require('../../../assets/tutorials/mountain_climbers_1.png'),
    require('../../../assets/tutorials/mountain_climbers_2.png'),
    require('../../../assets/tutorials/mountain_climbers_3.png'),
  ],
  'one_arm_dumbbell_row': [
    require('../../../assets/tutorials/one_arm_dumbbell_row_0.png'),
    require('../../../assets/tutorials/one_arm_dumbbell_row_1.png'),
    require('../../../assets/tutorials/one_arm_dumbbell_row_2.png'),
    require('../../../assets/tutorials/one_arm_dumbbell_row_3.png'),
  ],
  'one_arm_kettlebell_swings': [
    require('../../../assets/tutorials/one_arm_kettlebell_swings_0.png'),
    require('../../../assets/tutorials/one_arm_kettlebell_swings_1.png'),
    require('../../../assets/tutorials/one_arm_kettlebell_swings_2.png'),
    require('../../../assets/tutorials/one_arm_kettlebell_swings_3.png'),
  ],
  'plank': [
    require('../../../assets/tutorials/plank_0.png'),
    require('../../../assets/tutorials/plank_1.png'),
    require('../../../assets/tutorials/plank_2.png'),
    require('../../../assets/tutorials/plank_3.png'),
  ],
  'pushups': [
    require('../../../assets/tutorials/pushups_0.png'),
    require('../../../assets/tutorials/pushups_1.png'),
    require('../../../assets/tutorials/pushups_2.png'),
    require('../../../assets/tutorials/pushups_3.png'),
  ],
  'reverse_flyes': [
    require('../../../assets/tutorials/reverse_flyes_0.png'),
    require('../../../assets/tutorials/reverse_flyes_1.png'),
    require('../../../assets/tutorials/reverse_flyes_2.png'),
    require('../../../assets/tutorials/reverse_flyes_3.png'),
  ],
  'romanian_deadlift': [
    require('../../../assets/tutorials/romanian_deadlift_0.png'),
    require('../../../assets/tutorials/romanian_deadlift_1.png'),
    require('../../../assets/tutorials/romanian_deadlift_2.png'),
    require('../../../assets/tutorials/romanian_deadlift_3.png'),
  ],
  'seated_cable_rows': [
    require('../../../assets/tutorials/seated_cable_rows_0.png'),
    require('../../../assets/tutorials/seated_cable_rows_1.png'),
    require('../../../assets/tutorials/seated_cable_rows_2.png'),
    require('../../../assets/tutorials/seated_cable_rows_3.png'),
  ],
  'seated_calf_raise': [
    require('../../../assets/tutorials/seated_calf_raise_0.png'),
    require('../../../assets/tutorials/seated_calf_raise_1.png'),
    require('../../../assets/tutorials/seated_calf_raise_2.png'),
    require('../../../assets/tutorials/seated_calf_raise_3.png'),
  ],
  'side_lateral_raise': [
    require('../../../assets/tutorials/side_lateral_raise_0.png'),
    require('../../../assets/tutorials/side_lateral_raise_1.png'),
    require('../../../assets/tutorials/side_lateral_raise_2.png'),
    require('../../../assets/tutorials/side_lateral_raise_3.png'),
  ],
  'split_squat_with_dumbbells': [
    require('../../../assets/tutorials/split_squat_with_dumbbells_0.png'),
    require('../../../assets/tutorials/split_squat_with_dumbbells_1.png'),
    require('../../../assets/tutorials/split_squat_with_dumbbells_2.png'),
    require('../../../assets/tutorials/split_squat_with_dumbbells_3.png'),
  ],
  'standing_cable_wood_chop': [
    require('../../../assets/tutorials/standing_cable_wood_chop_0.png'),
    require('../../../assets/tutorials/standing_cable_wood_chop_1.png'),
    require('../../../assets/tutorials/standing_cable_wood_chop_2.png'),
    require('../../../assets/tutorials/standing_cable_wood_chop_3.png'),
  ],
  'standing_military_press': [
    require('../../../assets/tutorials/standing_military_press_0.png'),
    require('../../../assets/tutorials/standing_military_press_1.png'),
    require('../../../assets/tutorials/standing_military_press_2.png'),
    require('../../../assets/tutorials/standing_military_press_3.png'),
  ],
  'triceps_pushdown___rope_attachment': [
    require('../../../assets/tutorials/triceps_pushdown___rope_attachment_0.png'),
    require('../../../assets/tutorials/triceps_pushdown___rope_attachment_1.png'),
    require('../../../assets/tutorials/triceps_pushdown___rope_attachment_2.png'),
    require('../../../assets/tutorials/triceps_pushdown___rope_attachment_3.png'),
  ],
  'wide_grip_lat_pulldown': [
    require('../../../assets/tutorials/wide_grip_lat_pulldown_0.png'),
    require('../../../assets/tutorials/wide_grip_lat_pulldown_1.png'),
    require('../../../assets/tutorials/wide_grip_lat_pulldown_2.png'),
    require('../../../assets/tutorials/wide_grip_lat_pulldown_3.png'),
  ],
};

export const TUTORIAL_MAP: Record<string, TutorialSequence> = {
  'ex_bench_press': SEQUENCES['barbell_bench_press___medium_grip'],
  'ex_incline_dumbbell': SEQUENCES['incline_dumbbell_press'],
  'ex_cable_crossover': SEQUENCES['cable_crossover'],
  'ex_pec_deck': SEQUENCES['butterfly'],
  'ex_push_up': SEQUENCES['pushups'],
  'ex_chest_dip': SEQUENCES['dips___chest_version'],
  'ex_lat_pulldown': SEQUENCES['wide_grip_lat_pulldown'],
  'ex_barbell_bent_row': SEQUENCES['bent_over_barbell_row'],
  'ex_seated_cable_row': SEQUENCES['seated_cable_rows'],
  'ex_assisted_pullup': SEQUENCES['band_assisted_pull_up'],
  'ex_single_arm_db_row': SEQUENCES['one_arm_dumbbell_row'],
  'ex_back_extension': SEQUENCES['hyperextensions_back_extensions'],
  'ex_barbell_squat': SEQUENCES['barbell_squat'],
  'ex_romanian_deadlift': SEQUENCES['romanian_deadlift'],
  'ex_leg_press': SEQUENCES['leg_press'],
  'ex_leg_extension': SEQUENCES['leg_extensions'],
  'ex_lying_leg_curl': SEQUENCES['lying_leg_curls'],
  'ex_bulgarian_split_squat': SEQUENCES['split_squat_with_dumbbells'],
  'ex_seated_calf_raise': SEQUENCES['seated_calf_raise'],
  'ex_overhead_press': SEQUENCES['standing_military_press'],
  'ex_machine_shoulder_press': SEQUENCES['machine_shoulder_military_press'],
  'ex_lateral_raise': SEQUENCES['side_lateral_raise'],
  'ex_face_pull': SEQUENCES['face_pull'],
  'ex_arnold_press': SEQUENCES['arnold_dumbbell_press'],
  'ex_rear_delt_fly': SEQUENCES['reverse_flyes'],
  'ex_incline_bicep_curl': SEQUENCES['incline_dumbbell_curl'],
  'ex_barbell_curl': SEQUENCES['barbell_curl'],
  'ex_hammer_curl': SEQUENCES['hammer_curls'],
  'ex_tricep_rope_pushdown': SEQUENCES['triceps_pushdown___rope_attachment'],
  'ex_overhead_tricep_ext': SEQUENCES['cable_rope_overhead_triceps_extension'],
  'ex_skullcrusher': SEQUENCES['ez_bar_skullcrusher'],
  'ex_ab_crunch_machine': SEQUENCES['ab_crunch_machine'],
  'ex_ab_roller': SEQUENCES['ab_roller'],
  'ex_hanging_leg_raise': SEQUENCES['hanging_leg_raise'],
  'ex_cable_woodchopper': SEQUENCES['standing_cable_wood_chop'],
  'ex_plank': SEQUENCES['plank'],
  'ex_kettlebell_swing': SEQUENCES['one_arm_kettlebell_swings'],
  'ex_kettlebell_goblet_squat': SEQUENCES['goblet_squat'],
  'ex_burpee': SEQUENCES['mountain_climbers'],
  'ex_barbell_deadlift': SEQUENCES['barbell_deadlift'],
  'eq_ab_crunch': SEQUENCES['ab_crunch_machine'],
  'eq_assisted_pullup': SEQUENCES['band_assisted_pull_up'],
  'eq_back_extension': SEQUENCES['hyperextensions_back_extensions'],
  'eq_cable_crossover': SEQUENCES['cable_crossover'],
  'eq_lat_pulldown': SEQUENCES['wide_grip_lat_pulldown'],
  'eq_leg_extension': SEQUENCES['leg_extensions'],
  'eq_lying_leg_curl': SEQUENCES['lying_leg_curls'],
  'eq_pec_deck': SEQUENCES['butterfly'],
  'eq_seated_cable_row': SEQUENCES['seated_cable_rows'],
  'eq_shoulder_press': SEQUENCES['machine_shoulder_military_press'],
  'eq_calf_raise': SEQUENCES['seated_calf_raise'],
  'eq_barbell': SEQUENCES['barbell_bench_press___medium_grip'],
  'eq_dumbbell': SEQUENCES['dumbbell_bench_press'],
  'eq_kettlebell': SEQUENCES['one_arm_kettlebell_swings'],
  'eq_leg_press': SEQUENCES['leg_press'],
  'eq_roller_abs': SEQUENCES['ab_roller'],
  'SQUAT': SEQUENCES['barbell_squat'],
  'PUSH_UP': SEQUENCES['pushups'],
  'BICEP_CURL': SEQUENCES['barbell_curl'],
  'SHOULDER_PRESS': SEQUENCES['standing_military_press'],
  'LATERAL_RAISE': SEQUENCES['side_lateral_raise'],
};

export function getTutorialFrames(idOrName: string): TutorialSequence | undefined {
  if (TUTORIAL_MAP[idOrName]) return TUTORIAL_MAP[idOrName];
  const n = idOrName.toLowerCase();
  if (n.includes('incline') && (n.includes('dumbbell') || n.includes('bench'))) return TUTORIAL_MAP.ex_incline_dumbbell;
  if (n.includes('dumbbell') && n.includes('press')) return TUTORIAL_MAP.eq_dumbbell;
  if (n.includes('bench') || n.includes('chest press')) return TUTORIAL_MAP.ex_bench_press;
  if (n.includes('cable') && (n.includes('fly') || n.includes('cross'))) return TUTORIAL_MAP.ex_cable_crossover;
  if (n.includes('pec') || n.includes('butterfly')) return TUTORIAL_MAP.ex_pec_deck;
  if (n.includes('push-up') || n.includes('push up') || n.includes('hiit')) return TUTORIAL_MAP.ex_push_up;
  if (n.includes('dip')) return TUTORIAL_MAP.ex_chest_dip;
  if (n.includes('pulldown') || n.includes('lat')) return TUTORIAL_MAP.ex_lat_pulldown;
  if (n.includes('pull-up') || n.includes('pullup')) return TUTORIAL_MAP.ex_assisted_pullup;
  if (n.includes('cable row') || n.includes('seated row')) return TUTORIAL_MAP.ex_seated_cable_row;
  if (n.includes('row')) return TUTORIAL_MAP.ex_barbell_bent_row;
  if (n.includes('back extension') || n.includes('hyperextension')) return TUTORIAL_MAP.ex_back_extension;
  if (n.includes('dead lift') || n.includes('deadlift')) return TUTORIAL_MAP.ex_barbell_deadlift;
  if (n.includes('squat')) return TUTORIAL_MAP.ex_barbell_squat;
  if (n.includes('leg press')) return TUTORIAL_MAP.ex_leg_press;
  if (n.includes('leg extension')) return TUTORIAL_MAP.ex_leg_extension;
  if (n.includes('leg curl')) return TUTORIAL_MAP.ex_lying_leg_curl;
  if (n.includes('calf')) return TUTORIAL_MAP.ex_seated_calf_raise;
  if (n.includes('shoulder press') || n.includes('overhead press') || n.includes('military')) return TUTORIAL_MAP.ex_overhead_press;
  if (n.includes('lateral raise')) return TUTORIAL_MAP.ex_lateral_raise;
  if (n.includes('curl')) return TUTORIAL_MAP.ex_barbell_curl;
  if (n.includes('tricep') || n.includes('pushdown')) return TUTORIAL_MAP.ex_tricep_rope_pushdown;
  if (n.includes('kettlebell')) return TUTORIAL_MAP.ex_kettlebell_swing;
  if (n.includes('ab') || n.includes('crunch') || n.includes('plank')) return TUTORIAL_MAP.ex_plank;
  return undefined;
}
