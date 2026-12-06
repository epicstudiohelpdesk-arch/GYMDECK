/**
 * GymDeck Member Mobile - AI/ML Domain Types & Data Contracts
 * Derived from GYMDECK_AI_ML_MODEL specifications:
 * - Gym-Machines-Classifier-main (16-class EfficientNet-B0 + YouTube tutorials)
 * - Fitness-AI-Trainer-With-Automatic-Exercise-Recognition-and-Counting-main
 * - exercisedb-api-main
 * - cal_scanner-main & caloriemate-main
 */

export interface GymMachineCategory {
  id: string;
  name: string;
  canonicalKey: string;
  targetMuscle: string;
  secondaryMuscles: string[];
  equipmentType: 'Machine' | 'Free Weight' | 'Cable';
  description: string;
  instructions: string[];
  thumbnailUrl?: string;
  safetyTips: string[];
  visualTags?: string[];
  relatedExerciseIds?: string[];
}

export interface MachinePredictionCandidate {
  id: string;
  name: string;
  confidence: number;
}

export interface MachinePredictionResult {
  predictedMachine: GymMachineCategory;
  confidence: number; // 0 - 100%
  isConfident: boolean;
  alternativeMatches?: MachinePredictionCandidate[];
  imageUri?: string;
  scannedAt?: string;
}

export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK';

export interface FoodNutrientBreakdown {
  calories: number; // kcal
  protein: number;  // grams
  carbs: number;    // grams
  fat: number;      // grams
  fiber?: number;   // grams
}

export interface ScannedFoodItem {
  id: string;
  name: string;
  mealType: MealType;
  portionGrams: number;
  portionDescription: string;
  nutrients: FoodNutrientBreakdown;
  healthScore: number; // 1 - 100
  confidenceScore: number; // 0 - 100%
  imageUrl?: string;
  loggedAt: string;
}

export interface DailyNutritionSummary {
  date: string;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  consumedCalories: number;
  consumedProtein: number;
  consumedCarbs: number;
  consumedFat: number;
  meals: ScannedFoodItem[];
}

export type ExerciseType =
  | 'SQUAT'
  | 'PUSH_UP'
  | 'BICEP_CURL'
  | 'SHOULDER_PRESS'
  | 'LATERAL_RAISE';

export type RepStage = 'START' | 'DOWN' | 'UP' | 'HOLD';

export interface PoseAngles {
  leftElbow?: number;
  rightElbow?: number;
  leftKnee?: number;
  rightKnee?: number;
  leftHip?: number;
  rightHip?: number;
  leftShoulder?: number;
  rightShoulder?: number;
}

export interface RepCounterFeedback {
  currentStage: RepStage;
  repetitionCount: number;
  lastRepQuality:
    | 'EXCELLENT'
    | 'GOOD'
    | 'INCOMPLETE_ROM'
    | 'TOO_FAST'
    | 'IMPROVE_FORM';
  liveAngleDegrees: number;
  leftAngleDegrees?: number;
  rightAngleDegrees?: number;
  targetAngleDegrees: number;
  formInstruction: string;
  isGoodForm: boolean;
  cadenceSecondsPerRep?: number;
  caloriesBurned?: number;
  recognizedExercise?: ExerciseType;
  recognizedConfidence?: number;
}

export interface LoggedWorkoutSet {
  id: string;
  exerciseType: ExerciseType;
  exerciseName: string;
  reps: number;
  caloriesBurned: number;
  avgCadenceSec: number;
  qualityScore: number;
  dateKey: string;
  createdAt: string;
}

export interface ExerciseDbItem {
  id: string;
  name: string;
  bodyPart: string;
  targetMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  instructions: string[];
  tips: string[];
  defaultSetsReps?: string;
  caloriesPerSet?: number;
  poseCoachExercise?: ExerciseType;
}
