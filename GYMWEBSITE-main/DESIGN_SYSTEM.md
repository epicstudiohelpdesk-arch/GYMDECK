# GymDeck Light Field-Simulator Design System & Architecture

> Approved Option A specification via `/design-orchestration` + `/radix-ui-design-system` + `better-*` domain standards.

## 1. Visual Identity & Accessible Color Tokens

- **Ground & Surface Hierarchy:**
  - `--bg-field`: `#f1fbfa` (aqua-white instrument field)
  - `--bg-field-deep`: `#e3f4f3` (ambient gradient edge)
  - `--surface-card`: `rgba(255, 255, 255, 0.78)` (`backdrop-filter: blur(12px)`, `1px solid rgba(255, 255, 255, 0.92)`, shadow `0 8px 32px rgba(14, 58, 61, 0.08)`)
  - `--surface-elevated`: `#ffffff`
  - `--line`: `#cfe5e4` (hairline borders & grid rulings)
- **Ink & Contrast Calibration (WCAG 2.2 AA ≥ 4.5:1):**
  - `--ink`: `#0e3a3d` (Primary deep teal ink, `> 11:1` on field)
  - `--ink-mid`: `#3d6062` (Secondary copy & small captions, `>= 5.8:1` on white & `#f1fbfa`)
  - `--ink-faint`: `#4b7072` (Technical micro-kickers & monospace rule labels, `>= 4.9:1` on `#f1fbfa`)
  - `--coral`: `#ff5a3c` (Signature coral borders, 3D leader strokes, active traces, large display numerals/headings)
  - `--coral-fill`: `#c73217` (Solid coral pill/button fill paired with `#ffffff` text, `>= 5.1:1` AA)
  - `--teal-fill`: `#0b7a6b` (Solid teal badge fill paired with `#ffffff` text, `>= 5.1:1` AA)
  - `--aqua`: `#46c9bf` (Hardware trim & accent gauges)

## 2. Radix UI Primitives & Motion Layer

- **Installed Primitives:** `@radix-ui/react-dialog`, `@radix-ui/react-tabs`, `@radix-ui/react-slider`, `@radix-ui/react-switch`, `@radix-ui/react-tooltip`.
- **Composition Rules:**
  - All custom interactive surfaces preserve native semantics using `asChild`.
  - All Dialogs render `Dialog.Portal`, `Dialog.Overlay`, `Dialog.Content`, `Dialog.Title`, `Dialog.Description`, `Dialog.Close`, plus `AnimatePresence` + `forceMount` under `<MotionConfig reducedMotion="user">`.
  - Tab lists (Desktop/Mobile Mockups switcher, Feature Playbook role tabs, Live Signal Topology scenarios) use `@radix-ui/react-tabs` for automatic APG ArrowLeft/Right/Home/End keyboard navigation and `aria-*` panel bindings.
  - Hero Timeline scrub bar uses `@radix-ui/react-slider` (full keyboard `ArrowLeft`/`ArrowRight`/`Home`/`End`/`PageUp`/`PageDown` scrubbing alongside pointer scrubbing).
  - Hero Display controls (`LABELS`, `EXPLODED`, `LIVE WAKE`, `TURNTABLE`) use `@radix-ui/react-switch` with crisp accessible states.

## 3. Procedural Three.js Hardware Rig (`PhoneDesktopRig`)

- **Priority Scale (`1.35x` Primary Mobile Focus):**
  - Central procedural Smartphone chassis (`Member & Owner Mobile App`): outer chamfered titanium/ceramic frame, animated floating OLED display (`CanvasTexture` cycling Workout Tracker / 3D Muscle Atlas / Owner Floor Ops), internal glowing **Anatomical Core**, hinged motorized **AI Meal & Pose Optic Camera Array**, encrypted **Offline MMKV/SQLite Vault Module** with cooling fins & coral gear ring, and magnetic **QR / OpenWA / Brevo Signal Ring**.
  - Secondary docked **Owner Desktop POS Station** positioned slightly aft-right: ultra-thin display (`desktop://billing/ledger`), SQLCipher hardware cartridge, and thermal sync conduit linking desktop and phone.
  - Stage atmosphere: 5 dashed/solid concentric `#97bcbb` calibration rings, radial soft floor shadow, and 90 instanced sync data-pulse bubbles along the signal path.
- **25-Second Deterministic Keyframe Loop & Scroll Integration:**
  - `HERO` -> `MOBILE OS` -> `3D ANATOMY` -> `AI OPTICS` -> `OFFLINE VAULT` -> `DESKTOP POS` -> `TEARDOWN (EXPLODED 330°)` -> `REASSEMBLY` -> `LAUNCH HOLD` -> `PULSE SYNC`.
  - Every gauge (`01 SYNC ENGINE` trace canvas, `02 VAULT / POWER`, `03 MOBILE MODULES`, `04 ATTITUDE`, `07 SUBSYSTEMS`, SVG coral leader callouts) derives deterministically from playhead `t ∈ [0, 25)` blended gently with vertical scroll progress (`window.scrollY`).
  - Touch screens (`pointer: coarse`) preserve `touch-action: pan-y` on initial view so page scrolling is never hijacked, with an explicit `ORBIT` display switch / pointer drag option.

## 4. Decision Log

1. **Full Light Field-Simulator Palette** over hybrid/obsidian — chosen for visual consistency between the Medusa JF-4 Hero and product showcase sections.
2. **Vanilla `three` procedural engine + `framer-motion` + `@radix-ui/react-*`** over R3F or hand-rolled DOM — guarantees React 19 compatibility, deterministic frame budget (`DPR <= 1.75`), zero `.glb` assets, and strict WCAG 2.2 AA Radix accessibility.
3. **Mobile App Focal Priority (`1.35x` scale)** paired with secondary Desktop POS module — ensures Mobile (Member + Owner) leads the visual hierarchy above and below the fold.
4. **Calibrated AA Coral & Teal Tokens (`#c73217` / `#0b7a6b` for white text)** — prevents sub-3.5:1 contrast failures on pills while maintaining vibrant `#ff5a3c` strokes and numerals.
