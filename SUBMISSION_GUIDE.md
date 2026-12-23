# SunSpot — Round 3 Submission Guide

## Devpost Copy (Ready to Paste)

### Tagline
Scrub the sun through your room. See where real light lands before you place a plant or desk.

### What it does
SunSpot anchors a real-scale 1.2 m x 1.4 m window frame in your room and simulates real solar geometry from 6:00 AM to 6:00 PM for both Summer and Winter solstices (default 40°N). Pinch-drag horizontally to sweep sunlit shafts and a skewed trapezoidal light patch across your floor and desk, then pinch-tap any surface spot to drop a flat 0.22 m Sun-Hours Ring with a short 4-to-5-word verdict for glare or plant placement.

### Who it is for
People setting up a home desk near a window, picking spots for houseplants, or checking afternoon screen glare before moving furniture.

### Why glasses instead of a phone
Sunlight falls across real floors and desks at 1:1 scale. Looking straight through your room while sweeping the sun lets you judge glare and plant spots where the light hits instead of squinting at a flat chart on a phone screen.

### How it was built
- **Engine:** Lens Studio 5.26 targeting SPECS (`DeviceTracking: World`, InteractionKit 4.0, Leaf 4.0.1).
- **Offline solar math:** Real hour angle (`H = 15° * (hour - 12)`), solstice declination (`±23.44°`), back-face culling against the window plane normal, 4-corner ray projection onto floor (`y = 0.0 m`) and desk (`y = 0.75 m`) planes, and hourly 6 AM–6 PM exposure integration in `Assets/Scripts/SolarMath.ts`.
- **Zero-HUD design:** Every control lives on the window frame, along the sunbeam, or flat on the tapped surface. No floating dashboards, sidebars, or modal menus.
- **Audio & visuals:** Procedural WAV chimes (`chime_golden_hour.wav`, `tap_surface_ring.wav`) and premultiplied feather textures generated locally with zero external APIs or copyrighted assets.
- **Verification:** 11/11 numerical math invariants passing in Node.js and 4/4 automated LEAF 4.0.1 runtime scenarios passing in Lens Studio Preview.

### Key takeaways
- Real-scale spatial testing in Preview matters immediately: pulling the 1.2 m x 1.4 m frame back from 1.6 m to 3.5 m brought the top Solar Arc, solstice toggle, sill compass, and floor patch into one balanced view.
- World-space `Text` sizes need deliberate tuning for additive glasses displays so short labels stay crisp over sunlit wood without dark background cards.
- Running a real test runner inside Preview caught a subtle indirect-hours display bug (`7.0h Indirect`) and forced proper culling/word-count discipline early.

---

## Exact 1:45 YouTube Demo Shot List (Under 2-Minute Round 3 Limit)

Record your **Lens Studio Preview panel** with your own voiceover. Keep total length between **1:35 and 1:45**.

| Timestamp | Visual Action in Preview | Voiceover Script Beat |
|---|---|---|
| `0:00 – 0:15` | Show the live boot view in Interactive Preview: glowing 1.2 m x 1.4 m window frame, sunlit afternoon desk patch, `Summer` pill, `3:30 PM` arc marker, `[W]` sill compass, and initial `Glare 4-6 PM · Shift Desk` ring. | "This is SunSpot for SPECS. Before you place a desk or a houseplant, scrub the sun through your room at real scale and see where real light lands." |
| `0:15 – 0:40` | Drag horizontally across the top Solar Arc from `6:00 AM` through `12:00 PM` to `6:00 PM`. Let viewers watch the trapezoid patch swing across the desk and floor and shift from cool morning gold to crisp noon to warm golden-hour amber (pause slightly at ~4:30 PM so the golden-hour chime plays). | "Dragging horizontally moves the real solar hour angle from 6 AM to 6 PM. Color temperature shifts across the day, and all four window corners project onto the floor and desk plane to form the real skewed patch." |
| `0:40 – 1:00` | Click `Summer` to toggle to `Winter`. Point out the lower solar angle stretching light further into the room. Then click `[W]` on the sill compass to cycle `W -> N -> E -> S`, stopping briefly on `N` so viewers see direct rays cut smoothly to zero behind the wall. | "Toggling Summer and Winter switches declination between +23.44 and -23.44 degrees. Cycling the sill compass rotates facing; when the sun is behind a north-facing window, back-face culling drops direct rays to zero so sunlight never passes through a wall." |
| `1:00 – 1:25` | Switch back to `W` / `Summer`, then click 4 spots across the desk and floor to drop flat 0.22 m Sun-Hours Rings. Highlight the amber glare warning on the desk, plant verdicts on the floor, tap chimes, and the oldest ring fading out cleanly on the 4th tap. | "Tap any floor or desk spot to run an hourly 6 AM to 6 PM direct-hit check against this window. It drops a flat 22-centimeter ring with a short 5-word verdict, plays a chime, and keeps at most three rings active so the room stays uncluttered." |
| `1:25 – 1:45` | Walk slightly left/right with WASD/mouse look to show real 3D anchoring and clean Zero-HUD geometry. Finish on the wide room shot. | "Everything runs 100% offline with InteractionKit 4.0 and real astronomical math—no floating dashboards, no external APIs. Built for Learn AR with SPECS Round 3." |

---

## Final Submission Checklist

- [ ] Confirm public YouTube video link is **under 2 minutes** (target `1:45`), recorded from Lens Studio Preview with your real voice.
- [ ] Push `main` branch of `C:\Users\Intelliyash\Documents\sunspot-specs` to GitHub / GitLab / Bitbucket (verify `devpost/design-brief.md` sits alongside `Project.esproj` at repo root).
- [ ] **If repository is Private:** invite **`testing@devpost.com`** and **`jholmes@devpost.com`** as collaborators **before January 25, 2027 at 5:00 PM ET**.
- [ ] Paste the Devpost description copy above, attach the YouTube link and repo URL, and submit.
