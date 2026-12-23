/**
 * SunSpotSweepToggleScenario.ts
 * Verifies the hands-free [Play] / [Pause] auto-sweep loop and instant manual scrub override.
 */

import { DefaultLeafInteractor } from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor";
import { findInteractableByName } from "Leaf.lspkg/Interactors/InteractableUtils";
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { DEFAULT_EVENT_TIMEOUT_MS, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { SunSpotApp } from "../SunSpotApp";

@component
export class SunSpotSweepToggleScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const app = SunSpotApp.getInstance()!;
    const sweepInteractable = findInteractableByName("AutoSweepToggle");
    expect(sweepInteractable !== undefined, "AutoSweepToggle interactable must exist").toBe(true);

    const interactor = new DefaultLeafInteractor("SunSpotSweepTester");
    interactor.eventTimeoutMs = DEFAULT_EVENT_TIMEOUT_MS;

    // Ensure paused start, then trigger [Play]
    app.timeScrub.setAutoSweep(false);
    app.timeScrub.setHourImmediate(10.0, false, false);
    const startHour = app.timeScrub.getDisplayHour();

    await interactor.trigger(sweepInteractable!);
    await nextFrame();
    expect(app.timeScrub.isAutoSweepPlaying(), "Auto-sweep must activate on Play tap").toBe(true);

    await sleep(650);
    const movedHour = app.timeScrub.getDisplayHour();
    expect(movedHour, "Auto-sweep must advance solar time smoothly").toBeGreaterThan(startHour + 0.25);

    // Manual scrub immediately pauses auto-sweep
    app.timeScrub.setTargetHour(14.5, false, true);
    await nextFrame();
    expect(app.timeScrub.isAutoSweepPlaying(), "Manual scrub must pause auto-sweep").toBe(false);

    // Trigger Play then Pause via IK
    await interactor.trigger(sweepInteractable!);
    await nextFrame();
    expect(app.timeScrub.isAutoSweepPlaying(), "Second tap resumes auto-sweep").toBe(true);
    await interactor.trigger(sweepInteractable!);
    await nextFrame();
    expect(app.timeScrub.isAutoSweepPlaying(), "Third tap pauses auto-sweep").toBe(false);

    // Restore clean initial afternoon state
    app.timeScrub.setHourImmediate(15.5, false, false);
  }
}
