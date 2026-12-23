/**
 * SpatialAudioController.ts
 * Plays real imported procedural WAV clips through Lens Studio AudioComponents:
 * - chime_golden_hour.wav when scrubbing enters late-afternoon golden hour
 * - tap_surface_ring.wav when dropping a 0.22 m Sun-Hours verdict ring
 */

@component
export class SpatialAudioController extends BaseScriptComponent {
  @input
  goldenHourClip!: AudioTrackAsset;

  @input
  tapRingClip!: AudioTrackAsset;

  private goldenAudio: AudioComponent | null = null;
  private tapAudio: AudioComponent | null = null;
  private goldenChimeCount = 0;
  private tapChimeCount = 0;
  private lastGoldenChimeSec = -10.0;

  onAwake(): void {
    const goldenObj = global.scene.createSceneObject("GoldenHourAudioSource");
    goldenObj.setParent(this.sceneObject);
    this.goldenAudio = goldenObj.createComponent("Component.AudioComponent") as AudioComponent;
    this.goldenAudio.audioTrack = this.goldenHourClip;
    this.goldenAudio.playbackMode = Audio.PlaybackMode.LowLatency;
    this.goldenAudio.volume = 0.55;

    const tapObj = global.scene.createSceneObject("SurfaceTapAudioSource");
    tapObj.setParent(this.sceneObject);
    this.tapAudio = tapObj.createComponent("Component.AudioComponent") as AudioComponent;
    this.tapAudio.audioTrack = this.tapRingClip;
    this.tapAudio.playbackMode = Audio.PlaybackMode.LowLatency;
    this.tapAudio.volume = 0.65;
  }

  public playGoldenHourChime(): void {
    const now = getTime();
    if (now - this.lastGoldenChimeSec < 2.2) {
      return;
    }
    this.lastGoldenChimeSec = now;
    if (this.goldenAudio && this.goldenAudio.audioTrack) {
      this.goldenAudio.play(1);
      this.goldenChimeCount++;
    }
  }

  public playTapRingChime(): void {
    if (this.tapAudio && this.tapAudio.audioTrack) {
      this.tapAudio.play(1);
      this.tapChimeCount++;
    }
  }

  public getCounts(): { goldenChimeCount: number; tapChimeCount: number } {
    return {
      goldenChimeCount: this.goldenChimeCount,
      tapChimeCount: this.tapChimeCount,
    };
  }
}
