# GymDeck Members — Navigation Architecture

## Root Gatekeeper (`app/index.tsx`)
1. `isInitialized === false` → Native-styled Splash / Initialization
2. `!isAuthenticated` → `/(auth)/welcome`
3. `isAuthenticated && !isOnboarded` → `/(onboarding)/setup`
4. `isAuthenticated && isOnboarded` → `/(main)/(tabs)`

## Bottom Tab Bar (`app/(main)/(tabs)/_layout.tsx`)
Preserves the docked white navigation bar with protruding Volt-Lime **GO!** button:
1. **Home** (`index`) — Anatomy-first Bento Dashboard
2. **Report** (`workouts`) — Today's Report, Weight Graph, Activity & AI Tools
3. **GO!** (`check-in`) — Floating contextual action & GymDeck Pass
4. **Plans** (`membership`) — Membership, Dues, Supplement Store
5. **Profile** (`profile`) — Profile, Preferences, Offline & Sync, Privacy

## Key End-to-End Flows
- **Anatomy → Session**: `Home (Anatomy Hero)` → Tap Muscle → `Explore Exercises` → `details/exercise-library?muscle=...` → `details/exercise-detail?id=...` → `Add to Workout` / `details/opengym-session`
- **Nutrition**: `Home (Daily Balance)` → `details/ai-nutrition` / `details/meal-tracker` / `details/diet-planner` → Save → Updates `Daily Balance`
- **Progress & Transformation**: `Report` → `details/progress` / `details/transformation` → Capture/Upload → Compare
- **Gym Connectivity**: `Plans` or `Profile → My Gym` → `details/gym-payments` (Submit Proof → Pending Verification) / `details/gym-store` (Browse → Cart → Order)
