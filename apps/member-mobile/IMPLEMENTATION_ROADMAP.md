# GymDeck Members — Implementation Roadmap

- **Phase A & B (Completed)**: Repository audit, feature inventory, screen inventory, navigation map, roadmap.
- **Phase C**: Complete 12-stage progressive Onboarding (`app/(onboarding)/setup.tsx`) + `app/index.tsx` onboarding guard.
- **Phase D**: Integrate Large Interactive Anatomical Hero + Daily Fitness Intelligence into Home Dashboard (`app/(main)/(tabs)/index.tsx`).
- **Phase E & F**: Add `details/exercise-detail.tsx` and wire `exercise-library.tsx` → `exercise-detail.tsx` → `opengym-session.tsx`.
- **Phase G**: Add `details/diet-planner.tsx` and connect Nutrition overview, Food Logger (Text/Photo/Voice), and Diet Planner.
- **Phase H & I**: Add `details/transformation.tsx` (private progress photo timeline & before/after comparison).
- **Phase J & K**: Add `details/gym-payments.tsx`, `details/gym-store.tsx`, enhance `details/notifications.tsx` & `app/(main)/(tabs)/profile.tsx` (Offline/Storage & Privacy).
- **Phase L**: Add `src/services/storage/syncOutbox.ts`, register all new routes in `details/_layout.tsx`, and run `npx tsc --noEmit`.
