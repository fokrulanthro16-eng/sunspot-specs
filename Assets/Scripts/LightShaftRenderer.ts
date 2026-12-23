/**
 * LightShaftRenderer.ts
 * Dynamically projects all 4 anchored window corners along the live solar beam vector
 * onto the room floor (y=0.0 m) and desk (y=0.75 m) planes, renders feathered additive
 * volumetric light shafts (depth-write OFF) and trapezoidal light patches (+0.004 m offset),
 * and lerps color temperature across Morning Cool Gold -> Noon Warm Crisp -> Golden Hour Amber.
 */

import {
  ProjectedPatch,
  SURFACE_OFFSET_M,
  SolarState,
  Vec3Like,
  WindowGeometry,
  clamp,
  projectWindowToPlane,
} from "./SolarMath";
import { DESK_Y_M, roomMToWorldCm } from "./WindowAnchorController";

const SHAFT_VERT_COUNT = 20; // 4 outer shaft quads + 1 inner center diagonal ribbon
const PATCH_VERT_COUNT = 4;

function isFiniteVec3(v: Vec3Like): boolean {
  return isFinite(v.x) && isFinite(v.y) && isFinite(v.z);
}

@component
export class LightShaftRenderer extends BaseScriptComponent {
  @input
  shaftMaterial!: Material;

  @input
  patchMaterial!: Material;

  @input
  @allowUndefined
  sceneSunLight: LightSource | null = null;

  private shaftVisual!: RenderMeshVisual;
  private floorPatchVisual!: RenderMeshVisual;
  private deskPatchVisual!: RenderMeshVisual;

  private shaftBuilder!: MeshBuilder;
  private floorPatchBuilder!: MeshBuilder;
  private deskPatchBuilder!: MeshBuilder;

  private shaftMatInstance!: Material;
  private floorPatchMatInstance!: Material;
  private deskPatchMatInstance!: Material;

  private lastDirectIntensity = 0;

  onAwake(): void {
    this.shaftMatInstance = this.shaftMaterial.clone();
    this.shaftMatInstance.mainPass.blendMode = BlendMode.Add;
    this.shaftMatInstance.mainPass.depthWrite = false;
    this.shaftMatInstance.mainPass.twoSided = true;

    this.floorPatchMatInstance = this.patchMaterial.clone();
    this.floorPatchMatInstance.mainPass.blendMode = BlendMode.Add;
    this.floorPatchMatInstance.mainPass.depthWrite = false;
    this.floorPatchMatInstance.mainPass.twoSided = true;

    this.deskPatchMatInstance = this.patchMaterial.clone();
    this.deskPatchMatInstance.mainPass.blendMode = BlendMode.Add;
    this.deskPatchMatInstance.mainPass.depthWrite = false;
    this.deskPatchMatInstance.mainPass.twoSided = true;

    this.shaftBuilder = this.createDynamicQuadMesh(SHAFT_VERT_COUNT, [
      [0, 1, 2, 0, 2, 3],       // top edge shaft
      [4, 5, 6, 4, 6, 7],       // right edge shaft
      [8, 9, 10, 8, 10, 11],    // bottom edge shaft
      [12, 13, 14, 12, 14, 15], // left edge shaft
      [16, 17, 18, 16, 18, 19], // soft center volumetric veil
    ]);

    this.floorPatchBuilder = this.createDynamicQuadMesh(PATCH_VERT_COUNT, [[0, 1, 2, 0, 2, 3]]);
    this.deskPatchBuilder = this.createDynamicQuadMesh(PATCH_VERT_COUNT, [[0, 1, 2, 0, 2, 3]]);

    const shaftObj = global.scene.createSceneObject("SunSpotLightShafts");
    shaftObj.setParent(this.sceneObject);
    this.shaftVisual = shaftObj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    this.shaftVisual.mesh = this.shaftBuilder.getMesh();
    this.shaftVisual.mainMaterial = this.shaftMatInstance;

    const floorPatchObj = global.scene.createSceneObject("SunSpotFloorPatch");
    floorPatchObj.setParent(this.sceneObject);
    this.floorPatchVisual = floorPatchObj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    this.floorPatchVisual.mesh = this.floorPatchBuilder.getMesh();
    this.floorPatchVisual.mainMaterial = this.floorPatchMatInstance;

    const deskPatchObj = global.scene.createSceneObject("SunSpotDeskPatch");
    deskPatchObj.setParent(this.sceneObject);
    this.deskPatchVisual = deskPatchObj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    this.deskPatchVisual.mesh = this.deskPatchBuilder.getMesh();
    this.deskPatchVisual.mainMaterial = this.deskPatchMatInstance;
  }

  private createDynamicQuadMesh(vertCount: number, quadIndices: number[][]): MeshBuilder {
    const mb = new MeshBuilder([
      { name: "position", components: 3 },
      { name: "normal", components: 3, normalized: true },
      { name: "texture0", components: 2 },
    ]);
    mb.topology = MeshTopology.Triangles;
    mb.indexType = MeshIndexType.UInt16;

    const verts: number[] = [];
    for (let i = 0; i < vertCount; i++) {
      verts.push(0, 0, 0, 0, 1, 0, 0, 0);
    }
    const indices: number[] = [];
    for (const q of quadIndices) {
      for (const idx of q) {
        indices.push(idx);
      }
    }
    mb.appendVerticesInterleaved(verts);
    mb.appendIndices(indices);
    if (mb.isValid()) {
      mb.updateMesh();
    }
    return mb;
  }

  private setQuadVertices(
    mb: MeshBuilder,
    startIndex: number,
    a: Vec3Like,
    b: Vec3Like,
    c: Vec3Like,
    d: Vec3Like
  ): void {
    const wa = roomMToWorldCm(a);
    const wb = roomMToWorldCm(b);
    const wc = roomMToWorldCm(c);
    const wd = roomMToWorldCm(d);

    mb.setVertexInterleaved(startIndex, [wa.x, wa.y, wa.z, 0, 1, 0, 0, 0]);
    mb.setVertexInterleaved(startIndex + 1, [wb.x, wb.y, wb.z, 0, 1, 0, 1, 0]);
    mb.setVertexInterleaved(startIndex + 2, [wc.x, wc.y, wc.z, 0, 1, 0, 1, 1]);
    mb.setVertexInterleaved(startIndex + 3, [wd.x, wd.y, wd.z, 0, 1, 0, 0, 1]);
  }

  private midpoint(a: Vec3Like, b: Vec3Like): Vec3Like {
    return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: (a.z + b.z) * 0.5 };
  }

  private validatePatch(patch: ProjectedPatch): boolean {
    if (!patch.valid) return false;
    for (let i = 0; i < 4; i++) {
      if (!isFiniteVec3(patch.corners[i]) || !isFiniteVec3(patch.windowCorners[i])) {
        return false;
      }
    }
    return true;
  }

  public updateSolarVisuals(win: WindowGeometry, solar: SolarState): void {
    const floorPatch = projectWindowToPlane(win, solar, 0.0, SURFACE_OFFSET_M);
    const deskPatch = projectWindowToPlane(win, solar, DESK_Y_M, SURFACE_OFFSET_M);

    const visible = this.validatePatch(floorPatch) && solar.directIntensity > 0.002;
    this.lastDirectIntensity = visible ? clamp(solar.directIntensity, 0, 1) : 0;

    this.shaftVisual.enabled = visible;
    this.floorPatchVisual.enabled = visible;
    this.deskPatchVisual.enabled = visible && this.validatePatch(deskPatch);

    if (visible) {
      const wc = floorPatch.windowCorners; // [TL, TR, BR, BL]
      const fc = floorPatch.corners;       // [TL, TR, BR, BL] on floor y=0.004 m

      // 4 perimeter light shaft sheets + 1 inner volumetric veil
      this.setQuadVertices(this.shaftBuilder, 0, wc[0], wc[1], fc[1], fc[0]);
      this.setQuadVertices(this.shaftBuilder, 4, wc[1], wc[2], fc[2], fc[1]);
      this.setQuadVertices(this.shaftBuilder, 8, wc[2], wc[3], fc[3], fc[2]);
      this.setQuadVertices(this.shaftBuilder, 12, wc[3], wc[0], fc[0], fc[3]);
      this.setQuadVertices(
        this.shaftBuilder,
        16,
        this.midpoint(wc[0], wc[3]),
        this.midpoint(wc[1], wc[2]),
        this.midpoint(fc[1], fc[2]),
        this.midpoint(fc[0], fc[3])
      );
      this.shaftBuilder.updateMesh();

      // Projected trapezoidal floor light patch (+0.004 m anti-z-fighting offset)
      this.setQuadVertices(this.floorPatchBuilder, 0, fc[0], fc[1], fc[2], fc[3]);
      this.floorPatchBuilder.updateMesh();

      // Projected desk light patch (+0.004 m above y=0.75 m desk plane)
      if (this.validatePatch(deskPatch)) {
        const dc = deskPatch.corners;
        this.setQuadVertices(this.deskPatchBuilder, 0, dc[0], dc[1], dc[2], dc[3]);
        this.deskPatchBuilder.updateMesh();
      }

      const c = solar.color;
      const shaftAlpha = clamp(solar.directIntensity * 1.0, 0, 1.0);
      const patchAlpha = clamp(solar.directIntensity * 1.0, 0, 1.0);
      const deskAlpha = clamp(solar.directIntensity * 1.0, 0, 1.0);

      this.shaftMatInstance.mainPass.baseColor = new vec4(
        Math.min(1.0, c.r * 1.05),
        Math.min(1.0, c.g * 0.98),
        Math.min(1.0, c.b * 0.90),
        shaftAlpha
      );
      this.floorPatchMatInstance.mainPass.baseColor = new vec4(c.r, c.g, c.b, patchAlpha);
      this.deskPatchMatInstance.mainPass.baseColor = new vec4(c.r, c.g, c.b, deskAlpha);
    }

    // Drive scene directional light smoothly to match real sun angle and color temperature
    if (this.sceneSunLight) {
      const lightObj = this.sceneSunLight.getSceneObject();
      const beam = new vec3(solar.beamDirWorld.x, solar.beamDirWorld.y, solar.beamDirWorld.z);
      if (beam.length > 1e-4) {
        lightObj.getTransform().setWorldRotation(quat.lookAt(beam.normalize().uniformScale(-1), vec3.up()));
      }
      this.sceneSunLight.color = new vec3(solar.color.r, solar.color.g, solar.color.b);
      this.sceneSunLight.intensity = 0.28 + solar.ambientIntensity * 0.45 + solar.directIntensity * 1.1;
    }
  }

  public getLastDirectIntensity(): number {
    return this.lastDirectIntensity;
  }

  public isPatchVisible(): boolean {
    return this.floorPatchVisual ? this.floorPatchVisual.enabled : false;
  }
}
