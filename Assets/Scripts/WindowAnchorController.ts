/**
 * WindowAnchorController.ts
 * Owns the pre-placed 1:1 glowing 1.2 m x 1.4 m window frame (SIK pinch-movable),
 * flush bottom-sill N/S/E/W compass ring, top curved Solar Arc with live sun marker
 * and Summer/Winter solstice toggle, and the subtle calibrated desk surface visual.
 */

import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import { InteractableManipulation } from "InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation";
import {
  CompassFacing,
  DEFAULT_WINDOW_HEIGHT_M,
  DEFAULT_WINDOW_WIDTH_M,
  MAX_HOUR,
  METERS_TO_CM,
  MIN_HOUR,
  RGB,
  SeasonMode,
  Vec3Like,
  WindowGeometry,
  clamp,
  formatClockTime,
  nextCompassFacing,
} from "./SolarMath";

/**
 * Room floor Y coordinate in Lens Studio world cm.
 * Camera starts at eye level (0, 0, 0), so room floor y=0.0 m maps to -140 cm,
 * desk y=0.75 m maps to -65 cm, and window center y=1.55 m maps to +15 cm.
 */
export const FLOOR_WORLD_CM = -145.0;
export const DESK_Y_M = 0.75;
export const DESK_HALF_WIDTH_M = 0.78;
export const DESK_MIN_Z_M = -3.05;
export const DESK_MAX_Z_M = -1.75;

export function roomMToWorldCm(p: Vec3Like): vec3 {
  return new vec3(
    p.x * METERS_TO_CM,
    FLOOR_WORLD_CM + p.y * METERS_TO_CM,
    p.z * METERS_TO_CM
  );
}

export function worldCmToRoomM(w: vec3): Vec3Like {
  return {
    x: w.x / METERS_TO_CM,
    y: (w.y - FLOOR_WORLD_CM) / METERS_TO_CM,
    z: w.z / METERS_TO_CM,
  };
}

function buildBoxMesh(width: number, height: number, depth: number): RenderMesh {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hd = depth * 0.5;
  const mb = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3, normalized: true },
    { name: "texture0", components: 2 },
  ]);
  mb.topology = MeshTopology.Triangles;
  mb.indexType = MeshIndexType.UInt16;

  const faces: Array<{ n: [number, number, number]; v: Array<[number, number, number, number, number]> }> = [
    // +Z front
    { n: [0, 0, 1], v: [[-hw, -hh, hd, 0, 0], [hw, -hh, hd, 1, 0], [hw, hh, hd, 1, 1], [-hw, hh, hd, 0, 1]] },
    // -Z back
    { n: [0, 0, -1], v: [[hw, -hh, -hd, 0, 0], [-hw, -hh, -hd, 1, 0], [-hw, hh, -hd, 1, 1], [hw, hh, -hd, 0, 1]] },
    // +X right
    { n: [1, 0, 0], v: [[hw, -hh, hd, 0, 0], [hw, -hh, -hd, 1, 0], [hw, hh, -hd, 1, 1], [hw, hh, hd, 0, 1]] },
    // -X left
    { n: [-1, 0, 0], v: [[-hw, -hh, -hd, 0, 0], [-hw, -hh, hd, 1, 0], [-hw, hh, hd, 1, 1], [-hw, hh, -hd, 0, 1]] },
    // +Y top
    { n: [0, 1, 0], v: [[-hw, hh, hd, 0, 0], [hw, hh, hd, 1, 0], [hw, hh, -hd, 1, 1], [-hw, hh, -hd, 0, 1]] },
    // -Y bottom
    { n: [0, -1, 0], v: [[-hw, -hh, -hd, 0, 0], [hw, -hh, -hd, 1, 0], [hw, -hh, hd, 1, 1], [-hw, -hh, hd, 0, 1]] },
  ];

  const verts: number[] = [];
  const indices: number[] = [];
  let base = 0;
  for (const f of faces) {
    for (const p of f.v) {
      verts.push(p[0], p[1], p[2], f.n[0], f.n[1], f.n[2], p[3], p[4]);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    base += 4;
  }
  mb.appendVerticesInterleaved(verts);
  mb.appendIndices(indices);
  if (mb.isValid()) {
    mb.updateMesh();
  }
  return mb.getMesh();
}

function buildArcMesh(radiusCm: number, tubeHalfWidthCm: number, segments: number): RenderMesh {
  const mb = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3, normalized: true },
    { name: "texture0", components: 2 },
  ]);
  mb.topology = MeshTopology.Triangles;
  mb.indexType = MeshIndexType.UInt16;

  const verts: number[] = [];
  const indices: number[] = [];
  const startAngle = Math.PI * 0.14;
  const endAngle = Math.PI * 0.86;
  const halfDepth = 0.65;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const ang = endAngle + (startAngle - endAngle) * t;
    const cx = Math.cos(ang);
    const cy = Math.sin(ang);
    const rIn = radiusCm - tubeHalfWidthCm;
    const rOut = radiusCm + tubeHalfWidthCm;
    verts.push(cx * rIn, cy * rIn, halfDepth, 0, 0, 1, t, 0);
    verts.push(cx * rOut, cy * rOut, halfDepth, 0, 0, 1, t, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }
  mb.appendVerticesInterleaved(verts);
  mb.appendIndices(indices);
  if (mb.isValid()) {
    mb.updateMesh();
  }
  return mb.getMesh();
}

function buildDiscRingMesh(outerRadiusCm: number, innerRadiusCm: number, segments: number): RenderMesh {
  const mb = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3, normalized: true },
    { name: "texture0", components: 2 },
  ]);
  mb.topology = MeshTopology.Triangles;
  mb.indexType = MeshIndexType.UInt16;

  const verts: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const ang = t * Math.PI * 2.0;
    const cx = Math.cos(ang);
    const cz = Math.sin(ang);
    verts.push(cx * innerRadiusCm, 0, cz * innerRadiusCm, 0, 1, 0, t, 0);
    verts.push(cx * outerRadiusCm, 0, cz * outerRadiusCm, 0, 1, 0, t, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    indices.push(a, a + 3, a + 2, a, a + 1, a + 3);
  }
  mb.appendVerticesInterleaved(verts);
  mb.appendIndices(indices);
  if (mb.isValid()) {
    mb.updateMesh();
  }
  return mb.getMesh();
}

@component
export class WindowAnchorController extends BaseScriptComponent {
  @input
  frameMaterial!: Material;

  @input
  deskMaterial!: Material;

  private facing: CompassFacing = "W";
  private season: SeasonMode = "summer";

  private windowRoot!: SceneObject;
  private sunOrbObj!: SceneObject;
  private arcScrubObj!: SceneObject;
  private compassObj!: SceneObject;
  private seasonObj!: SceneObject;
  private sweepObj!: SceneObject;

  private arcScrubInteractable: Interactable | null = null;
  private compassInteractable: Interactable | null = null;
  private seasonInteractable: Interactable | null = null;
  private sweepInteractable: Interactable | null = null;

  private timeLabel: Text | null = null;
  private seasonLabel: Text | null = null;
  private sweepLabel: Text | null = null;
  private compassLabels: Partial<Record<CompassFacing, Text>> = {};
  private sunOrbMat: Material | null = null;
  private frameGlowMat: Material | null = null;
  private arcGlowMat: Material | null = null;
  private sillCompassMat: Material | null = null;
  private seasonRailMat: Material | null = null;
  private sweepRailMat: Material | null = null;

  private displayHour = 15.5;
  private lastGeometrySignature = "";
  private listeners: Array<() => void> = [];
  private sweepToggleListeners: Array<() => void> = [];

  private readonly arcRadiusCm = 46.0;
  private readonly arcCenterLocalY = 12.0;

  onAwake(): void {
    this.frameGlowMat = this.frameMaterial.clone();
    this.frameGlowMat.mainPass.baseColor = new vec4(1.0, 0.92, 0.74, 0.92);

    this.arcGlowMat = this.frameMaterial.clone();
    this.arcGlowMat.mainPass.baseColor = new vec4(1.0, 0.85, 0.56, 0.82);

    this.sunOrbMat = this.frameMaterial.clone();
    this.sunOrbMat.mainPass.baseColor = new vec4(1.0, 0.80, 0.44, 1.0);

    this.sillCompassMat = this.frameMaterial.clone();
    this.sillCompassMat.mainPass.baseColor = new vec4(0.95, 0.89, 0.74, 0.72);

    this.seasonRailMat = this.frameMaterial.clone();
    this.seasonRailMat.mainPass.baseColor = new vec4(1.0, 0.86, 0.48, 0.85);

    this.sweepRailMat = this.frameMaterial.clone();
    this.sweepRailMat.mainPass.baseColor = new vec4(1.0, 0.94, 0.78, 0.65);

    this.buildWindowAnchor();
    this.buildCalibratedRoomDesk();
    this.refreshCompassVisuals();
    this.refreshSeasonVisuals();
    this.updateAutoSweepVisual(false);
    this.updateSunMarker(this.displayHour, { r: 1.0, g: 0.78, b: 0.46 });

    this.createEvent("OnStartEvent").bind(() => {
      this.wireInteractables();
    });
  }

  private createVisualBox(
    parent: SceneObject,
    name: string,
    pos: vec3,
    w: number,
    h: number,
    d: number,
    mat: Material
  ): SceneObject {
    const obj = global.scene.createSceneObject(name);
    obj.setParent(parent);
    obj.getTransform().setLocalPosition(pos);
    const rmv = obj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    rmv.mesh = buildBoxMesh(w, h, d);
    rmv.mainMaterial = mat;
    return obj;
  }

  private applyAdditiveSafeTextStyle(txt: Text): void {
    // Additive optical displays treat black/dark backgrounds as transparent,
    // so keep zero dark box backing and rely on luminous letters plus a faint shadow edge.
    txt.backgroundSettings.enabled = false;
    txt.outlineSettings.enabled = true;
    txt.outlineSettings.size = 0.05;
    txt.outlineSettings.fill.color = new vec4(1.0, 0.93, 0.76, 0.30);
    txt.dropshadowSettings.enabled = true;
    txt.dropshadowSettings.offset = new vec2(0.035, -0.035);
    txt.dropshadowSettings.fill.color = new vec4(0.16, 0.10, 0.05, 0.42);
  }

  private createWorldLabel(
    parent: SceneObject,
    name: string,
    pos: vec3,
    content: string,
    size: number,
    color: vec4
  ): Text {
    const obj = global.scene.createSceneObject(name);
    obj.setParent(parent);
    obj.getTransform().setLocalPosition(pos);
    const txt = obj.createComponent("Component.Text") as Text;
    txt.text = content;
    txt.size = size;
    txt.horizontalAlignment = HorizontalAlignment.Center;
    txt.verticalAlignment = VerticalAlignment.Center;
    txt.horizontalOverflow = HorizontalOverflow.Overflow;
    txt.verticalOverflow = VerticalOverflow.Overflow;
    txt.textFill.color = color;
    this.applyAdditiveSafeTextStyle(txt);
    return txt;
  }

  private buildWindowAnchor(): void {
    const wCm = DEFAULT_WINDOW_WIDTH_M * METERS_TO_CM; // 120 cm
    const hCm = DEFAULT_WINDOW_HEIGHT_M * METERS_TO_CM; // 140 cm
    const barThick = 2.4;
    const barDepth = 2.2;
    const mullionThick = 0.9;

    this.windowRoot = global.scene.createSceneObject("SunSpotWindowFrame");
    this.windowRoot.setParent(this.sceneObject);
    this.windowRoot.getTransform().setWorldPosition(roomMToWorldCm({ x: 0, y: 1.00, z: -3.50 }));

    // Outer frame collider + Interactable + Manipulation (mode 3 = Direct/Indirect, no Poke)
    const grabCollider = this.windowRoot.createComponent("Physics.ColliderComponent") as ColliderComponent;
    const grabShape = Shape.createBoxShape();
    grabShape.size = new vec3(wCm, barThick * 3.5, 8.0);
    grabCollider.shape = grabShape;
    grabCollider.fitVisual = false;

    const frameInteractable = this.windowRoot.createComponent(Interactable.getTypeName()) as Interactable;
    frameInteractable.targetingMode = 3;
    frameInteractable.includeCollidersInPhysics = false;

    const manip = this.windowRoot.createComponent(
      InteractableManipulation.getTypeName()
    ) as InteractableManipulation;
    manip.setCanScale(false);
    manip.setCanRotate(true);
    manip.setCanTranslate(true);

    // Thin glowing perimeter frame bars (exact 120 cm x 140 cm inner opening)
    const mat = this.frameGlowMat!;
    this.createVisualBox(this.windowRoot, "FrameTopBar", new vec3(0, hCm * 0.5 + barThick * 0.5, 0), wCm + barThick * 2, barThick, barDepth, mat);
    this.createVisualBox(this.windowRoot, "FrameBottomSill", new vec3(0, -hCm * 0.5 - barThick * 0.5, 1.2), wCm + barThick * 2.4, barThick * 1.35, barDepth * 2.4, mat);
    this.createVisualBox(this.windowRoot, "FrameLeftBar", new vec3(-wCm * 0.5 - barThick * 0.5, 0, 0), barThick, hCm, barDepth, mat);
    this.createVisualBox(this.windowRoot, "FrameRightBar", new vec3(wCm * 0.5 + barThick * 0.5, 0, 0), barThick, hCm, barDepth, mat);

    // Fine 2x2 architectural mullions matching patch feathering
    const mullionMat = this.frameMaterial.clone();
    mullionMat.mainPass.baseColor = new vec4(1.0, 0.94, 0.80, 0.42);
    this.createVisualBox(this.windowRoot, "MullionV", new vec3(0, 0, 0), mullionThick, hCm, 0.6, mullionMat);
    this.createVisualBox(this.windowRoot, "MullionH", new vec3(0, 0, 0), wCm, mullionThick, 0.6, mullionMat);

    // Flush bottom-sill N/S/E/W compass ring (sibling Interactable, 0.34 m diameter)
    this.compassObj = global.scene.createSceneObject("SillCompassControl");
    this.compassObj.setParent(this.windowRoot);
    this.compassObj.getTransform().setLocalPosition(new vec3(0, -hCm * 0.5 - 12.0, 26.0));

    const compassCol = this.compassObj.createComponent("Physics.ColliderComponent") as ColliderComponent;
    const compassShape = Shape.createBoxShape();
    compassShape.size = new vec3(38, 12, 34);
    compassCol.shape = compassShape;
    compassCol.fitVisual = false;

    const ringObj = global.scene.createSceneObject("CompassRingMesh");
    ringObj.setParent(this.compassObj);
    const ringRmv = ringObj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    ringRmv.mesh = buildDiscRingMesh(17.0, 14.5, 36);
    ringRmv.mainMaterial = this.sillCompassMat!;

    const cardinalDefs: Array<{ f: CompassFacing; p: vec3 }> = [
      { f: "N", p: new vec3(0, 6.0, -14.5) },
      { f: "E", p: new vec3(17.5, 6.0, 0) },
      { f: "S", p: new vec3(0, 6.0, 14.5) },
      { f: "W", p: new vec3(-17.5, 6.0, 0) },
    ];
    for (const def of cardinalDefs) {
      this.compassLabels[def.f] = this.createWorldLabel(
        this.compassObj,
        `Compass_${def.f}`,
        def.p,
        def.f,
        158,
        new vec4(1.0, 0.97, 0.90, 0.92)
      );
    }

    this.compassInteractable = this.compassObj.createComponent(Interactable.getTypeName()) as Interactable;
    this.compassInteractable.targetingMode = 3;
    this.compassInteractable.includeCollidersInPhysics = false;

    // Thin curved Solar Arc hugging top window frame + scrub handle
    this.arcScrubObj = global.scene.createSceneObject("TopSolarArcScrub");
    this.arcScrubObj.setParent(this.windowRoot);
    this.arcScrubObj.getTransform().setLocalPosition(new vec3(0, this.arcCenterLocalY, 4.0));

    const arcMeshObj = global.scene.createSceneObject("SolarArcMesh");
    arcMeshObj.setParent(this.arcScrubObj);
    const arcRmv = arcMeshObj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    arcRmv.mesh = buildArcMesh(this.arcRadiusCm, 0.85, 32);
    arcRmv.mainMaterial = this.arcGlowMat!;

    const scrubHitObj = global.scene.createSceneObject("ArcScrubHitbox");
    scrubHitObj.setParent(this.arcScrubObj);
    scrubHitObj.getTransform().setLocalPosition(new vec3(0, 48, 0));
    const scrubCol = scrubHitObj.createComponent("Physics.ColliderComponent") as ColliderComponent;
    const scrubShape = Shape.createBoxShape();
    scrubShape.size = new vec3(124, 30, 18);
    scrubCol.shape = scrubShape;
    scrubCol.fitVisual = false;

    this.arcScrubInteractable = this.arcScrubObj.createComponent(Interactable.getTypeName()) as Interactable;
    this.arcScrubInteractable.targetingMode = 3;
    this.arcScrubInteractable.enableInstantDrag = true;
    this.arcScrubInteractable.includeCollidersInPhysics = false;

    // Live sun orb riding along top Solar Arc
    this.sunOrbObj = this.createVisualBox(
      this.arcScrubObj,
      "SunArcOrb",
      new vec3(0, this.arcRadiusCm, 1.5),
      6.4,
      6.4,
      6.4,
      this.sunOrbMat!
    );

    // Compact single clock label hugging the top arc (no dark backing box)
    this.timeLabel = this.createWorldLabel(
      this.arcScrubObj,
      "SolarArcTimeLabel",
      new vec3(0, this.arcRadiusCm - 11.0, 2.0),
      formatClockTime(this.displayHour),
      162,
      new vec4(1.0, 0.98, 0.92, 1.0)
    );

    // Minimal Summer / Winter hairline toggle on top-left corner (additive-safe, no dark box)
    this.seasonObj = global.scene.createSceneObject("SolsticeSeasonToggle");
    this.seasonObj.setParent(this.windowRoot);
    this.seasonObj.getTransform().setLocalPosition(new vec3(-wCm * 0.5 + 22.0, hCm * 0.5 - 12.0, 4.0));

    const seasonCol = this.seasonObj.createComponent("Physics.ColliderComponent") as ColliderComponent;
    const seasonShape = Shape.createBoxShape();
    seasonShape.size = new vec3(34, 14, 10);
    seasonCol.shape = seasonShape;
    seasonCol.fitVisual = false;

    this.createVisualBox(this.seasonObj, "SeasonRailTop", new vec3(0, 6.2, -0.6), 30.0, 0.55, 1.0, this.seasonRailMat!);
    this.createVisualBox(this.seasonObj, "SeasonRailBottom", new vec3(0, -6.2, -0.6), 30.0, 0.55, 1.0, this.seasonRailMat!);
    this.seasonLabel = this.createWorldLabel(
      this.seasonObj,
      "SeasonPillLabel",
      new vec3(0, 0, 0.8),
      "Summer",
      148,
      new vec4(1.0, 0.92, 0.62, 1.0)
    );

    this.seasonInteractable = this.seasonObj.createComponent(Interactable.getTypeName()) as Interactable;
    this.seasonInteractable.targetingMode = 3;
    this.seasonInteractable.includeCollidersInPhysics = false;

    // Minimal [Play] / [Pause] hands-free auto-sweep toggle on top-right beside the Solar Arc
    this.sweepObj = global.scene.createSceneObject("AutoSweepToggle");
    this.sweepObj.setParent(this.windowRoot);
    this.sweepObj.getTransform().setLocalPosition(new vec3(wCm * 0.5 - 22.0, hCm * 0.5 - 12.0, 4.0));

    const sweepCol = this.sweepObj.createComponent("Physics.ColliderComponent") as ColliderComponent;
    const sweepShape = Shape.createBoxShape();
    sweepShape.size = new vec3(32, 14, 10);
    sweepCol.shape = sweepShape;
    sweepCol.fitVisual = false;

    this.createVisualBox(this.sweepObj, "SweepRailTop", new vec3(0, 6.2, -0.6), 28.0, 0.55, 1.0, this.sweepRailMat!);
    this.createVisualBox(this.sweepObj, "SweepRailBottom", new vec3(0, -6.2, -0.6), 28.0, 0.55, 1.0, this.sweepRailMat!);
    this.sweepLabel = this.createWorldLabel(
      this.sweepObj,
      "AutoSweepLabel",
      new vec3(0, 0, 0.8),
      "[Play]",
      148,
      new vec4(1.0, 0.96, 0.86, 1.0)
    );

    this.sweepInteractable = this.sweepObj.createComponent(Interactable.getTypeName()) as Interactable;
    this.sweepInteractable.targetingMode = 3;
    this.sweepInteractable.includeCollidersInPhysics = false;
  }

  private buildCalibratedRoomDesk(): void {
    const deskWidthCm = DESK_HALF_WIDTH_M * 2.0 * METERS_TO_CM; // 136 cm
    const deskDepthCm = (DESK_MAX_Z_M - DESK_MIN_Z_M) * METERS_TO_CM; // 80 cm
    const deskCenterZ = (DESK_MIN_Z_M + DESK_MAX_Z_M) * 0.5;
    const deskCenterWorld = roomMToWorldCm({ x: 0, y: DESK_Y_M, z: deskCenterZ });

    const deskGroup = global.scene.createSceneObject("CalibratedRoomDesk");
    deskGroup.setParent(this.sceneObject);
    deskGroup.getTransform().setWorldPosition(deskCenterWorld);

    // Subtle light warm frosted desk plane (no dark opaque box on additive display)
    this.createVisualBox(
      deskGroup,
      "DeskTopSurface",
      new vec3(0, -1.0, 0),
      deskWidthCm,
      2.0,
      deskDepthCm,
      this.deskMaterial
    );

    // Thin edge outline so the desk plane reads immediately in Preview
    const rimMat = this.frameMaterial.clone();
    rimMat.mainPass.baseColor = new vec4(1.0, 0.95, 0.86, 0.28);
    this.createVisualBox(deskGroup, "DeskFrontEdge", new vec3(0, -0.3, deskDepthCm * 0.5), deskWidthCm, 0.7, 0.8, rimMat);
    this.createVisualBox(deskGroup, "DeskBackEdge", new vec3(0, -0.3, -deskDepthCm * 0.5), deskWidthCm, 0.7, 0.8, rimMat);
    this.createVisualBox(deskGroup, "DeskLeftEdge", new vec3(-deskWidthCm * 0.5, -0.3, 0), 0.8, 0.7, deskDepthCm, rimMat);
    this.createVisualBox(deskGroup, "DeskRightEdge", new vec3(deskWidthCm * 0.5, -0.3, 0), 0.8, 0.7, deskDepthCm, rimMat);
  }

  private wireInteractables(): void {
    if (this.compassInteractable) {
      this.compassInteractable.onTriggerEnd.add((ev) => {
        if (ev.interactable !== ev.target) return;
        this.cycleFacing();
      });
    }
    if (this.seasonInteractable) {
      this.seasonInteractable.onTriggerEnd.add((ev) => {
        if (ev.interactable !== ev.target) return;
        this.toggleSeason();
      });
    }
    if (this.sweepInteractable) {
      this.sweepInteractable.onTriggerEnd.add((ev) => {
        if (ev.interactable !== ev.target) return;
        for (const cb of this.sweepToggleListeners) {
          cb();
        }
      });
    }
  }

  public onAutoSweepToggleRequested(cb: () => void): void {
    this.sweepToggleListeners.push(cb);
  }

  public getSweepInteractable(): Interactable | null {
    return this.sweepInteractable;
  }

  public updateAutoSweepVisual(playing: boolean): void {
    if (this.sweepLabel) {
      this.sweepLabel.text = playing ? "[Pause]" : "[Play]";
      this.sweepLabel.textFill.color = playing
        ? new vec4(1.0, 0.84, 0.36, 1.0)
        : new vec4(1.0, 0.97, 0.88, 1.0);
    }
    if (this.sweepRailMat) {
      this.sweepRailMat.mainPass.baseColor = playing
        ? new vec4(1.0, 0.80, 0.34, 0.96)
        : new vec4(1.0, 0.94, 0.78, 0.58);
    }
  }

  public getArcScrubInteractable(): Interactable | null {
    return this.arcScrubInteractable;
  }

  public getCompassInteractable(): Interactable | null {
    return this.compassInteractable;
  }

  public getSeasonInteractable(): Interactable | null {
    return this.seasonInteractable;
  }

  public onAnchorChanged(cb: () => void): void {
    this.listeners.push(cb);
  }

  private notifyChanged(): void {
    for (const cb of this.listeners) {
      cb();
    }
  }

  public getFacing(): CompassFacing {
    return this.facing;
  }

  public setFacing(next: CompassFacing): void {
    if (this.facing === next) return;
    this.facing = next;
    this.refreshCompassVisuals();
    this.notifyChanged();
  }

  public cycleFacing(): CompassFacing {
    const next = nextCompassFacing(this.facing);
    this.setFacing(next);
    return next;
  }

  public getSeason(): SeasonMode {
    return this.season;
  }

  public setSeason(next: SeasonMode): void {
    if (this.season === next) return;
    this.season = next;
    this.refreshSeasonVisuals();
    this.notifyChanged();
  }

  public toggleSeason(): SeasonMode {
    const next: SeasonMode = this.season === "summer" ? "winter" : "summer";
    this.setSeason(next);
    return next;
  }

  private refreshCompassVisuals(): void {
    const facings: CompassFacing[] = ["N", "E", "S", "W"];
    for (const f of facings) {
      const lbl = this.compassLabels[f];
      if (!lbl) continue;
      if (f === this.facing) {
        lbl.text = `[${f}]`;
        lbl.textFill.color = new vec4(1.0, 0.86, 0.36, 1.0);
        lbl.size = 210;
        lbl.outlineSettings.fill.color = new vec4(1.0, 0.80, 0.32, 0.42);
      } else {
        lbl.text = f;
        lbl.textFill.color = new vec4(1.0, 0.98, 0.92, 0.90);
        lbl.size = 158;
        lbl.outlineSettings.fill.color = new vec4(1.0, 0.94, 0.80, 0.25);
      }
    }
  }

  private refreshSeasonVisuals(): void {
    if (this.seasonLabel) {
      this.seasonLabel.text = this.season === "summer" ? "Summer" : "Winter";
      this.seasonLabel.textFill.color =
        this.season === "summer"
          ? new vec4(1.0, 0.92, 0.62, 1.0)
          : new vec4(0.84, 0.94, 1.0, 1.0);
      this.seasonLabel.outlineSettings.fill.color =
        this.season === "summer"
          ? new vec4(1.0, 0.82, 0.40, 0.38)
          : new vec4(0.70, 0.88, 1.0, 0.38);
    }
    if (this.seasonRailMat) {
      this.seasonRailMat.mainPass.baseColor =
        this.season === "summer"
          ? new vec4(1.0, 0.86, 0.48, 0.88)
          : new vec4(0.72, 0.89, 1.0, 0.88);
    }
  }

  public updateSunMarker(hour: number, color: RGB): void {
    this.displayHour = clamp(hour, MIN_HOUR, MAX_HOUR);
    const t = (this.displayHour - MIN_HOUR) / (MAX_HOUR - MIN_HOUR);
    const startAngle = Math.PI * 0.14;
    const endAngle = Math.PI * 0.86;
    const ang = endAngle + (startAngle - endAngle) * t;
    const x = Math.cos(ang) * this.arcRadiusCm;
    const y = Math.sin(ang) * this.arcRadiusCm;
    if (this.sunOrbObj) {
      this.sunOrbObj.getTransform().setLocalPosition(new vec3(x, y, 1.5));
    }
    if (this.sunOrbMat) {
      this.sunOrbMat.mainPass.baseColor = new vec4(color.r, color.g, color.b, 1.0);
    }
    if (this.frameGlowMat) {
      this.frameGlowMat.mainPass.baseColor = new vec4(
        0.55 + color.r * 0.45,
        0.55 + color.g * 0.42,
        0.50 + color.b * 0.35,
        0.92
      );
    }
    if (this.timeLabel) {
      this.timeLabel.text = formatClockTime(this.displayHour);
      this.timeLabel.getTransform().setLocalPosition(new vec3(x, y - 11.0, 2.0));
    }
  }

  public getWindowGeometry(): WindowGeometry {
    const tr = this.windowRoot.getTransform();
    const wp = tr.getWorldPosition();
    const right = tr.right.normalize();
    const up = tr.up.normalize();
    const inward = tr.forward.normalize(); // +Z points from window into room toward viewer

    return {
      center: worldCmToRoomM(wp),
      right: { x: right.x, y: right.y, z: right.z },
      up: { x: up.x, y: up.y, z: up.z },
      inwardNormal: { x: inward.x, y: inward.y, z: inward.z },
      widthM: DEFAULT_WINDOW_WIDTH_M,
      heightM: DEFAULT_WINDOW_HEIGHT_M,
      facing: this.facing,
    };
  }

  /**
   * Returns true if the user dragged/moved the window frame since the previous check.
   */
  public pollGeometryMoved(): boolean {
    const g = this.getWindowGeometry();
    const sig = `${g.center.x.toFixed(3)},${g.center.y.toFixed(3)},${g.center.z.toFixed(3)}|${g.inwardNormal.x.toFixed(3)},${g.inwardNormal.z.toFixed(3)}|${g.facing}|${this.season}`;
    if (sig !== this.lastGeometrySignature) {
      this.lastGeometrySignature = sig;
      return true;
    }
    return false;
  }

  public getWindowRoot(): SceneObject {
    return this.windowRoot;
  }
}
