---
status: approved
---

# Design brief: SunSpot

## The one spatial moment
You stand in your room facing a real-size window frame. Hit Play and walk around hands-free—or drag sideways across the arc—as golden light sweeps from 6:00 AM to 6:00 PM across your desk and floor. Tap any spot to drop a flat ring and see right away whether it gets glare, full sun, bright indirect light, or shade.

## Why it belongs on glasses
- Uses: draws in the world, leaves your body free
- Why it is better than a phone or laptop: sunlight lands on your real desk, floor, and furniture at actual size. With the hands-free Play/Pause loop running, you can step back and look around the room without holding a screen.

## Product or overlay
- Type: overlay on your room's window and surfaces
- What the real version would sense: your real window opening, compass direction, and room wall/desk/floor mesh
- Stand-in for Preview: a `1.2 m x 1.4 m` window frame placed `3.5 m` ahead at launch, a small `N / E / S / W` compass ring on the bottom sill, and calibrated fallback planes (floor `y = 0.0 m`, desk `y = 0.75 m`) when Preview has no room mesh hit

## Where things live
- Where you look during the main task: across the room toward the window frame, desk, and floor patch
- Window frame: `1.2 m x 1.4 m` glowing thin frame with 2x2 mullions, anchored `3.5 m` ahead (pulled back from `1.6 m` so the full frame, arc, toggles, and floor patch fit comfortably inside the narrow glasses view)
- Season toggle (`Summer` / `Winter`): hairline luminous toggle on the top-left of the frame, no dark backing box
- Auto-sweep toggle (`[Play]` / `[Pause]`): hairline luminous toggle on the top-right beside the Solar Arc, no dark backing box
- Solar Arc and clock: curved arc inside the upper window with a moving sun marker and short clock readout (`3:30 PM`), no dark backing box
- Sill compass ring: `0.34 m` ring under the bottom sill showing `[W]`, `N`, `E`, `S` with luminous additive-safe text
- Sunbeam and light patch: soft feathered diagonal rays leading to a skewed light patch on the floor and desk (`+0.4 cm` surface offset so it never flickers)
- Sun-Hours Ring: flat `0.22 m` ring on any tapped desk or floor spot with a floating 4-to-5-word label (no dark backing box); at most 3 rings stay visible at once and the oldest fades out smoothly

## Hands and input
- Reposition window: pinch-grab the window frame with InteractionKit to move or turn it
- Hands-free loop: tap `[Play]` / `[Pause]` to run a smooth ~12-second sweep from 6:00 AM to 6:00 PM (plays a soft chime at golden hour once per loop)
- Manual time scrub: drag horizontally on the Solar Arc or in mid-air; manually dragging pauses auto-sweep right away so you stay in control
- Switch season: tap `Summer` / `Winter` to jump between high summer sun and low winter sun
- Rotate compass: tap the sill compass ring to cycle `N -> E -> S -> W`
- Drop a Sun-Hours Ring: tap any desk or floor spot to check how many hours of light reach that point from 6 AM to 6 PM
- Voice: none needed (every action uses simple pinch, drag, and tap)

## When things show
- Window frame, arc, `[Play]` / `[Pause]`, `Summer` / `Winter`, sill compass, sunbeam, and floor/desk patch: visible right at launch (default `3:30 PM`, West-facing summer sun)
- Back-face cutoff: when the sun sits behind the window wall (for example, North at noon), direct sunlight drops smoothly to zero so rays never pass through a wall
- Sun-Hours Rings: only where you tap; max 3 active at a time, oldest fades out smoothly when a 4th lands
- Additive-safe text: zero dark opaque boxes behind any label, because dark backgrounds turn transparent on real additive glasses optics

## Final design decisions (synced after Preview testing)
- Pulled the window frame back from `1.6 m` to `3.5 m` so the full frame, top arc, controls, and floor patch fit cleanly inside the narrow SPECS view.
- Added a minimal `[Play]` / `[Pause]` hands-free 12-second auto-sweep beside the Solar Arc so you can walk around without holding your hand up.
- Removed dark opaque pill boxes behind all window controls and verdict badges so typography stays clean on real additive glasses displays.
- Capped surface verdict rings at 3 active rings with smooth fade-out so the room stays calm and readable.

## Done criteria
Each one can be checked in Lens Studio Preview.
1. Within 2 seconds of launch, the full `1.2 m x 1.4 m` window frame, `Summer` toggle, `[Play]` toggle, Solar Arc, sill compass, sunlit shafts, and desk patch appear with zero runtime errors.
2. Tapping `[Play]` sweeps solar time smoothly from 6:00 AM to 6:00 PM in ~12 seconds with a golden-hour chime once per loop, and manually dragging pauses auto-sweep right away.
3. Toggling `Summer` / `Winter` changes noon sun height (summer strictly higher than winter), and cycling `N -> E -> S -> W` cuts direct light to zero on a North-facing window at noon.
4. Tapping 8 spots in a row keeps at most 3 `0.22 m` rings visible, plays a tap chime, and shows a short 4-to-5-word badge on every ring with no dark card backing.
5. Rapid scrubbing plus 10x season toggles produce zero NaN transforms and zero crashes.

## Verified in Preview vs. Untested on Physical SPECS
- **Verified in Lens Studio 5.26 Preview:** full 3D placement and scale, `[Play]` / `[Pause]` auto-sweep, manual arc drag pause, `Summer` / `Winter` sun height shift, `N / E / S / W` compass cycling, North noon beam cutoff, 3-ring cap with smooth fade, golden-hour and tap chimes, additive-safe text with zero dark boxes, 11/11 math checks, and 5/5 LEAF runtime tests.
- **Untested on physical SPECS hardware:** outdoor sunlight washout and real-world display brightness, physical room mesh occlusion behind real desks/walls/chairs, long-session arm fatigue, and real-world speaker volume in a noisy room.

## Out of scope
- Cloud APIs, live weather feeds, GPS lookups, or online plant databases
- Floating dashboards, sidebars, scroll lists, modal dialogs, or dark opaque cards
- Multi-user sync, saved sessions across restarts, or live camera window detection
- Recording, identifying, or following any other person

## Risks and open questions
- Bright rooms in a desktop preview can soften additive glow, so real glasses brightness and outdoor contrast still need a hardware pass.
- Preview relies on calibrated desk (`y = 0.75 m`) and floor (`y = 0.0 m`) planes when room mesh hits are missing.
