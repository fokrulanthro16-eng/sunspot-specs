/**
 * SunSpotCompassRotationScenario.ts
 * Cycles N -> E -> S -> W via InteractionKit trigger and validates deterministic beam culling/peaks.
 */

import { DefaultLeafInteractor } from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor";
import { findInteractableByName } from "Leaf.lspkg/Interactors/InteractableUtils";
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { DEFAULT_EVENT_TIMEOUT_MS, nextFrame } from "Leaf.lspkg/Utils/common/Utils";
import { SunSpotApp } from "../SunSpotApp";

@component
export class SunSpotCompassRotationScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const app = SunSpotApp.getInstance()!;
    const compassInteractable = findInteractableByName("SillCompassControl");
    expect(compassInteractable !== undefined, "SillCompassControl interactable must exist").toBe(true);

    const interactor = new DefaultLeafInteractor("SunSpotCompassTester");
    interactor.eventTimeoutMs = DEFAULT_EVENT_TIMEOUT_MS;

    app.windowAnchor.setSeason("summer");
    app.windowAnchor.setFacing("N");
    const visited: string[] = [];

    for (let i = 0; i < 4; i++) {
      await interactor.trigger(compassInteractable!);
      await nextFrame();
      visited.push(app.windowAnchor.getFacing());
    }
    expect(visited.join(","), "Compass must cycle E,S,W,N deterministically").toBe("E,S,W,N");

    app.windowAnchor.setFacing("N");
    app.timeScrub.setHourImmediate(12.0, false);
    expect(app.lightRenderer.getLastDirectIntensity(), "North noon direct beam must be 0").toBe(0);

    app.windowAnchor.setFacing("E");
    app.timeScrub.setHourImmediate(8.5, false);
    const eastMorning = app.lightRenderer.getLastDirectIntensity();
    app.timeScrub.setHourImmediate(15.5, false);
    const eastAfternoon = app.lightRenderer.getLastDirectIntensity();
    expect(eastMorning, "East morning intensity must exceed afternoon").toBeGreaterThan(eastAfternoon);

    app.windowAnchor.setFacing("W");
    app.timeScrub.setHourImmediate(8.5, false);
    const westMorning = app.lightRenderer.getLastDirectIntensity();
    app.timeScrub.setHourImmediate(15.5, false);
    const westAfternoon = app.lightRenderer.getLastDirectIntensity();
    expect(westAfternoon, "West afternoon intensity must exceed morning").toBeGreaterThan(westMorning);
  }
}
