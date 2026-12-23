/**
 * TimeScrubController.ts
 * Drives live solar time (6:00 AM - 6:00 PM) with smooth exponential damping.
 * Supports:
 * - InteractionKit drag on the top Solar Arc handle
 * - Free-space horizontal mid-air pinch-drag via HandInputData (onStart)
 * - Direct API calls for LEAF stress testing
 */

import { IK } from "InteractionKit.lspkg/IK";
import { MAX_HOUR, MIN_HOUR, clamp, computeSolarState } from "./SolarMath";
import { LightShaftRenderer } from "./LightShaftRenderer";
import { SpatialAudioController } from "./SpatialAudioController";
import { WindowAnchorController } from "./WindowAnchorController";

@component
export class TimeScrubController extends BaseScriptComponent {
  @input
  windowAnchor!: WindowAnchorController;

  @input
  lightRenderer!: LightShaftRenderer;

  @input
  audioController!: SpatialAudioController;

  /** Default start at 3:30 PM so warm sunlit beams land across the desk on frame 1. */
  @input
  initialHour: number = 15.5;

  private targetHour = 15.5;
  private displayHour = 15.5;
  private wasInGoldenHour = false;
  private autoSweepPlaying = false;
  private readonly autoSweepHoursPerSec = 1.0; // 6:00 AM -> 6:00 PM in 12 seconds

  private handDragging = false;
  private lastHandX = 0;
  private lastArcDragX = 0;
  private arcDragActive = false;

  private changeListeners: Array<(hour: number) => void> = [];

  onAwake(): void {
    this.targetHour = clamp(this.initialHour, MIN_HOUR, MAX_HOUR);
    this.displayHour = this.targetHour;
    this.wasInGoldenHour = this.displayHour >= 16.25;

    this.createEvent("OnStartEvent").bind(() => {
      this.wireArcScrub();
      this.wireAirPinchScrub();
      this.windowAnchor.onAnchorChanged(() => {
        this.applySolarFrame();
      });
      this.windowAnchor.onAutoSweepToggleRequested(() => {
        this.toggleAutoSweep();
      });
      this.windowAnchor.updateAutoSweepVisual(this.autoSweepPlaying);
      this.applySolarFrame();
    });

    this.createEvent("UpdateEvent").bind(() => {
      const dt = Math.min(getDeltaTime(), 0.05);

      if (this.autoSweepPlaying) {
        let next = this.targetHour + dt * this.autoSweepHoursPerSec;
        if (next >= MAX_HOUR) {
          next = MIN_HOUR + (next - MAX_HOUR);
          this.wasInGoldenHour = false; // Allow golden-hour chime once per loop
        }
        this.setTargetHour(next, true, false);
      }

      const damp = 1.0 - Math.exp(-dt * 12.0);
      const prev = this.displayHour;
      this.displayHour += (this.targetHour - this.displayHour) * damp;
      if (Math.abs(this.targetHour - this.displayHour) < 0.001) {
        this.displayHour = this.targetHour;
      }

      const movedAnchor = this.windowAnchor.pollGeometryMoved();
      const hourChanged = Math.abs(this.displayHour - prev) > 0.0005;
      if (movedAnchor || hourChanged) {
        this.applySolarFrame();
      }
    });
  }

  private wireArcScrub(): void {
    const arcInteractable = this.windowAnchor.getArcScrubInteractable();
    if (!arcInteractable) return;

    arcInteractable.onDragStart.add((ev) => {
      if (ev.interactable !== ev.target) return;
      this.setAutoSweep(false);
      this.arcDragActive = true;
      this.lastArcDragX = ev.dragVector.x;
    });

    arcInteractable.onDragUpdate.add((ev) => {
      if (!this.arcDragActive || ev.interactable !== ev.target) return;
      const dxCm = ev.dragVector.x - this.lastArcDragX;
      this.lastArcDragX = ev.dragVector.x;
      this.setTargetHour(this.targetHour + dxCm * 0.14, true, true);
    });

    arcInteractable.onDragEnd.add(() => {
      this.arcDragActive = false;
    });

    arcInteractable.onTriggerCanceled.add(() => {
      this.arcDragActive = false;
    });
  }

  private wireAirPinchScrub(): void {
    const handData = IK.HandInputData;
    const rightHand = handData.getHand("right");
    rightHand.onPinchDown.add(() => {
      // Only free-space scrub when not hovering a window control
      const interMgr = IK.InteractionManager;
      const hovered =
        this.windowAnchor.getArcScrubInteractable()?.hoveringInteractor ||
        this.windowAnchor.getCompassInteractable()?.hoveringInteractor ||
        this.windowAnchor.getSeasonInteractable()?.hoveringInteractor ||
        this.windowAnchor.getSweepInteractable()?.hoveringInteractor;
      if (!hovered && interMgr) {
        this.handDragging = true;
        this.lastHandX = rightHand.wrist.position.x;
      }
    });

    rightHand.onPinchUp.add(() => {
      this.handDragging = false;
    });

    rightHand.onHandLost.add(() => {
      this.handDragging = false;
    });

    this.createEvent("UpdateEvent").bind(() => {
      if (!this.handDragging || !rightHand.isTracked()) return;
      const curX = rightHand.wrist.position.x;
      const dxCm = curX - this.lastHandX;
      this.lastHandX = curX;
      if (Math.abs(dxCm) > 0.15) {
        this.setTargetHour(this.targetHour + dxCm * 0.20, true, true);
      }
    });
  }

  public onHourChanged(cb: (hour: number) => void): void {
    this.changeListeners.push(cb);
  }

  public setAutoSweep(playing: boolean): void {
    if (this.autoSweepPlaying === playing) return;
    this.autoSweepPlaying = playing;
    this.windowAnchor.updateAutoSweepVisual(playing);
  }

  public toggleAutoSweep(): boolean {
    this.setAutoSweep(!this.autoSweepPlaying);
    return this.autoSweepPlaying;
  }

  public isAutoSweepPlaying(): boolean {
    return this.autoSweepPlaying;
  }

  public setTargetHour(
    nextHour: number,
    playAudio: boolean = false,
    manualInput: boolean = false
  ): void {
    if (manualInput && this.autoSweepPlaying) {
      this.setAutoSweep(false);
    }
    this.targetHour = clamp(nextHour, MIN_HOUR, MAX_HOUR);
    const inGolden = this.targetHour >= 16.25;
    if (playAudio && inGolden && !this.wasInGoldenHour) {
      this.audioController.playGoldenHourChime();
    }
    this.wasInGoldenHour = inGolden;
  }

  public setHourImmediate(
    nextHour: number,
    playAudio: boolean = false,
    manualInput: boolean = false
  ): void {
    this.setTargetHour(nextHour, playAudio, manualInput);
    this.displayHour = this.targetHour;
    this.applySolarFrame();
  }

  public scrubByNormalized(t: number): void {
    const clampedT = clamp(t, 0, 1);
    this.setHourImmediate(MIN_HOUR + clampedT * (MAX_HOUR - MIN_HOUR), true, true);
  }

  public getTargetHour(): number {
    return this.targetHour;
  }

  public getDisplayHour(): number {
    return this.displayHour;
  }

  public applySolarFrame(): void {
    const win = this.windowAnchor.getWindowGeometry();
    const solar = computeSolarState(this.displayHour, this.windowAnchor.getSeason(), win);
    this.windowAnchor.updateSunMarker(this.displayHour, solar.color);
    this.lightRenderer.updateSolarVisuals(win, solar);
    for (const cb of this.changeListeners) {
      cb(this.displayHour);
    }
  }
}
