/**
 * LeafIndex.ts
 * Registers all SunSpot LEAF scenarios for automated Preview verification.
 */

import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
import { SunSpotBootScenario } from "./SunSpotBootScenario";
import { SunSpotCompassRotationScenario } from "./SunSpotCompassRotationScenario";
import { SunSpotScrubStressScenario } from "./SunSpotScrubStressScenario";
import { SunSpotSurfaceTapStressScenario } from "./SunSpotSurfaceTapStressScenario";
import { SunSpotSweepToggleScenario } from "./SunSpotSweepToggleScenario";

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static readonly scenarios: ScenarioMetadata[] = [
    { id: "sunspot_boot_test", typename: SunSpotBootScenario.getTypeName() },
    { id: "sunspot_scrub_stress_test", typename: SunSpotScrubStressScenario.getTypeName() },
    { id: "sunspot_surface_tap_stress_test", typename: SunSpotSurfaceTapStressScenario.getTypeName() },
    { id: "sunspot_compass_rotation_test", typename: SunSpotCompassRotationScenario.getTypeName() },
    { id: "sunspot_autosweep_test", typename: SunSpotSweepToggleScenario.getTypeName() },
  ];
}
