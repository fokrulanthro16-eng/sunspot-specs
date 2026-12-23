/**
 * SunSpotSurfaceTapStressScenario.ts
 * Drops 8 consecutive desk/floor verdict rings, verifies <= 3 cap, smooth fade cleanup,
 * tap chime playback, <= 5 words per badge, and West-facing afternoon desk Glare verdict.
 */

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { countVerdictWords } from "../SolarMath";
import { SunSpotApp } from "../SunSpotApp";

@component
export class SunSpotSurfaceTapStressScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const app = SunSpotApp.getInstance()!;
    app.windowAnchor.setSeason("summer");
    app.windowAnchor.setFacing("W");
    app.surfaceVerdict.clearAllRings();

    const startTapChimes = app.audioController.getCounts().tapChimeCount;
    const pts = [
      { x: 0.25, y: 0.75, z: -2.60 },
      { x: -0.35, y: 0.75, z: -2.45 },
      { x: 0.35, y: 0.0, z: -1.65 },
      { x: -0.20, y: 0.0, z: -1.25 },
      { x: 0.15, y: 0.75, z: -2.35 },
      { x: 0.50, y: 0.0, z: -1.90 },
      { x: -0.45, y: 0.0, z: -0.90 },
      { x: 0.18, y: 0.75, z: -2.55 },
    ];

    let glareSeen = false;
    for (const p of pts) {
      const exp = app.surfaceVerdict.dropVerdictAtRoomPoint(p);
      await nextFrame();
      expect(app.surfaceVerdict.getActiveRingCount(), "Active rings must cap at 3").toBeLessThan(4);
      const wc = countVerdictWords(exp.badgeText);
      expect(wc, `Badge "${exp.badgeText}" must be <= 5 words`).toBeLessThan(6);
      if (exp.category === "glare" && exp.badgeText.includes("Glare")) {
        glareSeen = true;
      }
    }

    await sleep(450);
    expect(app.surfaceVerdict.getActiveRingCount(), "Strictly 3 rings after fade").toBe(3);
    expect(glareSeen, "West-facing afternoon desk tap must report Glare verdict").toBe(true);
    expect(app.audioController.getCounts().tapChimeCount - startTapChimes, "Tap chime fired per ring").toBe(8);
  }
}
