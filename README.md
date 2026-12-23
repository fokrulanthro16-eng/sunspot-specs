# SunSpot

Scrub the sun through your room. See where real light lands before you place a plant or desk.

Built for **Learn AR with SPECS (Round 3)** on Snap SPECS using Lens Studio 5.26, InteractionKit 4.0, and 100% offline solar geometry. No cloud APIs, no external data feeds, and no floating dashboard panels.

## Core 3-Step Spatial Loop

1. **Instant 1:1 Window Anchor**: Opens directly into an active sunlit room. A thin glowing 1.2 m x 1.4 m window frame sits in front of you (pinch-repositionable with InteractionKit), with a compact N/S/E/W compass ring on its bottom sill and a curved Solar Arc + Summer/Winter solstice toggle along the top frame.
2. **Mid-Air Time Scrub**: Horizontal pinch-drag scrubs solar time smoothly from 6:00 AM to 6:00 PM with exponential damping. Feathered additive light shafts and a true skewed trapezoidal sunlight patch sweep across the floor and desk while shifting color temperature from cool gold morning (`#FFD89B`) to crisp warm noon (`#FFF4D6`) to golden hour amber (`#FF9E5E`), playing a soft chime at golden hour.
3. **Surface Tap Verdict**: Pinch-tap any floor or desk point to drop a flat 0.22 m Sun-Hours Ring (+0.004 m anti-z-fighting surface offset). At most 3 rings remain active; adding a 4th smoothly fades out the oldest. Every ring integrates hourly 6:00 AM to 6:00 PM direct-hit tests against the anchored window geometry and displays a short 4-to-5-word badge:
   - `Glare 3-6 PM · Shift Desk` (afternoon desk glare warning, amber pulse)
   - `5.0h Direct · Cactus / Herbs` (high direct sun, warm gold)
   - `3.5h Indirect · Good for Monstera` (bright indirect light, sage-gold)
   - `0.5h Low Light · Snake Plant` (low light, muted sage)

## Technical Architecture

All runtime scripts live under `Assets/Scripts/`:

- `SolarMath.ts` — Deterministic astronomical calculations in physical meters: hour angle (`H = 15° * (hour - 12)`), solstice declination (`+23.44°` / `-23.44°` at `40°N`), window-normal back-face culling (`dot <= 0` suppresses direct beam smoothly to `0`), 4-corner window ray projection onto room planes, hourly exposure integration, and concise badge generation.
- `WindowAnchorController.ts` — Manages the 1.2 m x 1.4 m window frame (`Interactable` + `InteractableManipulation`), sill N/S/E/W compass toggle, top Solar Arc with damped sun marker, Summer/Winter toggle, and calibrated room desk reference (`y = 0.75 m`).
- `LightShaftRenderer.ts` — Dynamically updates feathered additive light shafts (`depthWrite = false`, `BlendMode.Add`) and projected trapezoidal floor/desk patches with premultiplied alpha textures and time-of-day color temperature interpolation.
- `TimeScrubController.ts` — Handles top-arc drag scrubbing and free-space horizontal pinch-drag with exponential damping and golden-hour chime triggers.
- `SurfaceVerdictController.ts` — Hybrid Surface Resolver (`Physics.createGlobalProbe().rayCastSync` first, calibrated desk `y = 0.75 m` and floor `y = 0.0 m` fallback in Preview) plus flat 0.22 m verdict ring spawning, max-3 ring cap, fade cleanup, and camera-facing labels.
- `SpatialAudioController.ts` — Low-latency `AudioComponent` playback for the two locally generated procedural WAV clips (`Assets/Audio/chime_golden_hour.wav`, `Assets/Audio/tap_surface_ring.wav`).
- `SunSpotApp.ts` — Coordinates startup and exposes runtime state for automated LEAF scenarios.

## Automated Tests

Four LEAF 4.0.1 scenarios live in `Assets/Scripts/Tests/` and are registered via `LeafIndex`:

- `sunspot_boot_test` — Verifies frame, shafts, floor patch, compass, solar arc, and initial desk verdict ring on launch with finite transforms.
- `sunspot_scrub_stress_test` — Sweeps `6:00 -> 18:00 -> 6:00`, checks golden-hour chime playback, triggers 10x Summer/Winter toggles through InteractionKit, and confirms Summer noon elevation exceeds Winter noon.
- `sunspot_surface_tap_stress_test` — Drops 8 consecutive desk/floor rings, verifies active count caps at 3 after fade-out, checks every badge stays at or below 5 words, confirms tap chimes fire, and verifies West-facing afternoon desk glare verdict.
- `sunspot_compass_rotation_test` — Cycles `N -> E -> S -> W` through InteractionKit trigger, confirms North noon direct beam is `0`, East peaks in morning, and West peaks in afternoon.

## Design Brief & Documentation

- `devpost/design-brief.md` — Generated with the official `plan-lens` skill from `challengepost/learn-specs`.
- `SUBMISSION_GUIDE.md` — Devpost copy and exact 1:45 YouTube demo shot list.

## Opening the Project

1. Open `Project.esproj` in **Lens Studio 5.26** (or 5.25+).
2. Select **SPECS 27** stereo device and **Interactive** mode in the Preview panel.
3. Click and drag on the top Solar Arc to scrub time of day, tap `[W]` on the sill compass to cycle facing (`N -> E -> S -> W`), tap `Summer` to toggle solstice angle, and click any desk or floor spot to drop a Sun-Hours Ring.

## Assets & Licensing

- All audio clips (`chime_golden_hour.wav`, `tap_surface_ring.wav`) and feather textures (`beam_feather_v2.png`, `patch_feather_v2.png`, `sun_ring_v2.png`) were generated locally via deterministic Node.js synthesis scripts with zero copyrighted third-party media.
- Packages used: `InteractionKit 4.0.0`, `UIKit 4.0.1`, `Motion 4.0.0`, `Icons 4.0.0`, `Leaf 4.0.1`, and `SimpleVertexBaseColor`.
