# GymDeck Members — Product & Architecture Audit

## 1. Technology Stack & Architecture
- **Framework**: React Native `0.88.1`, Expo `~58.0.21`, Expo Router `~58.0.28`, React `19.3.0`, TypeScript `~6.0.3`
- **State & Data**: Zustand (`src/store`), TanStack React Query (`@tanstack/react-query`), `react-native-mmkv` (`FastAppStorage`), OS Keychain (`SecureTokenStorage`)
- **UI & Graphics**: `lucide-react-native`, `react-native-svg`, `react-native-reanimated`, Matte Charcoal (`#121315`), Card Dark (`#1D1F22`), Volt-Lime (`#D4F74E`), White (`#FFFFFF`)
- **Offline-First**: MMKV-backed local engines (`openGymEngine.ts`, `gymManeEngine.ts`, `stepsyService.ts`, `runTrackerService.ts`, `offlineFoodAi.ts`)

## 2. Feature Inventory (A–F Classification)

### A. Implemented and Working
- Root session gatekeeper (`app/index.tsx`) and Auth stack (`welcome`, `login`, `signup`, `verify-email`, `forgot-password`, `reset-password`).
- Bento Home Dashboard (`app/(main)/(tabs)/index.tsx`) with greeting, weekly strip, Today's Plan, Calorie Ring, Steps/Distance/Calories, Connected Pass, Stand/Move equalizer, Daily Balance.
- Report / Analytics screen (`app/(main)/(tabs)/workouts.tsx`) with Today's Report, calorie ring, weight target graph, activity history, and AI Workout Tools launcher.
- 40-exercise offline `EXERCISE_DATABASE` with 2D/3D (`movementLab3d.ts`) player and 120 multilingual studio `.m4a` voiceovers (`en`, `hi`, `bn`) + `expo-speech` fallback.
- `AnatomicalBodyMap` (`MALE_BODY_SVG` & `FEMALE_BODY_SVG`, 14 muscle groups) and 2-step `gymmane-bodymap.tsx`.
- `openGym` planner, live workout session, and analytics (`opengym-planner`, `opengym-session`, `opengym-analytics`).
- `GymMane` tools hub (`gymmane-tools.tsx`: Awards/XP, 10 Body Measurements, Journal, Monthly Recap, Calculators, 8-Round Circuit Timer).
- `Stepsy` offline pedometer (`steps-tracker.tsx`) and `RunnerUp` GPS tracker (`run-tracker.tsx`).
- Offline food AI & meal logger (`ai-nutrition.tsx`, `meal-tracker.tsx`, `offlineFoodAi.ts`).

### B. Implemented but Incomplete
- **Onboarding (`app/(onboarding)/`)**: Only `welcome.tsx` and `gym-linking.tsx` exist; `index.tsx` routes directly to `/(main)/(tabs)` when authenticated, skipping `isOnboarded` check and missing personal info, fitness objectives, experience level, training/nutrition preferences, permission education, local environment init, and completion screens.
- **Dashboard Anatomy Hero**: Currently `AnatomicalBodyMap` lives only in `details/gymmane-bodymap.tsx`; not yet featured as the interactive centerpiece on the Home Dashboard.
- **Exercise Details**: Exists inside `exercise-library.tsx` modal/list; needs dedicated `details/exercise-detail.tsx` with posture guidance, common mistakes, sets/reps/rest, voice readout, and Add to Workout / Start Exercise.
- **Progress & Transformation**: `details/progress.tsx` exists, but private transformation photo timeline & before/after comparison workflow is missing.

### C. Implemented but Disconnected / Under-surfaced
- `Nutrition` and `Progress` are accessed via dashboard cards or `Report` tab rather than unified top-level workflows.
- `Offline Sync Outbox` & `Storage/Model Status` management are not surfaced in Profile/Settings.

### D. Existing Functionality Requiring UX Improvement
- **Gym Connectivity**: Needs explicit unlinked vs pending-verification vs active-membership states, fee payment proof submission, and supplement store browse/cart/order-tracking.
- **Global Notification Centre**: `details/notifications.tsx` needs category filtering (Workout, Nutrition, Achievements, Gym, Orders) and read/unread controls.

### E. Missing Functionality Requiring Implementation
- Full 12-stage progressive Onboarding flow (`app/(onboarding)/`).
- Large Interactive Anatomical Hero on Home Dashboard (`app/(main)/(tabs)/index.tsx`).
- Dedicated `details/exercise-detail.tsx` & `details/diet-planner.tsx`.
- Private Transformation Photo Timeline (`details/transformation.tsx`).
- Gym Supplement Store & Fee Payment Proof workflow (`details/gym-store.tsx`, `details/gym-payments.tsx`).
- Persistent Offline Sync Outbox (`src/services/storage/syncOutbox.ts`) & Offline/Storage manager in Profile.

### F. Functionality Dependent on Unavailable Backend Services
- Live server authentication/registration, server-verified gym QR/invite enrollment, authoritative fee payment verification, supplement order fulfillment, and public leaderboard sync (all guarded with honest offline/pending-verification states).
