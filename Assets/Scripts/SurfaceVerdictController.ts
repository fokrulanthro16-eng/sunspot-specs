/**
 * SurfaceVerdictController.ts
 * Hybrid Surface Resolver + flat 0.22 m Sun-Hours Verdict Rings (max 3 active rings,
 * smooth exponential spawn scale-in, smooth fade-out of oldest ring, glare pulse).
 *
 * Tap flow:
 * 1. Tries real physics / room mesh raycast first via Physics.createGlobalProbe().
 * 2. When Preview has no room mesh hit, resolves against calibrated room planes:
 *    desk (y=0.75 m inside desk footprint) then floor (y=0.0 m).
 * 3. Integrates real 6 AM - 6 PM direct-hit tests via SolarMath.integrateDailyExposure().
 */

import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import { InteractorEvent } from "InteractionKit.lspkg/Core/Interactor/InteractorEvent";
import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider";
import {
  METERS_TO_CM,
  SURFACE_OFFSET_M,
  SurfaceExposure,
  VERDICT_RING_DIAMETER_M,
  Vec3Like,
  integrateDailyExposure,
} from "./SolarMath";
import { SpatialAudioController } from "./SpatialAudioController";
import {
  DESK_HALF_WIDTH_M,
  DESK_MAX_Z_M,
  DESK_MIN_Z_M,
  DESK_Y_M,
  FLOOR_WORLD_CM,
  WindowAnchorController,
  roomMToWorldCm,
  worldCmToRoomM,
} from "./WindowAnchorController";

const MAX_ACTIVE_RINGS = 3;

interface ActiveRing {
  obj: SceneObject;
  ringMat: Material;
  labelText: Text;
  roomPoint: Vec3Like;
  exposure: SurfaceExposure;
  ageSec: number;
  fadingOut: boolean;
  fadeAlpha: number;
}

function buildFlatQuadMesh(sizeCm: number): RenderMesh {
  const hs = sizeCm * 0.5;
  const mb = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3, normalized: true },
    { name: "texture0", components: 2 },
  ]);
  mb.topology = MeshTopology.Triangles;
  mb.indexType = MeshIndexType.UInt16;
  mb.appendVerticesInterleaved([
    -hs, 0, -hs, 0, 1, 0, 0, 0,
    hs, 0, -hs, 0, 1, 0, 1, 0,
    hs, 0, hs, 0, 1, 0, 1, 1,
    -hs, 0, hs, 0, 1, 0, 0, 1,
  ]);
  mb.appendIndices([0, 2, 1, 0, 3, 2]);
  if (mb.isValid()) {
    mb.updateMesh();
  }
  return mb.getMesh();
}

@component
export class SurfaceVerdictController extends BaseScriptComponent {
  @input
  windowAnchor!: WindowAnchorController;

  @input
  audioController!: SpatialAudioController;

  @input
  ringMaterial!: Material;

  private activeRings: ActiveRing[] = [];
  private fadingRings: ActiveRing[] = [];
  private probe: Probe | null = null;
  private quadMesh!: RenderMesh;

  private deskTapInteractable: Interactable | null = null;
  private floorTapInteractable: Interactable | null = null;

  onAwake(): void {
    this.quadMesh = buildFlatQuadMesh(VERDICT_RING_DIAMETER_M * METERS_TO_CM); // 22 cm diameter
    try {
      this.probe = Physics.createGlobalProbe();
    } catch {
      this.probe = null;
    }

    this.createTapZones();

    this.createEvent("OnStartEvent").bind(() => {
      if (this.deskTapInteractable) {
        this.deskTapInteractable.onTriggerEnd.add((ev) => {
          if (ev.interactable !== ev.target) return;
          this.handleSurfaceTap(ev, DESK_Y_M);
        });
      }
      if (this.floorTapInteractable) {
        this.floorTapInteractable.onTriggerEnd.add((ev) => {
          if (ev.interactable !== ev.target) return;
          this.handleSurfaceTap(ev, 0.0);
        });
      }
      this.windowAnchor.onAnchorChanged(() => {
        this.refreshAllRings();
      });
    });

    this.createEvent("UpdateEvent").bind(() => {
      const dt = Math.min(getDeltaTime(), 0.05);
      this.animateRings(dt);
    });
  }

  private createTapZones(): void {
    // Desk tap zone sits flush with the calibrated desk surface (y=0.75 m)
    const deskObj = global.scene.createSceneObject("DeskSurfaceTapZone");
    deskObj.setParent(this.sceneObject);
    const deskW = DESK_HALF_WIDTH_M * 2.0 * METERS_TO_CM;
    const deskD = (DESK_MAX_Z_M - DESK_MIN_Z_M) * METERS_TO_CM;
    const deskZ = (DESK_MIN_Z_M + DESK_MAX_Z_M) * 0.5;
    deskObj.getTransform().setWorldPosition(roomMToWorldCm({ x: 0, y: DESK_Y_M, z: deskZ }));

    const deskCol = deskObj.createComponent("Physics.ColliderComponent") as ColliderComponent;
    const deskShape = Shape.createBoxShape();
    deskShape.size = new vec3(deskW, 6.0, deskD);
    deskCol.shape = deskShape;
    deskCol.fitVisual = false;

    this.deskTapInteractable = deskObj.createComponent(Interactable.getTypeName()) as Interactable;
    this.deskTapInteractable.targetingMode = 3;
    this.deskTapInteractable.includeCollidersInPhysics = false;

    // Floor tap zone covers the walkable sunlit area in front of the window
    const floorObj = global.scene.createSceneObject("FloorSurfaceTapZone");
    floorObj.setParent(this.sceneObject);
    floorObj.getTransform().setWorldPosition(roomMToWorldCm({ x: 0, y: 0.0, z: -0.45 }));

    const floorCol = floorObj.createComponent("Physics.ColliderComponent") as ColliderComponent;
    const floorShape = Shape.createBoxShape();
    floorShape.size = new vec3(320.0, 6.0, 280.0);
    floorCol.shape = floorShape;
    floorCol.fitVisual = false;

    this.floorTapInteractable = floorObj.createComponent(Interactable.getTypeName()) as Interactable;
    this.floorTapInteractable.targetingMode = 3;
    this.floorTapInteractable.includeCollidersInPhysics = false;
  }

  private resolveHybridSurfacePoint(ev: InteractorEvent, fallbackPlaneY: number): Vec3Like {
    const start = ev.interactor.startPoint;
    const dir = ev.interactor.direction;

    // 1. Try real physics / room mesh raycast first when available
    if (this.probe && start && dir) {
      const end = start.add(dir.normalize().uniformScale(600.0));
      const hit = this.probe.rayCastSync(start, end);
      if (hit && hit.position) {
        const hitName = hit.collider ? hit.collider.getSceneObject().name : "";
        if (hitName !== "DeskSurfaceTapZone" && hitName !== "FloorSurfaceTapZone") {
          return worldCmToRoomM(hit.position);
        }
      }
    }

    // 2. Direct interactor target hit position when available
    const worldHit = ev.interactor.targetHitPosition;
    if (worldHit && isFinite(worldHit.x) && isFinite(worldHit.y) && isFinite(worldHit.z)) {
      const roomHit = worldCmToRoomM(worldHit);
      const isDesk =
        Math.abs(roomHit.x) <= DESK_HALF_WIDTH_M &&
        roomHit.z >= DESK_MIN_Z_M &&
        roomHit.z <= DESK_MAX_Z_M &&
        Math.abs(roomHit.y - DESK_Y_M) < 0.25;
      return { x: roomHit.x, y: isDesk ? DESK_Y_M : fallbackPlaneY, z: roomHit.z };
    }

    // 3. Calibrated room plane intersection fallback (desk y=0.75 m, then floor y=0.0 m)
    if (start && dir && Math.abs(dir.y) > 1e-4) {
      const targetWorldY = FLOOR_WORLD_CM + fallbackPlaneY * METERS_TO_CM;
      const t = (targetWorldY - start.y) / dir.y;
      if (t > 0 && isFinite(t)) {
        const p = start.add(dir.uniformScale(Math.min(t, 500.0)));
        return { x: p.x / METERS_TO_CM, y: fallbackPlaneY, z: p.z / METERS_TO_CM };
      }
    }

    return { x: 0.0, y: fallbackPlaneY, z: -0.75 };
  }

  private handleSurfaceTap(ev: InteractorEvent, fallbackPlaneY: number): void {
    const pt = this.resolveHybridSurfacePoint(ev, fallbackPlaneY);
    this.dropVerdictAtRoomPoint(pt);
  }

  public dropVerdictAtRoomPoint(roomPoint: Vec3Like): SurfaceExposure {
    const win = this.windowAnchor.getWindowGeometry();
    const exposure = integrateDailyExposure(roomPoint, win, this.windowAnchor.getSeason());

    // Cap strictly at 3 active rings: smoothly fade out oldest ring when adding a 4th
    while (this.activeRings.length >= MAX_ACTIVE_RINGS) {
      const oldest = this.activeRings.shift()!;
      oldest.fadingOut = true;
      this.fadingRings.push(oldest);
    }

    const ringObj = global.scene.createSceneObject(`SunSpotRing_${Math.round(getTime() * 1000)}`);
    ringObj.setParent(this.sceneObject);
    ringObj.getTransform().setWorldPosition(
      roomMToWorldCm({ x: roomPoint.x, y: roomPoint.y + SURFACE_OFFSET_M + 0.010, z: roomPoint.z })
    );
    ringObj.getTransform().setLocalScale(new vec3(0.2, 1.0, 0.2));

    const ringMat = this.ringMaterial.clone();
    ringMat.mainPass.blendMode = BlendMode.Add;
    ringMat.mainPass.depthWrite = false;
    ringMat.mainPass.twoSided = true;
    const rc = exposure.ringColor;
    ringMat.mainPass.baseColor = new vec4(rc.r, rc.g, rc.b, 0.96);

    const rmv = ringObj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    rmv.mesh = this.quadMesh;
    rmv.mainMaterial = ringMat;

    const labelObj = global.scene.createSceneObject("VerdictBadge");
    labelObj.setParent(ringObj);
    labelObj.getTransform().setLocalPosition(new vec3(0, 12.5, 0));
    const labelText = labelObj.createComponent("Component.Text") as Text;
    labelText.text = exposure.badgeText;
    labelText.size = 134;
    labelText.horizontalAlignment = HorizontalAlignment.Center;
    labelText.verticalAlignment = VerticalAlignment.Center;
    labelText.horizontalOverflow = HorizontalOverflow.Overflow;
    labelText.verticalOverflow = VerticalOverflow.Overflow;
    labelText.textFill.color = new vec4(
      Math.min(1.0, rc.r * 0.22 + 0.78),
      Math.min(1.0, rc.g * 0.22 + 0.78),
      Math.min(1.0, rc.b * 0.22 + 0.78),
      1.0
    );
    // Additive-safe text treatment: zero dark background box, crisp glow + subtle edge shadow
    labelText.backgroundSettings.enabled = false;
    labelText.outlineSettings.enabled = true;
    labelText.outlineSettings.size = 0.05;
    labelText.outlineSettings.fill.color = new vec4(rc.r, rc.g, rc.b, 0.34);
    labelText.dropshadowSettings.enabled = true;
    labelText.dropshadowSettings.offset = new vec2(0.035, -0.035);
    labelText.dropshadowSettings.fill.color = new vec4(0.16, 0.10, 0.05, 0.44);

    this.activeRings.push({
      obj: ringObj,
      ringMat,
      labelText,
      roomPoint,
      exposure,
      ageSec: 0,
      fadingOut: false,
      fadeAlpha: 1.0,
    });

    this.audioController.playTapRingChime();
    return exposure;
  }

  public refreshAllRings(): void {
    const win = this.windowAnchor.getWindowGeometry();
    const season = this.windowAnchor.getSeason();
    for (const ring of this.activeRings) {
      ring.exposure = integrateDailyExposure(ring.roomPoint, win, season);
      const rc = ring.exposure.ringColor;
      ring.ringMat.mainPass.baseColor = new vec4(rc.r, rc.g, rc.b, 0.96);
      ring.labelText.text = ring.exposure.badgeText;
      ring.labelText.textFill.color = new vec4(
        Math.min(1.0, rc.r * 0.22 + 0.78),
        Math.min(1.0, rc.g * 0.22 + 0.78),
        Math.min(1.0, rc.b * 0.22 + 0.78),
        1.0
      );
      ring.labelText.outlineSettings.fill.color = new vec4(rc.r, rc.g, rc.b, 0.34);
    }
  }

  private animateRings(dt: number): void {
    const camPos = WorldCameraFinderProvider.getInstance().getWorldPosition();

    for (const ring of this.activeRings) {
      ring.ageSec += dt;
      const curScale = ring.obj.getTransform().getLocalScale().x;
      const nextScale = curScale + (1.0 - curScale) * (1.0 - Math.exp(-dt * 14.0));
      const pulse = ring.exposure.category === "glare" ? 1.0 + 0.045 * Math.sin(ring.ageSec * 4.5) : 1.0;
      ring.obj.getTransform().setLocalScale(new vec3(nextScale * pulse, 1.0, nextScale * pulse));

      const lblTr = ring.labelText.getSceneObject().getTransform();
      const lblPos = lblTr.getWorldPosition();
      const toCam = new vec3(camPos.x - lblPos.x, 0, camPos.z - lblPos.z);
      if (toCam.length > 0.01) {
        lblTr.setWorldRotation(quat.lookAt(toCam.normalize(), vec3.up()));
      }

      const rc = ring.exposure.ringColor;
      const alpha =
        ring.exposure.category === "glare" ? 0.78 + 0.2 * Math.sin(ring.ageSec * 4.5) : 0.96;
      ring.ringMat.mainPass.baseColor = new vec4(rc.r, rc.g, rc.b, alpha);
    }

    for (let i = this.fadingRings.length - 1; i >= 0; i--) {
      const ring = this.fadingRings[i];
      ring.fadeAlpha -= dt * 3.0;
      if (ring.fadeAlpha <= 0.02) {
        ring.obj.destroy();
        this.fadingRings.splice(i, 1);
      } else {
        const rc = ring.exposure.ringColor;
        ring.ringMat.mainPass.baseColor = new vec4(rc.r, rc.g, rc.b, ring.fadeAlpha);
        const col = ring.labelText.textFill.color;
        ring.labelText.textFill.color = new vec4(col.r, col.g, col.b, ring.fadeAlpha);
        const outCol = ring.labelText.outlineSettings.fill.color;
        ring.labelText.outlineSettings.fill.color = new vec4(
          outCol.r,
          outCol.g,
          outCol.b,
          ring.fadeAlpha * 0.34
        );
        const shCol = ring.labelText.dropshadowSettings.fill.color;
        ring.labelText.dropshadowSettings.fill.color = new vec4(
          shCol.r,
          shCol.g,
          shCol.b,
          ring.fadeAlpha * 0.44
        );
      }
    }
  }

  public getActiveRingCount(): number {
    return this.activeRings.length;
  }

  public getRingSummaries(): Array<{ badgeText: string; category: string; directHours: number; y: number }> {
    return this.activeRings.map((r) => ({
      badgeText: r.exposure.badgeText,
      category: r.exposure.category,
      directHours: r.exposure.directHours,
      y: r.roomPoint.y,
    }));
  }

  public clearAllRings(): void {
    for (const r of this.activeRings) {
      r.obj.destroy();
    }
    for (const r of this.fadingRings) {
      r.obj.destroy();
    }
    this.activeRings = [];
    this.fadingRings = [];
  }
}
