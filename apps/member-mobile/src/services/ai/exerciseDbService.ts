/**
 * GymDeck Member Mobile - ExerciseDB Movement Encyclopedia Service
 * Ported from GYMDECK_AI_ML_MODEL/exercisedb-api-main
 * Comprehensive offline indexed exercise catalog with biomechanical instructions & MMKV bookmarks
 */

import { MMKV } from 'react-native-mmkv';
import { ExerciseDbItem } from './types';

export const EXERCISE_DATABASE: ExerciseDbItem[] = [
  // CHEST
  {
    id: 'ex_bench_press',
    name: 'Barbell Flat Bench Press',
    bodyPart: 'Chest',
    targetMuscle: 'Pectoralis Major',
    secondaryMuscles: ['Triceps', 'Anterior Deltoids'],
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    defaultSetsReps: '4 sets × 6-10 reps',
    caloriesPerSet: 14,
    instructions: [
      'Lie flat on bench with eyes positioned directly under the racked bar.',
      'Grip the bar slightly wider than shoulder width with thumbs wrapped around.',
      'Retract and depress shoulder blades, planting feet firmly into the floor.',
      'Unrack and lower bar smoothly to lower-mid sternum, elbows at ~45°.',
      'Press explosively back to lockout without flaring elbows.',
    ],
    tips: ['Keep wrists stacked over elbows.', 'Never bounce the bar off your chest.'],
  },
  {
    id: 'ex_incline_dumbbell',
    name: 'Incline Dumbbell Chest Press',
    bodyPart: 'Chest',
    targetMuscle: 'Upper Chest (Clavicular Head)',
    secondaryMuscles: ['Front Deltoids', 'Triceps'],
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 8-12 reps',
    caloriesPerSet: 12,
    instructions: [
      'Set bench to a 30-degree incline.',
      'Kick dumbbells up to shoulder height using your knees as you lie back.',
      'Press weights straight up until arms are extended.',
      'Lower slowly over 3 seconds until dumbbells reach chest level.',
    ],
    tips: ['Keep incline around 30° to maximize upper chest activation.'],
  },
  {
    id: 'ex_cable_crossover',
    name: 'High-to-Low Cable Crossover',
    bodyPart: 'Chest',
    targetMuscle: 'Lower Pectoralis Major',
    secondaryMuscles: ['Anterior Deltoids', 'Serratus Anterior'],
    equipment: 'Cable',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 12-15 reps',
    caloriesPerSet: 9,
    instructions: [
      'Set dual pulleys above shoulder height with D-handles.',
      'Step forward into a split stance with slight torso lean.',
      'Sweep hands downward and inward across waist with soft elbows.',
      'Squeeze chest peak for 1 second before controlling open.',
    ],
    tips: ['Maintain constant elbow bend; imagine hugging a tree.'],
  },
  {
    id: 'ex_pec_deck',
    name: 'Seated Pec Deck Machine Fly',
    bodyPart: 'Chest',
    targetMuscle: 'Inner & Mid Chest',
    secondaryMuscles: ['Anterior Deltoids'],
    equipment: 'Machine',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 12-15 reps',
    caloriesPerSet: 9,
    instructions: [
      'Adjust seat so handles align with mid-chest level.',
      'Sit tall with shoulder blades pressed into backrest.',
      'Bring handles together smoothly in front of sternum.',
      'Control eccentric return until a comfortable chest stretch.',
    ],
    tips: ['Lead with elbows rather than flexing wrists forward.'],
  },
  {
    id: 'ex_push_up',
    name: 'Standard Bodyweight Push-Up',
    bodyPart: 'Chest',
    targetMuscle: 'Pectoralis Major',
    secondaryMuscles: ['Triceps', 'Anterior Deltoids', 'Core'],
    equipment: 'Bodyweight',
    difficulty: 'Beginner',
    defaultSetsReps: '4 sets × 15-20 reps',
    caloriesPerSet: 10,
    poseCoachExercise: 'PUSH_UP',
    instructions: [
      'Place hands slightly wider than shoulders, body in rigid plank line.',
      'Brace glutes and abs so hips never sag or pike.',
      'Lower chest until 1 inch from floor with elbows tucked ~45°.',
      'Push floor away cleanly to full arm extension.',
    ],
    tips: ['Keep neck neutral looking slightly ahead of fingertips.'],
  },
  {
    id: 'ex_chest_dip',
    name: 'Weighted Chest Dips',
    bodyPart: 'Chest',
    targetMuscle: 'Lower Pectorals',
    secondaryMuscles: ['Triceps', 'Anterior Deltoids'],
    equipment: 'Bodyweight',
    difficulty: 'Intermediate',
    defaultSetsReps: '3 sets × 8-12 reps',
    caloriesPerSet: 12,
    instructions: [
      'Grip parallel bars firmly and lift body to lockout.',
      'Lean torso ~25° forward and bend knees behind you.',
      'Lower slowly until shoulders descend slightly below elbows.',
      'Press smoothly back up without locking joints harshly.',
    ],
    tips: ['Forward torso angle shifts tension from triceps into lower pecs.'],
  },

  // BACK
  {
    id: 'ex_lat_pulldown',
    name: 'Wide-Grip Lat Pulldown',
    bodyPart: 'Back',
    targetMuscle: 'Latissimus Dorsi',
    secondaryMuscles: ['Biceps', 'Rhomboids', 'Teres Major'],
    equipment: 'Cable',
    difficulty: 'Beginner',
    defaultSetsReps: '4 sets × 10-12 reps',
    caloriesPerSet: 11,
    instructions: [
      'Lock thighs snugly under roller pads.',
      'Grip bar slightly outside shoulder width with thumbless or standard grip.',
      'Depress shoulders, then drive elbows down toward hips to bring bar to upper chest.',
      'Pause briefly, then control weight back to full overhead stretch.',
    ],
    tips: ['Never pull behind the neck.', 'Avoid rocking excessively backward.'],
  },
  {
    id: 'ex_barbell_bent_row',
    name: 'Barbell Bent-Over Row',
    bodyPart: 'Back',
    targetMuscle: 'Mid-Back & Rhomboids',
    secondaryMuscles: ['Lats', 'Biceps', 'Rear Delts', 'Erectors'],
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    defaultSetsReps: '4 sets × 8-10 reps',
    caloriesPerSet: 15,
    instructions: [
      'Hinge forward at hips until torso is ~45° to the floor.',
      'Grip bar just outside shoulder width with flat back.',
      'Pull bar toward lower ribs/navel by driving elbows back.',
      'Squeeze upper back for 1 second, then lower under full control.',
    ],
    tips: ['Keep lower back neutral; avoid jerking with legs.'],
  },
  {
    id: 'ex_seated_cable_row',
    name: 'Seated Neutral-Grip Cable Row',
    bodyPart: 'Back',
    targetMuscle: 'Middle Trapezius & Rhomboids',
    secondaryMuscles: ['Lats', 'Biceps', 'Rear Delts'],
    equipment: 'Cable',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 10-12 reps',
    caloriesPerSet: 11,
    instructions: [
      'Brace feet on platform with knees slightly soft.',
      'Reach forward for V-bar while keeping lumbar spine flat.',
      'Pull handle into stomach while squeezing shoulder blades together.',
      'Extend arms slowly back to start without rounding lower back.',
    ],
    tips: ['Lead the pull with your shoulder blades, not biceps.'],
  },
  {
    id: 'ex_assisted_pullup',
    name: 'Pull-Up / Assisted Pull-Up',
    bodyPart: 'Back',
    targetMuscle: 'Latissimus Dorsi',
    secondaryMuscles: ['Biceps', 'Mid-Back', 'Core'],
    equipment: 'Machine',
    difficulty: 'Intermediate',
    defaultSetsReps: '3 sets × 8-12 reps',
    caloriesPerSet: 13,
    instructions: [
      'Select appropriate assistance or use bodyweight bar.',
      'Initiate pull from dead hang by depressing shoulder blades.',
      'Drive chest toward the bar until chin clears smoothly.',
      'Lower for 2 full seconds to full extension.',
    ],
    tips: ['Control the eccentric lower to build pull-up strength rapidly.'],
  },
  {
    id: 'ex_single_arm_db_row',
    name: 'Single-Arm Dumbbell Row',
    bodyPart: 'Back',
    targetMuscle: 'Latissimus Dorsi',
    secondaryMuscles: ['Rhomboids', 'Rear Delts', 'Biceps'],
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 10 reps/side',
    caloriesPerSet: 11,
    instructions: [
      'Brace one knee and hand onto a flat bench, torso parallel to floor.',
      'Let dumbbell hang vertically at full arm extension.',
      'Pull dumbbell smoothly back in an arc toward your hip pocket.',
      'Lower completely without twisting your torso.',
    ],
    tips: ['Think "elbow to hip" rather than pulling straight vertically.'],
  },
  {
    id: 'ex_back_extension',
    name: '45° Back Hyperextension',
    bodyPart: 'Back',
    targetMuscle: 'Erector Spinae & Lower Back',
    secondaryMuscles: ['Glutes', 'Hamstrings'],
    equipment: 'Machine',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 12-15 reps',
    caloriesPerSet: 9,
    instructions: [
      'Position pad just below hip crease so pelvis can hinge freely.',
      'Cross arms over chest or hold a plate lightly.',
      'Hinge down with neutral spine until feeling a hamstring stretch.',
      'Contract glutes and spinal erectors to rise back to straight alignment.',
    ],
    tips: ['Stop at neutral alignment; do not hyperextend backwards.'],
  },

  // LEGS
  {
    id: 'ex_barbell_squat',
    name: 'Barbell Back Squat',
    bodyPart: 'Legs',
    targetMuscle: 'Quadriceps & Glutes',
    secondaryMuscles: ['Hamstrings', 'Adductors', 'Core'],
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    defaultSetsReps: '4 sets × 6-10 reps',
    caloriesPerSet: 18,
    poseCoachExercise: 'SQUAT',
    instructions: [
      'Set bar across upper traps and unrack cleanly.',
      'Take shoulder-width stance with toes angled ~20° out.',
      'Brace core tight and descend until thighs reach parallel or below.',
      'Drive through mid-foot cleanly while keeping chest tall.',
    ],
    tips: ['Push knees out in line with toes.', 'Brace before every rep.'],
  },
  {
    id: 'ex_romanian_deadlift',
    name: 'Romanian Deadlift (RDL)',
    bodyPart: 'Legs',
    targetMuscle: 'Hamstrings & Glutes',
    secondaryMuscles: ['Erector Spinae', 'Forearms'],
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    defaultSetsReps: '3 sets × 8-10 reps',
    caloriesPerSet: 16,
    instructions: [
      'Hold barbell at thigh height with soft 15° knee bend.',
      'Keep knees fixed and push hips straight back toward the wall behind you.',
      'Slide bar down shins until deep hamstring stretch at mid-shin.',
      'Snap hips forward forcefully to upright lockout.',
    ],
    tips: ['Imagine closing a car door with your hips.'],
  },
  {
    id: 'ex_leg_press',
    name: '45-Degree Incline Leg Press',
    bodyPart: 'Legs',
    targetMuscle: 'Quadriceps & Glutes',
    secondaryMuscles: ['Hamstrings', 'Calves'],
    equipment: 'Machine',
    difficulty: 'Beginner',
    defaultSetsReps: '4 sets × 10-12 reps',
    caloriesPerSet: 15,
    instructions: [
      'Plant feet shoulder-width in middle of footplate.',
      'Release safety handles and lower sled until knees reach ~90-100°.',
      'Press strongly through whole foot back toward top.',
      'Keep slight softness in knees at top lockout.',
    ],
    tips: ['Never let lower back lift or curl off the seat pad.'],
  },
  {
    id: 'ex_leg_extension',
    name: 'Seated Leg Extension',
    bodyPart: 'Legs',
    targetMuscle: 'Quadriceps',
    secondaryMuscles: ['Rectus Femoris'],
    equipment: 'Machine',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 12-15 reps',
    caloriesPerSet: 9,
    instructions: [
      'Align knee pivot directly with machine axis of rotation.',
      'Grip side handles to anchor pelvis onto seat.',
      'Extend legs smoothly to near-lockout, squeezing quads 1 second.',
      'Lower weight over 3 seconds without letting stack drop.',
    ],
    tips: ['Point toes slightly upward to keep peak tension on quads.'],
  },
  {
    id: 'ex_lying_leg_curl',
    name: 'Lying Machine Leg Curl',
    bodyPart: 'Legs',
    targetMuscle: 'Hamstrings',
    secondaryMuscles: ['Calves (Gastrocnemius)'],
    equipment: 'Machine',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 12 reps',
    caloriesPerSet: 9,
    instructions: [
      'Lie face down with ankle pad just above heels.',
      'Press hips gently into bench so pelvis does not rise.',
      'Curl ankles toward glutes cleanly.',
      'Control 3-second lowering phase to near full extension.',
    ],
    tips: ['Keep glutes engaged so hips stay anchored on the bench.'],
  },
  {
    id: 'ex_bulgarian_split_squat',
    name: 'Dumbbell Bulgarian Split Squat',
    bodyPart: 'Legs',
    targetMuscle: 'Quads & Glute Maximus',
    secondaryMuscles: ['Core', 'Hamstrings', 'Balance'],
    equipment: 'Dumbbells',
    difficulty: 'Intermediate',
    defaultSetsReps: '3 sets × 10 reps/leg',
    caloriesPerSet: 14,
    instructions: [
      'Place laces of rear foot atop a flat bench.',
      'Stand ~2 feet forward with front foot planted flat.',
      'Lower back knee straight toward floor until front thigh is parallel.',
      'Drive through front heel to stand.',
    ],
    tips: ['Lean torso forward slightly for extra glute emphasis.'],
  },
  {
    id: 'ex_seated_calf_raise',
    name: 'Seated Calf Raise',
    bodyPart: 'Legs',
    targetMuscle: 'Soleus & Calves',
    secondaryMuscles: ['Gastrocnemius'],
    equipment: 'Machine',
    difficulty: 'Beginner',
    defaultSetsReps: '4 sets × 15-20 reps',
    caloriesPerSet: 7,
    instructions: [
      'Place balls of feet on edge of footplate, pad snugly above knees.',
      'Drop heels slowly into deep 2-second stretch at bottom.',
      'Push powerfully onto big toes to peak ankle extension.',
      'Hold top squeeze for 1 second every rep.',
    ],
    tips: ['Full bottom stretch triggers maximal calf growth; never bounce.'],
  },

  // SHOULDERS
  {
    id: 'ex_overhead_press',
    name: 'Standing Military Overhead Press',
    bodyPart: 'Shoulders',
    targetMuscle: 'Anterior & Lateral Deltoids',
    secondaryMuscles: ['Triceps', 'Upper Chest', 'Core'],
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    defaultSetsReps: '4 sets × 6-10 reps',
    caloriesPerSet: 13,
    poseCoachExercise: 'SHOULDER_PRESS',
    instructions: [
      'Rest bar across front delts with forearms vertical.',
      'Squeeze glutes and brace abs hard.',
      'Tuck chin slightly and press bar straight vertically overhead.',
      'Push head through gently once bar clears forehead for strong lockout.',
    ],
    tips: ['Avoid leaning backwards; brace glutes to stabilize spine.'],
  },
  {
    id: 'ex_machine_shoulder_press',
    name: 'Seated Shoulder Press Machine',
    bodyPart: 'Shoulders',
    targetMuscle: 'Anterior Deltoids',
    secondaryMuscles: ['Lateral Delts', 'Triceps'],
    equipment: 'Machine',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 10-12 reps',
    caloriesPerSet: 11,
    poseCoachExercise: 'SHOULDER_PRESS',
    instructions: [
      'Adjust seat so handles begin slightly above shoulder height.',
      'Keep back and head lightly braced on pad.',
      'Press handles overhead just short of elbow snap.',
      'Lower smoothly to ear level.',
    ],
    tips: ['Keep elbows slightly forward (~20°) instead of flared wide.'],
  },
  {
    id: 'ex_lateral_raise',
    name: 'Standing Dumbbell Lateral Raise',
    bodyPart: 'Shoulders',
    targetMuscle: 'Lateral Deltoids (Side Delts)',
    secondaryMuscles: ['Upper Trapezius'],
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    defaultSetsReps: '4 sets × 12-15 reps',
    caloriesPerSet: 8,
    poseCoachExercise: 'LATERAL_RAISE',
    instructions: [
      'Hold dumbbells at sides with slight 10° forward lean.',
      'Sweep arms out to the sides leading with elbows.',
      'Raise until arms reach parallel to floor.',
      'Lower slowly over 2 seconds without letting weights bounce.',
    ],
    tips: ['Keep shoulders depressed away from ears to isolate side delts.'],
  },
  {
    id: 'ex_face_pull',
    name: 'Cable Rope Face Pull',
    bodyPart: 'Shoulders',
    targetMuscle: 'Posterior Deltoids & External Rotators',
    secondaryMuscles: ['Mid Traps', 'Rhomboids'],
    equipment: 'Cable',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 15 reps',
    caloriesPerSet: 8,
    instructions: [
      'Set rope at upper chest / eye level.',
      'Grab rope with thumbs pointing backward toward you.',
      'Pull center of rope toward nose while pulling hands apart.',
      'Finish in a double-biceps pose before controlling return.',
    ],
    tips: ['Essential for posture and rotator cuff longevity.'],
  },
  {
    id: 'ex_arnold_press',
    name: 'Seated Arnold Dumbbell Press',
    bodyPart: 'Shoulders',
    targetMuscle: 'All Three Deltoid Heads',
    secondaryMuscles: ['Triceps', 'Upper Traps'],
    equipment: 'Dumbbells',
    difficulty: 'Intermediate',
    defaultSetsReps: '3 sets × 10 reps',
    caloriesPerSet: 12,
    poseCoachExercise: 'SHOULDER_PRESS',
    instructions: [
      'Start with dumbbells in front of chest, palms facing you.',
      'Open elbows outward while rotating palms forward as you press overhead.',
      'Reverse the rotation cleanly back to start.',
    ],
    tips: ['Keep smooth fluid rotation without shrugging shoulders.'],
  },
  {
    id: 'ex_rear_delt_fly',
    name: 'Bent-Over Reverse Dumbbell Fly',
    bodyPart: 'Shoulders',
    targetMuscle: 'Rear Deltoids',
    secondaryMuscles: ['Rhomboids', 'Mid Traps'],
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 15 reps',
    caloriesPerSet: 8,
    instructions: [
      'Hinge forward ~60° with dumbbells hanging under chest.',
      'With soft elbows, sweep dumbbells outward like wings.',
      'Pause at top squeeze, then control descent.',
    ],
    tips: ['Use lighter weight for clean rear-delt isolation.'],
  },

  // ARMS
  {
    id: 'ex_incline_bicep_curl',
    name: 'Incline Dumbbell Bicep Curl',
    bodyPart: 'Arms',
    targetMuscle: 'Biceps (Long Head)',
    secondaryMuscles: ['Brachialis', 'Forearms'],
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 10-12 reps',
    caloriesPerSet: 8,
    poseCoachExercise: 'BICEP_CURL',
    instructions: [
      'Sit on a 45-degree incline bench with arms hanging straight behind torso.',
      'Curl weights up cleanly while keeping upper arms pointed at floor.',
      'Squeeze biceps at peak flexion.',
      'Lower all the way to full stretch.',
    ],
    tips: ['Do not swing elbows forward as fatigue builds.'],
  },
  {
    id: 'ex_barbell_curl',
    name: 'Standing Barbell Bicep Curl',
    bodyPart: 'Arms',
    targetMuscle: 'Biceps Brachii',
    secondaryMuscles: ['Brachioradialis', 'Forearms'],
    equipment: 'Barbell',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 8-12 reps',
    caloriesPerSet: 9,
    poseCoachExercise: 'BICEP_CURL',
    instructions: [
      'Hold EZ-bar or straight barbell at shoulder width, palms up.',
      'Pin elbows softly at sides.',
      'Curl bar smoothly up without leaning back.',
      'Lower slowly over 2 seconds to full arm extension.',
    ],
    tips: ['Keep glutes braced to prevent lumbar swinging.'],
  },
  {
    id: 'ex_hammer_curl',
    name: 'Dumbbell Hammer Curl',
    bodyPart: 'Arms',
    targetMuscle: 'Brachialis & Forearms',
    secondaryMuscles: ['Biceps Short Head'],
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 12 reps',
    caloriesPerSet: 8,
    poseCoachExercise: 'BICEP_CURL',
    instructions: [
      'Hold dumbbells with neutral palms facing torso.',
      'Curl thumbs upward toward front delts.',
      'Squeeze at top and lower steadily.',
    ],
    tips: ['Neutral grip thickens arm look by targeting deep brachialis.'],
  },
  {
    id: 'ex_tricep_rope_pushdown',
    name: 'Cable Tricep Rope Pushdown',
    bodyPart: 'Arms',
    targetMuscle: 'Triceps (Lateral & Medial Heads)',
    secondaryMuscles: ['Long Head'],
    equipment: 'Cable',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 12-15 reps',
    caloriesPerSet: 8,
    instructions: [
      'Attach rope to high pulley and pin elbows against ribs.',
      'Press forearms down until arms lock straight.',
      'Pull rope ends slightly apart at bottom for maximal squeeze.',
      'Return up to 90° elbow flexion.',
    ],
    tips: ['Keep elbows completely stationary throughout the set.'],
  },
  {
    id: 'ex_overhead_tricep_ext',
    name: 'Overhead Cable / Dumbbell Tricep Extension',
    bodyPart: 'Arms',
    targetMuscle: 'Triceps (Long Head)',
    secondaryMuscles: ['Lateral Head', 'Core'],
    equipment: 'Cable',
    difficulty: 'Intermediate',
    defaultSetsReps: '3 sets × 12 reps',
    caloriesPerSet: 9,
    instructions: [
      'Face away from cable or hold dumbbell overhead.',
      'Lower forearms behind head to feel full tricep stretch.',
      'Extend cleanly straight upward until arms lock.',
    ],
    tips: ['Overhead angle stretches the tricep long head better than pushdowns.'],
  },
  {
    id: 'ex_skullcrusher',
    name: 'EZ-Bar Lying Tricep Extension',
    bodyPart: 'Arms',
    targetMuscle: 'Triceps Brachii',
    secondaryMuscles: ['Anconeus', 'Forearms'],
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    defaultSetsReps: '3 sets × 10 reps',
    caloriesPerSet: 9,
    instructions: [
      'Lie on flat bench holding EZ-bar overhead with narrow grip.',
      'Angle upper arms slightly backward ~15°.',
      'Bend only elbows to lower bar just behind crown of head.',
      'Extend powerfully back to top.',
    ],
    tips: ['Slightly angling arms behind forehead keeps tension continuous at lockout.'],
  },

  // CORE
  {
    id: 'ex_ab_crunch_machine',
    name: 'Selectorized Ab Crunch Machine',
    bodyPart: 'Core',
    targetMuscle: 'Rectus Abdominis',
    secondaryMuscles: ['Obliques'],
    equipment: 'Machine',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 15 reps',
    caloriesPerSet: 8,
    instructions: [
      'Align upper pad with sternum and grip side handles.',
      'Exhale forcefully while curling ribcage down toward pelvis.',
      'Hold contraction for 1 second, then control up.',
    ],
    tips: ['Round your upper back purposefully — hip flexion alone misses abs.'],
  },
  {
    id: 'ex_ab_roller',
    name: 'Ab Roller Wheel Roll-Out',
    bodyPart: 'Core',
    targetMuscle: 'Deep Core & Transverse Abdominis',
    secondaryMuscles: ['Lats', 'Shoulders', 'Obliques'],
    equipment: 'Bodyweight',
    difficulty: 'Advanced',
    defaultSetsReps: '3 sets × 10 reps',
    caloriesPerSet: 10,
    instructions: [
      'Kneel with posterior pelvic tilt (tuck tailbone under).',
      'Roll wheel slowly forward while keeping ribs tucked and back flat.',
      'Stop before lower back arches, then pull back using abs.',
    ],
    tips: ['Stop immediately if lumbar spine starts sagging.'],
  },
  {
    id: 'ex_hanging_leg_raise',
    name: 'Hanging Leg / Knee Raise',
    bodyPart: 'Core',
    targetMuscle: 'Lower Rectus Abdominis',
    secondaryMuscles: ['Hip Flexors', 'Obliques', 'Grip'],
    equipment: 'Bodyweight',
    difficulty: 'Intermediate',
    defaultSetsReps: '3 sets × 12 reps',
    caloriesPerSet: 10,
    instructions: [
      'Hang from pull-up bar with engaged lats.',
      'Curl pelvis upward toward ribs while raising knees or straight legs.',
      'Lower smoothly without body swing.',
    ],
    tips: ['Roll tailbone forward at the top; otherwise hip flexors do all the work.'],
  },
  {
    id: 'ex_cable_woodchopper',
    name: 'High-to-Low Cable Woodchopper',
    bodyPart: 'Core',
    targetMuscle: 'Internal & External Obliques',
    secondaryMuscles: ['Transverse Abdominis', 'Shoulders'],
    equipment: 'Cable',
    difficulty: 'Intermediate',
    defaultSetsReps: '3 sets × 12 reps/side',
    caloriesPerSet: 9,
    instructions: [
      'Stand sideways to high pulley with arms straight.',
      'Rotate torso diagonally across body toward opposite hip.',
      'Control return back to high starting position.',
    ],
    tips: ['Power comes from torso rotation while keeping arms mostly extended.'],
  },
  {
    id: 'ex_plank',
    name: 'RKC Hardstyle Forearm Plank',
    bodyPart: 'Core',
    targetMuscle: 'Full Abdominal Wall',
    secondaryMuscles: ['Glutes', 'Serratus', 'Lower Back'],
    equipment: 'Bodyweight',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 45 sec',
    caloriesPerSet: 7,
    instructions: [
      'Place elbows under shoulders, body in straight line.',
      'Squeeze glutes tightly and mentally drag elbows toward toes.',
      'Breathe steadily through tension without letting hips dip.',
    ],
    tips: ['Isometric tension beats passive long holds.'],
  },

  // FULL BODY / CARDIO
  {
    id: 'ex_kettlebell_swing',
    name: 'Russian Kettlebell Swing',
    bodyPart: 'Cardio',
    targetMuscle: 'Posterior Chain & Glutes',
    secondaryMuscles: ['Hamstrings', 'Lower Back', 'Core', 'Shoulders'],
    equipment: 'Kettlebell',
    difficulty: 'Intermediate',
    defaultSetsReps: '4 sets × 20 swings',
    caloriesPerSet: 18,
    instructions: [
      'Stand behind kettlebell, hinge hips back with flat back.',
      'Hike kettlebell cleanly between upper thighs.',
      'Snap hips powerfully forward to float bell to chest height.',
      'Wait until arms hit torso before hinging again.',
    ],
    tips: ['It is a crisp hip hinge, NEVER a front shoulder raise.'],
  },
  {
    id: 'ex_kettlebell_goblet_squat',
    name: 'Kettlebell Goblet Squat',
    bodyPart: 'Cardio',
    targetMuscle: 'Quads & Upper Back Posture',
    secondaryMuscles: ['Glutes', 'Core', 'Biceps'],
    equipment: 'Kettlebell',
    difficulty: 'Beginner',
    defaultSetsReps: '3 sets × 12 reps',
    caloriesPerSet: 13,
    poseCoachExercise: 'SQUAT',
    instructions: [
      'Hold kettlebell horns tightly against upper chest.',
      'Sit smoothly between heels keeping torso upright.',
      'Brush elbows inside knees at bottom, then stand tall.',
    ],
    tips: ['Ideal warm-up or conditioning movement to groove squat depth.'],
  },
  {
    id: 'ex_burpee',
    name: 'Athletic Chest-to-Deck Burpee',
    bodyPart: 'Cardio',
    targetMuscle: 'Full Body Conditioning',
    secondaryMuscles: ['Chest', 'Quads', 'Core', 'VO2 Max'],
    equipment: 'Bodyweight',
    difficulty: 'Intermediate',
    defaultSetsReps: '4 sets × 12 reps',
    caloriesPerSet: 19,
    instructions: [
      'Drop hands to floor shoulder-width apart and kick feet to plank.',
      'Perform controlled push-up or lower chest flat.',
      'Snap feet forward outside hands and explode vertically with overhead clap.',
    ],
    tips: ['Find a sustainable rhythmic breathing cadence on each rep.'],
  },
  {
    id: 'ex_barbell_deadlift',
    name: 'Conventional Barbell Deadlift',
    bodyPart: 'Back',
    targetMuscle: 'Posterior Chain, Erectors & Glutes',
    secondaryMuscles: ['Hamstrings', 'Quads', 'Traps', 'Forearms'],
    equipment: 'Barbell',
    difficulty: 'Advanced',
    defaultSetsReps: '3 sets × 5 reps',
    caloriesPerSet: 22,
    instructions: [
      'Stand with bar directly over mid-foot (shoelace knot).',
      'Grip bar just outside shins, pull slack out until bar clicks plates.',
      'Drop hips slightly to engage lats and flatten spine.',
      'Push the floor away with legs until knees pass, then finish with hips.',
    ],
    tips: ['Never yank a slack bar off the floor; wedge tension first.'],
  },
];

// Offline MMKV Persistence for Saved / Bookmarked Exercises
let exStorage: MMKV | null = null;
try {
  exStorage = new MMKV({ id: 'gymdeck-exercisedb' });
} catch {
  exStorage = null;
}

const SAVED_KEY = 'saved_exercise_ids_v1';
let memorySavedIds: string[] = ['ex_bench_press', 'ex_barbell_squat', 'ex_lat_pulldown'];

export class ExerciseDbService {
  public static getAllExercises(): ExerciseDbItem[] {
    return EXERCISE_DATABASE;
  }

  public static getExerciseById(id: string): ExerciseDbItem | undefined {
    return EXERCISE_DATABASE.find((ex) => ex.id === id);
  }

  public static getBodyParts(): string[] {
    return ['All', 'Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Saved'];
  }

  public static getEquipmentFilters(): string[] {
    return ['All', 'Barbell', 'Dumbbells', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell'];
  }

  public static getSavedIds(): string[] {
    try {
      if (exStorage) {
        const raw = exStorage.getString(SAVED_KEY);
        if (raw) return JSON.parse(raw) as string[];
      }
    } catch {
      // ignore
    }
    return memorySavedIds;
  }

  public static toggleSavedId(id: string): string[] {
    const current = ExerciseDbService.getSavedIds();
    const updated = current.includes(id)
      ? current.filter((x) => x !== id)
      : [id, ...current];
    memorySavedIds = updated;
    try {
      if (exStorage) {
        exStorage.set(SAVED_KEY, JSON.stringify(updated));
      }
    } catch {
      // ignore
    }
    return updated;
  }

  public static filterExercises(
    query: string,
    bodyPart?: string,
    equipmentFilter?: string
  ): ExerciseDbItem[] {
    const q = query.trim().toLowerCase();
    const saved = bodyPart === 'Saved' ? ExerciseDbService.getSavedIds() : [];

    return EXERCISE_DATABASE.filter((ex) => {
      const matchesQuery =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.targetMuscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.bodyPart.toLowerCase().includes(q) ||
        ex.secondaryMuscles.some((sm) => sm.toLowerCase().includes(q));

      const matchesBodyPart =
        !bodyPart ||
        bodyPart === 'All' ||
        (bodyPart === 'Saved' ? saved.includes(ex.id) : ex.bodyPart === bodyPart);

      const matchesEquipment =
        !equipmentFilter ||
        equipmentFilter === 'All' ||
        ex.equipment.toLowerCase().includes(equipmentFilter.toLowerCase());

      return matchesQuery && matchesBodyPart && matchesEquipment;
    });
  }
}

export default ExerciseDbService;
