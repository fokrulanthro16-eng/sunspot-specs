/**
 * SunSpotScrubStressScenario.ts
 * Rapid scrub sweep (6:00 -> 18:00 -> 6:00) plus 10x Summer/Winter toggles via InteractionKit.
 */

import { DefaultLeafInteractor } from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor";
import { findInteractableByName } from "Leaf.lspkg/Interactors/InteractableUtils";
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { DEFAULT_EVENT_TIMEOUT_MS, findSceneObjectByName, nextFrame } from "Leaf.lspkg/Utils/common/Utils";
import { computeSolarState } from "../SolarMath";
import { SunSpotApp } from "../SunSpotApp";

function assertFiniteTransform(obj: SceneObject, label: string): void {
  const p = obj.getTransform().getWorldPosition();
  const s = obj.getTransform().getLocalScale();
  expect(isFinite(p.x) && isFinite(p.y) && isFinite(p.z), `${label} position must be finite`).toBe(true);
  expect(isFinite(s.x) && isFinite(s.y) && isFinite(s.z), `${label} scale must be finite`).toBe(true);
}

@component
export class SunSpotScrubStressScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const app = SunSpotApp.getInstance()!;
    expect(app !== null, "SunSpotApp must be ready").toBe(true);

    const frame = findSceneObjectByName("SunSpotWindowFrame")!;
    const floorPatch = findSceneObjectByName("SunSpotFloorPatch")!;
    const seasonInteractable = findInteractableByName("SolsticeSeasonToggle");
    expect(seasonInteractable !== undefined, "SolsticeSeasonToggle interactable must exist").toBe(true);

    const interactor = new DefaultLeafInteractor("SunSpotScrubTester");
    interactor.eventTimeoutMs = DEFAULT_EVENT_TIMEOUT_MS;

    const beforeChimes = app.audioController.getCounts().goldenChimeCount;

    for (let h = 6.0; h <= 18.0; h += 0.5) {
      app.timeScrub.setHourImmediate(h, true);
      assertFiniteTransform(frame, "Frame during forward scrub");
      assertFiniteTransform(floorPatch, "FloorPatch during forward scrub");
    }
    for (let h = 18.0; h >= 6.0; h -= 0.5) {
      app.timeScrub.setHourImmediate(h, false);
      assertFiniteTransform(frame, "Frame during reverse scrub");
      assertFiniteTransform(floorPatch, "FloorPatch during reverse scrub");
    }

    const afterChimes = app.audioController.getCounts().goldenChimeCount;
    expect(afterChimes, "Golden hour scrub must trigger chime").toBeGreaterThan(beforeChimes);

    for (let i = 0; i < 10; i++) {
      await interactor.trigger(seasonInteractable!);
      await nextFrame();
      assertFiniteTransform(frame, "Frame after season toggle");
    }

    const win = app.windowAnchor.getWindowGeometry();
    const summerNoon = computeSolarState(12.0, "summer", { ...win, facing: "S" });
    const winterNoon = computeSolarState(12.0, "winter", { ...win, facing: "S" });
    expect(summerNoon.elevationDeg, "Summer noon must exceed Winter noon").toBeGreaterThan(
      winterNoon.elevationDeg
    );

    app.windowAnchor.setSeason("summer");
    app.windowAnchor.setFacing("W");
    app.timeScrub.setHourImmediate(15.5, false);
  }
}
