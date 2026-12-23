# SunSpot — Round 3 Submission Guide

## Devpost Copy (Ready to Paste)

### Tagline
Scrub the sun through your room. See where real light lands before you place a plant or desk.

### What it does
SunSpot puts a real-size glowing window frame right in your room. Hit **Play** and walk around hands-free as daylight sweeps from 6:00 AM to 6:00 PM across your desk and floor. Or drag the arc yourself to check a specific hour. Tap any desk or floor spot to drop a small ring and get a plain five-word answer: glare on your screen, full sun for herbs, bright indirect light for a monstera, or low light for a snake plant.

### Who it is for
Anyone setting up a desk near a window, picking a spot for houseplants, or trying to avoid late-afternoon screen glare before moving furniture.

### Why glasses instead of a phone
Sunlight falls on real floors and desks at full size. With glasses, you can stand back, hit Play, and walk around your room watching where the light lands instead of squinting at a small flat chart on a phone.

### What changed while building
- **Pulled the window back from 1.6 m to 3.5 m.** At 1.6 m, the 1.2 m x 1.4 m frame felt too close for the narrow glasses view. Moving it back let the full frame, top arc, buttons, and floor patch fit in one clean glance.
- **Added a hands-free Play / Pause sweep.** Raising your arm to drag gets tiring fast. One tap runs a smooth 12-second loop from 6 AM to 6 PM so you can watch the room change with your hands down. Grabbing the arc pauses it right away.
- **Removed every dark box behind text.** On real glasses optics, dark backgrounds turn clear. Keeping only bright floating letters and thin glowing lines made the UI feel much lighter and better suited for see-through lenses.
- **Capped surface rings at three.** Tapping a fourth spot smoothly fades out the oldest ring so the room stays calm and easy to read.

### Verified in Preview vs. Untested on Physical SPECS
- **Verified in Lens Studio 5.26 Preview:** real sun direction and shadows from 6 AM to 6 PM, North-facing wall cutoff at noon, Summer vs. Winter height shift, hands-free Play/Pause loop, manual drag pause, surface ring cap (3 max), soft golden-hour and tap chimes, 11/11 math checks, and 5/5 LEAF runtime tests.
- **Untested on physical SPECS:** how bright the light beams look near a real sunny window outdoors, how cleanly virtual rays stop behind real furniture and room meshes, long-session hand comfort, and real speaker volume in a room.

---

## Exact 1:40 YouTube Demo Shot List (Under 2-Minute Round 3 Limit)

Record your **Lens Studio Preview panel** with your own voice. Keep total length around **1:35 – 1:40**.

| Timestamp | What Happens in Preview | Voiceover (Plain Human English) |
|---|---|---|
| `0:00 – 0:15` | Live launch view in `Sunlit Room`: glowing `1.2 m x 1.4 m` window frame, soft diagonal sunbeam, desk patch, `Summer`, `[Play]`, `[W]` sill compass, and initial desk glare ring. | "This is SunSpot for SPECS. Before you move a desk or buy a plant, see where real sunlight lands in your room from 6 AM to 6 PM." |
| `0:15 – 0:38` | Click `[Play]` top-right so it switches to `[Pause]`. Put hands off drag and gently walk left/right with WASD while the sun sweeps smoothly across the desk and floor (let the golden-hour chime play once). | "I can tap Play and walk around hands-free. The sun sweeps a full day in twelve seconds, shifting from morning gold to noon to warm amber, with a quiet chime at golden hour." |
| `0:38 – 0:55` | Drag slightly along the top Solar Arc (auto-sweep pauses right away and label flips back to `[Play]`). Toggle `Summer` to `Winter`, then tap `[W]` to cycle to `N` so the beam cuts smoothly to zero. | "Dragging the arc pauses the loop immediately so I can stop on any hour. Summer and Winter switch sun height, and facing North cuts the direct beam to zero so light never passes through a wall." |
| `0:55 – 1:15` | Switch back to `W` / `Summer`, then click 4 spots on the desk and floor. Show the flat `0.22 m` rings, tap chimes, short 5-word verdicts, and the oldest ring fading out on the 4th tap. | "Tap any desk or floor spot to check how many hours of light reach it. Each ring shows a short verdict—like glare on your desk or bright indirect light—and keeps at most three rings on screen." |
| `1:15 – 1:30` | Hold a steady view showing the full frame, clean floating text with zero dark cards, and glowing window rails. | "One design lesson from testing in Preview: I pulled the window back to 3.5 meters so it fits the narrow glasses view, and removed dark pill boxes because dark backgrounds vanish on real see-through optics." |
| `1:30 – 1:40` | Slow final pull-back framing the full sunlit room. | "Everything runs offline—no dashboards, no cloud APIs. Just real sunlight in your space. Built for Learn AR with SPECS Round 3." |

---

## Final Submission Checklist

- [ ] Record your **1:40 YouTube demo** (under 2 minutes) from Lens Studio Preview with your real voice.
- [ ] Repo is public at `https://github.com/fokrulanthro16-eng/sunspot-specs` with `Project.esproj` and `devpost/design-brief.md` at the root.
- [ ] *(Only if you ever switch the repo to Private)*: invite `testing@devpost.com` and `jholmes@devpost.com` before January 25, 2027, 5:00 PM ET.
- [ ] Paste the Devpost copy above, add the YouTube link and GitHub URL, and submit.
