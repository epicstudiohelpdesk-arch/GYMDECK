# GymDeck Members — Screen Inventory

## Auth Stack (`app/(auth)/`)
- `welcome.tsx` — Welcome & entry actions
- `login.tsx` — Sign in (+ dev fallback)
- `signup.tsx` — Account creation
- `verify-email.tsx` — Email verification
- `forgot-password.tsx` — Password recovery request
- `reset-password.tsx` — Password reset

## Onboarding Stack (`app/(onboarding)/`)
- `welcome.tsx` — Existing onboarding intro
- `gym-linking.tsx` — Existing gym connection
- **New**: `setup.tsx` — Progressive multi-stage onboarding (Personal Info, Fitness Objectives, Experience Level, Training Preferences, Nutrition Preferences, Permission Education, Optional Gym Connection, Local Environment Init, Completion)

## Main Tabs (`app/(main)/(tabs)/`)
- `index.tsx` — **Home** (Bento Dashboard + Large Interactive Anatomical Hero + Daily Focus)
- `workouts.tsx` — **Report / Progress** (Today's Report, Weight Graph, Activity History, AI Tools)
- `check-in.tsx` — **Floating GO! Action** (Contextual quick-action & GymDeck Pass)
- `membership.tsx` — **Plans / Gym** (Membership status, dues, store & gym connectivity)
- `profile.tsx` — **Profile & Settings** (Preferences, Offline/Storage, Privacy, Support)

## Detail Routes (`app/details/`)
- `ai-hub.tsx`, `ai-nutrition.tsx`, `ai-equipment.tsx`, `ai-rep-counter.tsx`
- `exercise-library.tsx`, `exercise-detail.tsx` *(new)*
- `gymmane-bodymap.tsx`, `gymmane-tools.tsx`
- `opengym-planner.tsx`, `opengym-session.tsx`, `opengym-analytics.tsx`
- `meal-tracker.tsx`, `diet-planner.tsx` *(new)*
- `steps-tracker.tsx`, `run-tracker.tsx`
- `workout-session.tsx`, `workout-history.tsx`, `progress.tsx`, `transformation.tsx` *(new)*
- `pt-packages.tsx`, `trainer.tsx`, `documents.tsx`, `notifications.tsx`
- `gym-store.tsx` *(new)*, `gym-payments.tsx` *(new)*
