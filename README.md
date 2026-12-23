# SunSpot — Spatial Sunlight & Glare Preview for Snap SPECS

Scrub the sun through your room. See where real light lands before you place a plant or desk.

[![Lens Studio 5.26+](https://img.shields.io/badge/Lens%20Studio-5.26%2B-FFFC00?style=flat-square&logoColor=black)](https://lensstudio.com/)
[![Snap SPECS](https://img.shields.io/badge/Platform-Snap%20SPECS-111111?style=flat-square)](https://ar.snap.com/)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Offline](https://img.shields.io/badge/Network-100%25%20Offline-D99B26?style=flat-square)](#how-it-works)
[![MIT License](https://img.shields.io/badge/License-MIT-4CAF50?style=flat-square)](LICENSE)

<p align="center">
  <img src="docs/screenshots/sunspot-hero.png" alt="SunSpot live Lens Studio Preview showing the 1.2 m x 1.4 m window frame, feathered sunbeams, light patch, Summer toggle, Play toggle, sill compass, and 0.22 m glare ring" width="520" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/sunspot-preview-wide.png" alt="SunSpot running live inside Lens Studio Preview 1 in SPECS 27 Interactive mode" width="218" />
</p>

Built for **Learn AR with SPECS (Round 3)** on Devpost. SunSpot runs completely offline with zero floating dashboards, zero dark opaque boxes, and real-size geometry anchored in your room.

---

## What It Does

Every control sits on the window frame, in the light beam, or flat on a tapped surface:

1. **Window frame at real size** — Opens right into a sunlit room with a thin glowing `1.2 m x 1.4 m` window frame (grab and move it with InteractionKit), a `N / E / S / W` compass ring on the bottom sill, a `Summer / Winter` switch top-left, and a `[Play]` / `[Pause]` switch top-right.
2. **Hands-free sweep or manual scrub (`6:00 AM – 6:00 PM`)** — Tap `[Play]` to let a full day loop in about 12 seconds while you walk around hands-free. Drag sideways across the Solar Arc at any moment to pause the loop and stop on an exact hour. Light warms from morning gold (`#FFD89B`) to crisp noon (`#FFF4D6`) to amber golden hour (`#FF9E5E`), with a quiet chime once per loop.
3. **Tap any spot for a light verdict** — Tap a desk or floor point to drop a flat `0.22 m` ring (`+0.4 cm` above the surface so it never flickers). It checks how many hours of sunlight hit that exact spot from 6 AM to 6 PM and prints a short label in plain English (max 3 rings at a time; the oldest fades out smoothly):
   - **Afternoon desk glare:** `Glare 4-6 PM · Shift Desk`
   - **High direct sun (`>= 4.5 h`):** `5.0h Direct · Cactus / Herbs`
   - **Bright indirect (`2.0 – 4.4 h`):** `3.5h Indirect · Good for Monstera`
   - **Low light (`< 2.0 h`):** `0.5h Low Light · Snake Plant`

---

## How It Works

```mermaid
flowchart LR
    W["WindowAnchorController<br/>(Frame, Sill Compass, Arc, Summer, Play)"] --> T["TimeScrubController<br/>(12s Loop & Manual Scrub)"]
    T --> M["SolarMath.ts<br/>(Sun Direction, Wall Cutoff, 4-Corner Patch)"]
    M --> L["LightShaftRenderer<br/>(Soft Sunbeams & Floor/Desk Patch)"]
    M --> V["SurfaceVerdictController<br/>(Hybrid Surface Tap & 3-Ring Cap)"]
    T --> A["SpatialAudioController<br/>(Golden Hour & Tap Chimes)"]
    V --> A
```

- **Sun path (`Assets/Scripts/SolarMath.ts`):** Computes real sun angles for `6:00 AM – 6:00 PM` at `40°N` (`+23.44°` Summer, `-23.44°` Winter). When the sun sits behind the window wall (for example, North at noon), direct rays drop smoothly to zero so light never passes through a wall.
- **Additive-safe text:** Dark boxes vanish on real see-through glasses optics, so every label uses luminous floating typography and thin hairline rails with zero dark cards.
- **Surface tap fallback (`SurfaceVerdictController.ts`):** Checks physics/room mesh hits first, then falls back cleanly to calibrated desk (`y = 0.75 m`) and floor (`y = 0.0 m`) planes when Preview has no room mesh hit.
- **Audio & textures:** Both chimes (`chime_golden_hour.wav`, `tap_surface_ring.wav`) and all feather textures were generated locally with Node.js scripts—zero copyrighted assets, zero external APIs.

---

## Final Design Decisions

- Pulled the window frame back from `1.6 m` to `3.5 m` so the full frame, top arc, toggles, and floor patch fit inside the narrow SPECS view.
- Added `[Play]` / `[Pause]` hands-free 12-second auto-sweep so you can inspect the room with your arms down; manual drag pauses it instantly.
- Removed dark opaque pill boxes behind all text for real additive glasses optics.
- Kept at most 3 surface verdict rings active with smooth fade-out.

---

## Verified in Preview vs. Untested on Physical SPECS

| Verified in Lens Studio 5.26 Preview | Untested on Physical SPECS Hardware |
|---|---|
| Full 3D window, beams, and trapezoidal desk/floor patch | Outdoor sunlight washout and real-world brightness |
| `[Play]` / `[Pause]` 12 s auto-sweep and instant drag pause | Real room mesh occlusion behind furniture and walls |
| `Summer` / `Winter` height shift & North noon wall cutoff | Hand-tracking comfort over long sessions |
| Max 3 rings, smooth fade, chimes, additive-safe text | Real speaker volume in a noisy room |

### Automated Checks
- **TypeScript (`RecompileTypeScriptTool`):** `succeeded` (`0` errors)
- **Preview Logger (`Preview 1`):** `0` errors in SunSpot (only 2 upstream deprecation warnings inside `InteractionKit 4.0.0`'s `HciPinchDetectionStrategy.js`)
- **Solar math checks (`Node.js`):** `11 / 11 PASS` (solstice elevation, North noon = `0`, East AM > PM, West PM > AM, glare & plant labels `<= 5` words, color temperature lerp, zero NaN sweep)
- **LEAF 4.0.1 runtime tests:** `5 / 5 PASSED`
  - `sunspot_boot_test`
  - `sunspot_scrub_stress_test`
  - `sunspot_surface_tap_stress_test`
  - `sunspot_compass_rotation_test`
  - `sunspot_autosweep_test`

---

## Project Structure

```text
sunspot-specs/
├── Project.esproj                 # Lens Studio 5.26 project manifest (target: Spectacles)
├── devpost/
│   └── design-brief.md            # Synced plan-lens design brief
├── Assets/
│   ├── Audio/                     # Local procedural WAV chimes
│   ├── Materials/                 # Unlit additive/alpha materials
│   ├── Textures/                  # Feathered beam, patch, and ring PNGs
│   └── Scripts/
│       ├── SolarMath.ts
│       ├── WindowAnchorController.ts
│       ├── LightShaftRenderer.ts
│       ├── TimeScrubController.ts
│       ├── SurfaceVerdictController.ts
│       ├── SpatialAudioController.ts
│       ├── SunSpotApp.ts
│       └── Tests/                 # LeafIndex + 5 LEAF 4.0.1 scenarios
├── docs/
│   └── screenshots/
│       ├── sunspot-hero.png
│       └── sunspot-preview-wide.png
├── LICENSE                        # MIT License
├── README.md
└── SUBMISSION_GUIDE.md            # Plain-English Devpost copy & 1:40 demo shot list
```

---

## Run Locally in Lens Studio 5.26+

1. Clone this repository and open `Project.esproj` in **Lens Studio 5.26** (or 5.25+).
2. In Preview, pick **SPECS 27**, **Interactive**, and **Sunlit Room**.
3. Tap `[Play]` to watch a full day loop hands-free, drag the top arc to pick an hour, tap `Summer` or `[W]` to change season or direction, and tap desk or floor spots to drop Sun-Hours Rings.

---

## License & Credits

Released under the [MIT License](LICENSE). Copyright (c) 2026 Fokrul Islam.

All audio clips and feathered textures were generated locally via deterministic Node.js scripts. Built with Snap's official `InteractionKit 4.0.0`, `UIKit 4.0.1`, `Motion 4.0.0`, `Icons 4.0.0`, `Leaf 4.0.1`, and `SimpleVertexBaseColor` packages.
