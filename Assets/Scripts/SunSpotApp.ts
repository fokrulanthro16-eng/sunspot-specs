/**
 * SunSpotApp.ts
 * Lightweight root coordinator binding SunSpot controllers and exposing a clean
 * runtime handle for automated LEAF scene and stress verification.
 */

import { LightShaftRenderer } from "./LightShaftRenderer";
import { SpatialAudioController } from "./SpatialAudioController";
import { SurfaceVerdictController } from "./SurfaceVerdictController";
import { TimeScrubController } from "./TimeScrubController";
import { WindowAnchorController } from "./WindowAnchorController";

@component
export class SunSpotApp extends BaseScriptComponent {
  @input
  windowAnchor!: WindowAnchorController;

  @input
  lightRenderer!: LightShaftRenderer;

  @input
  timeScrub!: TimeScrubController;

  @input
  surfaceVerdict!: SurfaceVerdictController;

  @input
  audioController!: SpatialAudioController;

  private static activeInstance: SunSpotApp | null = null;

  public static getInstance(): SunSpotApp | null {
    return SunSpotApp.activeInstance;
  }

  onAwake(): void {
    SunSpotApp.activeInstance = this;

    this.createEvent("OnStartEvent").bind(() => {
      // Drop one initial warm afternoon desk sample after first start frame so the
      // viewer immediately sees a real 0.22 m Sun-Hours Ring in context.
      const evt = this.createEvent("DelayedCallbackEvent") as DelayedCallbackEvent;
      evt.bind(() => {
        if (this.surfaceVerdict.getActiveRingCount() === 0) {
          this.surfaceVerdict.dropVerdictAtRoomPoint({ x: -0.06, y: 0.75, z: -2.02 });
        }
      });
      evt.reset(0.25);
    });
  }
}
