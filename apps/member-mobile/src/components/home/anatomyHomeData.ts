import { EXERCISE_DATABASE } from '../../services/ai/exerciseDbService';
import type { ExerciseDbItem } from '../../services/ai/types';
import type { TrackerMuscleId } from '../BodyTrackerHero';

export interface MuscleAnatomicalMeta {
  group: string;
  trackerId: TrackerMuscleId;
  exerciseBodyPart: ExerciseDbItem['bodyPart'];
  subdivisions: string[];
  primaryFunction: string;
}

export const MUSCLE_ANATOMY_META: Record<string, MuscleAnatomicalMeta> = {
  Chest: {
    group: 'Chest',
    trackerId: 'Chest',
    exerciseBodyPart: 'Chest',
    subdivisions: ['Clavicular (Upper)', 'Sternocostal (Mid)', 'Abdominal (Lower)', 'Serratus Anterior'],
    primaryFunction: 'Horizontal shoulder adduction, flexion, and internal rotation of the upper arm.',
  },
  Back: {
    group: 'Back',
    trackerId: 'Back',
    exerciseBodyPart: 'Back',
    subdivisions: ['Latissimus Dorsi', 'Trapezius (Upper/Mid/Lower)', 'Rhomboids', 'Erector Spinae', 'Teres Major'],
    primaryFunction: 'Shoulder extension, adduction, scapular retraction, and spinal stabilization.',
  },
  Shoulders: {
    group: 'Shoulders',
    trackerId: 'Scapula',
    exerciseBodyPart: 'Shoulders',
    subdivisions: ['Anterior Deltoid', 'Lateral Deltoid', 'Posterior Deltoid', 'Rotator Cuff'],
    primaryFunction: 'Multi-planar arm elevation, abduction, and glenohumeral joint stability.',
  },
  Biceps: {
    group: 'Biceps',
    trackerId: 'Scapula',
    exerciseBodyPart: 'Arms',
    subdivisions: ['Long Head (Peak)', 'Short Head (Inner)', 'Brachialis'],
    primaryFunction: 'Elbow flexion and forearm supination.',
  },
  Triceps: {
    group: 'Triceps',
    trackerId: 'Scapula',
    exerciseBodyPart: 'Arms',
    subdivisions: ['Long Head', 'Lateral Head', 'Medial Head'],
    primaryFunction: 'Elbow extension and shoulder extension stabilization.',
  },
  Forearms: {
    group: 'Forearms',
    trackerId: 'Scapula',
    exerciseBodyPart: 'Arms',
    subdivisions: ['Brachioradialis', 'Wrist Flexors', 'Wrist Extensors'],
    primaryFunction: 'Grip strength, wrist flexion/extension, and forearm rotation.',
  },
  Abdominals: {
    group: 'Abdominals',
    trackerId: 'Torso',
    exerciseBodyPart: 'Core',
    subdivisions: ['Rectus Abdominis (Upper & Lower)', 'Transversus Abdominis'],
    primaryFunction: 'Spinal flexion, pelvic stabilization, and intra-abdominal bracing.',
  },
  Obliques: {
    group: 'Obliques',
    trackerId: 'Torso',
    exerciseBodyPart: 'Core',
    subdivisions: ['External Abdominal Oblique', 'Internal Oblique'],
    primaryFunction: 'Torso rotation, lateral flexion, and anti-rotation core stability.',
  },
  Quadriceps: {
    group: 'Quadriceps',
    trackerId: 'Legs',
    exerciseBodyPart: 'Legs',
    subdivisions: ['Rectus Femoris', 'Vastus Lateralis', 'Vastus Medialis', 'Vastus Intermedius'],
    primaryFunction: 'Knee extension and hip flexion during squats, lunges, and locomotion.',
  },
  Hamstrings: {
    group: 'Hamstrings',
    trackerId: 'Legs',
    exerciseBodyPart: 'Legs',
    subdivisions: ['Biceps Femoris', 'Semitendinosus', 'Semimembranosus'],
    primaryFunction: 'Hip extension and knee flexion.',
  },
  Glutes: {
    group: 'Glutes',
    trackerId: 'Legs',
    exerciseBodyPart: 'Legs',
    subdivisions: ['Gluteus Maximus', 'Gluteus Medius', 'Tensor Fasciae Latae'],
    primaryFunction: 'Hip extension, external rotation, and pelvic stability.',
  },
  Adductors: {
    group: 'Adductors',
    trackerId: 'Legs',
    exerciseBodyPart: 'Legs',
    subdivisions: ['Adductor Magnus', 'Adductor Longus', 'Gracilis', 'Pectineus'],
    primaryFunction: 'Hip adduction and medial thigh stabilization.',
  },
  'Lower Leg': {
    group: 'Lower Leg',
    trackerId: 'Legs',
    exerciseBodyPart: 'Legs',
    subdivisions: ['Gastrocnemius (Medial/Lateral)', 'Soleus', 'Tibialis Anterior'],
    primaryFunction: 'Ankle plantarflexion, dorsiflexion, and dynamic push-off.',
  },
};

export function resolveMuscleMeta(group?: string | null, fallbackId: TrackerMuscleId = 'Chest'): MuscleAnatomicalMeta {
  if (group && MUSCLE_ANATOMY_META[group]) {
    return MUSCLE_ANATOMY_META[group];
  }
  switch (fallbackId) {
    case 'Back':
      return MUSCLE_ANATOMY_META.Back;
    case 'Torso':
      return MUSCLE_ANATOMY_META.Abdominals;
    case 'Legs':
      return MUSCLE_ANATOMY_META.Quadriceps;
    case 'Scapula':
      return MUSCLE_ANATOMY_META.Shoulders;
    case 'Chest':
    default:
      return MUSCLE_ANATOMY_META.Chest;
  }
}

export function getExercisesForMuscleGroup(group: string, limit = 6): ExerciseDbItem[] {
  const meta = MUSCLE_ANATOMY_META[group] || MUSCLE_ANATOMY_META.Chest;
  const gLower = group.toLowerCase();

  // Prioritize exercises whose target or secondary muscles specifically mention the selected group
  const exact = EXERCISE_DATABASE.filter((ex) => {
    const target = ex.targetMuscle.toLowerCase();
    const name = ex.name.toLowerCase();
    if (group === 'Biceps') return target.includes('bicep') || target.includes('brachialis') || name.includes('curl');
    if (group === 'Triceps') return target.includes('tricep') || name.includes('pushdown') || name.includes('dip') || name.includes('skull');
    if (group === 'Forearms') return target.includes('forearm') || target.includes('brachioradialis') || name.includes('hammer');
    if (group === 'Abdominals') return ex.bodyPart === 'Core' && !target.includes('oblique');
    if (group === 'Obliques') return target.includes('oblique') || name.includes('twist') || name.includes('side');
    if (group === 'Quadriceps') return target.includes('quad') || name.includes('squat') || name.includes('leg extension');
    if (group === 'Hamstrings') return target.includes('hamstring') || name.includes('romanian') || name.includes('leg curl');
    if (group === 'Glutes') return target.includes('glute') || name.includes('hip thrust') || name.includes('lunge');
    if (group === 'Lower Leg') return target.includes('calf') || target.includes('gastroc') || target.includes('soleus') || name.includes('calf');
    return ex.bodyPart === meta.exerciseBodyPart || target.includes(gLower);
  });

  if (exact.length >= limit) return exact.slice(0, limit);

  const fallback = EXERCISE_DATABASE.filter(
    (ex) => ex.bodyPart === meta.exerciseBodyPart && !exact.some((e) => e.id === ex.id),
  );
  return [...exact, ...fallback].slice(0, limit);
}

export const ANATOMY_FILTER_CHIPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Abdominals',
  'Obliques',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Lower Leg',
] as const;
