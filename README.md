# SunSpot — Spatial Sunlight & Glare Preview for Snap SPECS

Scrub the sun through your room. See where real light lands before you place a plant or desk.

[![Lens Studio 5.26+](https://img.shields.io/badge/Lens%20Studio-5.26%2B-FFFC00?style=flat-square&logoColor=black)](https://lensstudio.com/)
[![Snap SPECS](https://img.shields.io/badge/Platform-Snap%20SPECS-111111?style=flat-square)](https://ar.snap.com/)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Offline Math](https://img.shields.io/badge/Solar%20Math-100%25%20Offline-D99B26?style=flat-square)](#architecture--deterministic-solar-math)
[![MIT License](https://img.shields.io/badge/License-MIT-4CAF50?style=flat-square)](LICENSE)

<p align="center">
  <img src="docs/screenshots/sunspot-hero.png" alt="SunSpot live Lens Studio Preview showing the 1.2 m x 1.4 m anchored window frame, feathered afternoon sunbeams, trapezoidal light patch, sill compass, Solar Arc, and 0.22 m desk glare ring" width="520" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/sunspot-preview-wide.png" alt="SunSpot running live inside Lens Studio Preview 1 in SPECS 27 Interactive mode" width="218" />
</p>

Built for **Learn AR with SPECS (Round 3)** on Devpost. SunSpot runs completely offline with zero external APIs, zero floating dashboard panels, and real-scale 1:1 geometry anchored directly inside your room.

---

## What It Does

Every element lives on the window frame, along the sunbeam, or flat on a tapped surface (strict Zero-HUD design, 5 words max per verdict badge):

1. **Instant 1:1 Window Anchor** — Opens directly into an active sunlit room with a thin glowing `1.2 m x 1.4 m` window frame (pinch-repositionable via InteractionKit 4.0), a flush bottom-sill `N / E / S / W` compass ring, and a curved top Solar Arc with a `Summer / Winter` solstice toggle.
2. **Mid-Air Time Scrub (`6:00 AM – 6:00 PM`)** — Horizontal pinch-drag scrubs the real solar hour angle with smooth exponential damping. Feathered additive shafts and a skewed trapezoidal light patch sweep across the floor and desk while shifting color temperature from cool morning gold (`#FFD89B`) to crisp warm noon (`#FFF4D6`) to golden-hour amber (`#FF9E5E`), triggering a soft chime at golden hour.
3. **Surface Tap Sun-Hours Verdict** — Pinch-tap any desk, shelf, or floor point to drop a flat `0.22 m` Sun-Hours Ring (`+0.004 m` anti-z-fighting offset). SunSpot integrates hourly `6:00 AM – 6:00 PM` direct-hit tests against the anchored window and shows a plain-English verdict badge (at most 3 rings stay active; adding a 4th smoothly fades out the oldest):
   - **Afternoon desk glare** (`y >= 0.55 m`, 2–5 PM hit): `Glare 4-6 PM · Shift Desk` (amber pulse)
   - **High direct sun** (`>= 4.5 h`): `5.0h Direct · Cactus / Herbs` (warm gold)
   - **Bright indirect** (`2.0 h – 4.4 h`): `3.5h Indirect · Good for Monstera` (sage-gold)
   - **Low light** (`< 2.0 h`): `0.5h Low Light · Snake Plant` (muted sage)

---

## Architecture & Deterministic Solar Math

```mermaid
flowchart LR
    W["WindowAnchorController<br/>(1.2m x 1.4m Frame, Sill N/E/S/W, Solar Arc)"] --> T["TimeScrubController<br/>(6 AM - 6 PM Damped Scrub)"]
    T --> M["SolarMath.ts<br/>(Hour Angle, Declination, Back-Face Check, Ray Projection)"]
    M --> L["LightShaftRenderer<br/>(Additive Feathered Shafts & Trapezoid Patch)"]
    M --> V["SurfaceVerdictController<br/>(Hybrid Surface Resolver & 0.22m Rings)"]
    T --> A["SpatialAudioController<br/>(Golden Hour Chime)"]
    V --> A2["SpatialAudioController<br/>(Surface Tap Chime)"]
    S["SunSpotApp"] --> W
    S --> T
    S --> V
    S --> L
    S --> A
```

- **Exact Solar Geometry (`Assets/Scripts/SolarMath.ts`)**:
  - Hour angle: `H = 15° * (hour - 12.0)` for `hour` in `[6.0, 18.0]`.
  - Declination: `+23.44°` (Summer Solstice) and `-23.44°` (Winter Solstice) at `40.0° N` default latitude.
  - Back-face culling: transforms the live 3D sun vector into the window's room frame; whenever `dot(sun, outwardNormal) <= 0` or the sun is below the horizon, direct beam intensity smoothly drops to `0` so sunlight never shines through a solid wall.
  - True 4-corner ray projection: intersects rays from all 4 window corners along the live beam vector with the floor (`y = 0.0 m`) and desk (`y = 0.75 m`) planes to form the real skewed trapezoid patch.
- **Hybrid Surface Resolver (`SurfaceVerdictController.ts`)**: Queries real physics/room mesh via `Physics.createGlobalProbe().rayCastSync` first, and falls back to calibrated room planes (`desk y = 0.75 m`, `floor y = 0.0 m`) when Preview has no room mesh hit.
- **InteractionKit 4.0 (`IK`)**: All grab, arc drag, compass/season toggle, and surface tap interactions use Snap's `Interactable` and `InteractableManipulation` components — zero legacy 2D phone `ScreenTransform` UI.
- **Procedural Audio & Textures**: `chime_golden_hour.wav`, `tap_surface_ring.wav`, `beam_feather_v3.png`, `patch_feather_v3.png`, and `sun_ring_v2.png` were generated locally with deterministic Node.js synthesis scripts (premultiplied RGBA for `BlendMode.Add`, `depthWrite = false`).

---

## Verification & Test Results

### Compile, Logs & Hygiene
- **TypeScript (`RecompileTypeScriptTool`)**: `succeeded` (`0` errors)
- **Lens Studio Preview Logger (`Preview 1`)**: `0` runtime errors in SunSpot (only 2 upstream deprecation warnings inside `InteractionKit 4.0.0`'s `HciPinchDetectionStrategy.js`); both procedural WAV clips loaded cleanly via `[AudioPlayer]`
- **Grep Gate**: `0` hits across `Assets/Scripts/`, `devpost/`, `README.md`, and `SUBMISSION_GUIDE.md`

### Deterministic Solar Math Invariants (`11 / 11 PASS`)

| Check | Result |
|---|---|
| Summer noon elevation > Winter noon elevation (`40°N`) | **PASS** (`73.44°` > `26.56°`) |
| North-facing window Summer noon direct beam | **PASS** (`0`, `dot = -0.2850`) |
| North-facing window Winter noon direct beam | **PASS** (`0`, `dot = -0.8945`) |
| West-facing afternoon desk glare verdict (`<= 5` words) | **PASS** (`"Glare 3-6 PM · Shift Desk"`, `5` words) |
| Default desk ring verdict (`<= 5` words) | **PASS** (`"Glare 4-5 PM · Shift Desk"`, `5` words) |
| East-facing window peaks in morning (`7–10 AM` vs `2–5 PM`) | **PASS** (`AM = 7.00` > `PM = 0.00`) |
| West-facing window peaks in afternoon (`2–5 PM` vs `7–10 AM`) | **PASS** (`PM = 7.00` > `AM = 0.00`) |
| Color temperature lerp (`noon > morning > golden` blue channel) | **PASS** (`0.839 > 0.608 > 0.369`) |
| Full `N/E/S/W × summer/winter × 6:00–18:00` NaN sweep | **PASS** (`0` NaN corners) |
| Low light verdict (`<= 5` words) | **PASS** (`"0.5h Low Light · Snake Plant"`, `5` words) |
| High direct sun verdict (`<= 5` words) | **PASS** (`"5.0h Direct · Cactus / Herbs"`, `4` words) |

### Live LEAF 4.0.1 Preview Scenarios (`4 / 4 PASSED` in `Preview 1` & `Headless Preview`)

| Scenario ID | What It Checks | Result |
|---|---|---|
| `sunspot_boot_test` | Frame, shafts, floor patch, compass, solar arc, and initial ring visible with finite transforms | **PASSED** |
| `sunspot_scrub_stress_test` | Rapid `6:00 → 18:00 → 6:00` sweep, golden-hour chime trigger, 10x `Summer/Winter` IK triggers | **PASSED** |
| `sunspot_surface_tap_stress_test` | 8 consecutive taps, strict `<= 3` active rings after fade, `<= 5` words per badge, glare verdict, tap chimes | **PASSED** |
| `sunspot_compass_rotation_test` | IK triggers cycle `E → S → W → N`, North noon = `0`, East AM > PM, West PM > AM | **PASSED** |

---

## Project Structure

```text
sunspot-specs/
├── Project.esproj                 # Lens Studio 5.26 project manifest (target: Spectacles)
├── devpost/
│   └── design-brief.md            # Approved plan-lens design brief
├── Assets/
│   ├── Audio/                     # Procedural WAV clips (chime_golden_hour, tap_surface_ring)
│   ├── Materials/                 # Configured Unlit materials (frame, shafts, patch, ring, desk)
│   ├── Textures/                  # Premultiplied feathered beam/patch/ring RGBA PNGs
│   └── Scripts/
│       ├── SolarMath.ts
│       ├── WindowAnchorController.ts
│       ├── LightShaftRenderer.ts
│       ├── TimeScrubController.ts
│       ├── SurfaceVerdictController.ts
│       ├── SpatialAudioController.ts
│       ├── SunSpotApp.ts
│       └── Tests/                 # LeafIndex + 4 LEAF 4.0.1 scenarios
├── docs/
│   └── screenshots/               # Live Lens Studio Preview captures
│       ├── sunspot-hero.png
│       └── sunspot-preview-wide.png
├── LICENSE                        # MIT License
├── README.md
└── SUBMISSION_GUIDE.md            # Devpost copy and 1:45 YouTube demo shot list
```

---

## Run Locally in Lens Studio 5.26+

1. Clone this repository and open `Project.esproj` in **Lens Studio 5.26** (or 5.25+).
2. In the Preview panel, select **SPECS 27** stereo device, **Interactive** input, and **Sunlit Room**.
3. Drag along the top Solar Arc to scrub `6:00 AM – 6:00 PM`, click `[W]` on the sill compass to cycle facing (`N → E → S → W`), click `Summer` to toggle solstice angle, and click desk or floor spots to drop `0.22 m` Sun-Hours Rings.

---

## License & Credits

Released under the [MIT License](LICENSE). Copyright (c) 2026 Fokrul Islam.

All runtime audio clips and feathered textures were synthesized locally with deterministic Node.js scripts (no third-party copyrighted media). Built with Snap's official `InteractionKit 4.0.0`, `UIKit 4.0.1`, `Motion 4.0.0`, `Icons 4.0.0`, `Leaf 4.0.1`, and `SimpleVertexBaseColor` packages.
