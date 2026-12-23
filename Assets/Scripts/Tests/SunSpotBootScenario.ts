/**
 * SunSpotBootScenario.ts
 * Verifies active 1:1 window frame, beams, floor patch, compass, solar arc, and initial ring on boot.
 */

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { findSceneObjectByName, sleep, waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import { SunSpotApp } from "../SunSpotApp";

function assertFiniteTransform(obj: SceneObject, label: string): void {
  const p = obj.getTransform().getWorldPosition();
  const s = obj.getTransform().getLocalScale();
  expect(isFinite(p.x) && isFinite(p.y) && isFinite(p.z), `${label} position must be finite`).toBe(true);
  expect(isFinite(s.x) && isFinite(s.y) && isFinite(s.z), `${label} scale must be finite`).toBe(true);
}

@component
export class SunSpotBootScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    await waitUntil(() => SunSpotApp.getInstance() !== null, 2000, () => "SunSpotApp initialized");
    const app = SunSpotApp.getInstance()!;

    const frame = findSceneObjectByName("SunSpotWindowFrame");
    const shafts = findSceneObjectByName("SunSpotLightShafts");
    const floorPatch = findSceneObjectByName("SunSpotFloorPatch");
    const compass = findSceneObjectByName("SillCompassControl");
    const solarArc = findSceneObjectByName("TopSolarArcScrub");

    expect(frame !== undefined, "SunSpotWindowFrame must exist").toBe(true);
    expect(shafts !== undefined, "SunSpotLightShafts must exist").toBe(true);
    expect(floorPatch !== undefined, "SunSpotFloorPatch must exist").toBe(true);
    expect(compass !== undefined, "SillCompassControl must exist").toBe(true);
    expect(solarArc !== undefined, "TopSolarArcScrub must exist").toBe(true);

    await sleep(400);
    expect(frame!.enabled, "Window frame must be visible").toBe(true);
    expect(app.lightRenderer.isPatchVisible(), "Sunlit patch must be active on launch").toBe(true);
    expect(app.surfaceVerdict.getActiveRingCount(), "Initial desk verdict ring visible").toBeGreaterThan(0);

    assertFiniteTransform(frame!, "SunSpotWindowFrame");
    assertFiniteTransform(shafts!, "SunSpotLightShafts");
    assertFiniteTransform(floorPatch!, "SunSpotFloorPatch");
  }
}
