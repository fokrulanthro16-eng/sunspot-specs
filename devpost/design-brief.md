---
status: approved
---

# Design brief: SunSpot

<!-- Filled in by plan-lens from the SunSpot specification. Uses the creator's exact numbers; values added for preview comfort are marked (default). -->

## The one spatial moment
You stand in your room looking at a window frame anchored at real size. As you pinch-drag sideways in mid-air from 6:00 AM to 6:00 PM, real solar geometry swings golden shafts and a true skewed trapezoid patch of sunlight across your floor and desk, and pinching any floor or desk spot drops a flat 0.22 m Sun-Hours Ring with a short plain-English verdict for plant or desk placement.

## Why it belongs on glasses
- Uses: draws in the world, leaves your body free
- Why it's better than the phone or laptop version: sunlight lands on the actual floor, desk, and sill at 1:1 scale as you walk around the room, so you judge glare and plant spots where the light hits instead of reading a flat 2D chart on a phone.

## Product or overlay
- Type: overlay on your room's window and surfaces (using real 3D solar geometry)
- What the real version would sense: your real window opening, compass facing, and room wall/desk/floor mesh
- Stand-in for the preview: an active 1.2 m x 1.4 m window frame placed 1.6 m ahead at start (default), a flush N/S/E/W compass ring on its bottom sill to pick window facing, and calibrated fallback planes (floor y = 0.0 m, desk y = 0.75 m) whenever room mesh hits are unavailable in Preview

## Where things live
- Where the user is looking during the main task: across the room toward the window opening, the floor, and the desk surface about 0.75 m high, slightly below eye level
- Window frame anchor: 1.2 m x 1.4 m (120 cm x 140 cm) thin glowing frame, pre-placed 1.6 m in front of start facing the viewer (default), bottom sill at 0.85 m height (default), pinch-repositionable at real scale
- Sill compass ring: compact N/S/E/W ring sitting flush along the bottom edge of the window frame, 0.34 m diameter (default)
- Top solar arc & solstice toggle: thin curved arc hugging the top edge of the window frame showing the 6:00 AM to 6:00 PM sun marker plus one Summer / Winter button
- Sunbeams and surface patch: feathered additive light shafts exiting the window frame along the live sun vector onto a flat projected trapezoid patch on the floor or desk (+0.4 cm offset above the surface so it never flickers)
- Sun-Hours Ring: 0.22 m (22 cm) flat ring lying directly on any tapped floor, desk, or shelf point (+0.4 cm offset) with a short hovering label (5 words max) just above the ring; at most 3 rings stay active and the oldest fades out smoothly

## Hands and input
- Reposition window: pinch-grab the window frame with InteractionKit to move it anywhere on the wall
- Scrub time of day: horizontal pinch-drag in mid-air smoothly scrubs solar hour from 6:00 AM to 6:00 PM (with damped smoothing and a subtle golden-hour chime)
- Switch season: pinch the Summer / Winter toggle sitting on the top solar arc (+23.44 deg Summer solstice vs -23.44 deg Winter solstice at 40 deg N latitude)
- Change compass facing: pinch the sill N / E / S / W compass control to rotate which way the window faces
- Drop Sun-Hours Ring: pinch-tap any floor, desk, or shelf spot to run an hourly 6 AM to 6 PM direct-hit check against the anchored window and drop a verdict ring with a tap chime
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: none needed (every action uses standard pinch, drag, and tap)

## When things show
- Window frame, sill compass, top solar arc, sunbeams, and floor/desk light patch: show immediately on launch within 2 seconds in an active sunlit room (default 3:30 PM afternoon sun facing West or South so the patch is clearly visible right away)
- Back-face culling: when the sun sits behind the window plane (dot product <= 0), direct beam intensity smoothly drops to 0 so sunlight never passes through a solid wall
- Sun-Hours Ring and 5-word verdict label: appear only where you pinch-tap; up to 3 rings remain at once and adding a 4th smoothly fades out the oldest
- Time readout: compact single hour marker hugging the top solar arc (no floating HUD panels, sidebars, scroll lists, or modal windows)
- If something needs attention out of view: soft golden-hour chime during late-afternoon scrubbing and soft tap chime when a verdict ring lands

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Within 2 seconds of launch, the 1.2 m x 1.4 m window frame, sill compass, top solar arc, and active sunbeam/floor patch are visible with zero runtime exceptions.
2. Pinch-dragging horizontally from 6:00 AM to 18:00 PM moves the sun marker along the top arc, shifts the trapezoidal light patch and color temperature across the day (cool gold morning -> crisp warm noon -> amber golden hour), and suppresses direct beams when the sun is behind the window plane.
3. Toggling Summer vs Winter changes noon solar elevation deterministically (Summer 12:00 PM strictly higher than Winter 12:00 PM), and cycling N -> E -> S -> W changes beam direction and peak exposure hours (East peaks morning, West peaks afternoon, North gets 0 direct noon sun at 40 deg N).
4. Tapping 8 consecutive floor/desk points keeps at most 3 active 0.22 m Sun-Hours Rings visible, plays the tap chime, smoothly fades the oldest ring, and shows a crisp 4-to-5-word badge on every ring (including a West-facing afternoon desk glare verdict such as "Glare 2-4 PM · Shift Desk").
5. Rapid stress scrubbing (6:00 -> 18:00 -> 6:00) plus 10x Summer/Winter toggles produce zero NaN transforms and zero runtime errors.

## Out of scope
- Cloud APIs, live weather feeds, GPS lookups, or online plant databases (100% offline math)
- Floating dashboard panels, sidebars, scroll lists, modal dialogs, or dark opaque cards
- Multi-user sync, saved sessions across restarts, or live camera window recognition
- Recording, identifying, or following any other person

## Risks and open questions
- Feel unproven: real-world arm fatigue during long mid-air horizontal scrubbing and real glasses brightness outdoors can only be judged on physical SPECS hardware.
- Preview stand-in note: Lens Studio Preview does not supply real room mesh everywhere, so surface taps use a Hybrid Surface Resolver (real physics/world-query hit first, then calibrated floor y = 0.0 m and desk y = 0.75 m planes).
- Mid-air horizontal drag in Preview relies on the standard InteractionKit drag/interactor path paired with a direct-pinch horizontal scrub target on the solar arc so both hands and Preview mouse work cleanly.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (InteractionKit 4.0 / `IK`) and UIKit (where helpful for compact frame controls, strictly zero floating HUD panels) so interactions work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters (window 120 cm x 140 cm, ring diameter 22 cm, +0.4 cm anti-z-fighting offset on floor decals). Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Keep beams additive with depth-write OFF and soft edge falloff, and keep badge text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes (keep under 1:45 for Round 3 target) of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
