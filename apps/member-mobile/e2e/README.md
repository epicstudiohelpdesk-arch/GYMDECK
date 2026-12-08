# GymDeck Member Mobile — Maestro E2E Suite

Requires `maestro` CLI (`curl -Ls "https://get.maestro.mobile.dev" | bash`) and the `com.gymdeck.member` build installed on Android or iOS.

```bash
maestro test apps/member-mobile/e2e/
```

Notes:
- Flows use accessibility labels and visible copy rather than screen coordinates.
- Camera/gallery OS permission dialogs are documented separately for manual device testing.
