/**
 * SolarMath.ts
 * Deterministic offline solar geometry, window-normal back-face culling,
 * 4-corner window ray projection, hourly exposure integration, and
 * concise plain-English verdict formatting for SunSpot.
 *
 * All distances and coordinates in this module use physical meters (m).
 * Lens Studio scene objects multiply by METERS_TO_CM (100) at the boundary.
 */

export type CompassFacing = 'N' | 'E' | 'S' | 'W';
export type SeasonMode = 'summer' | 'winter';
export type VerdictCategory = 'glare' | 'direct' | 'indirect' | 'low';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface WindowGeometry {
  /** Center of the window opening in world space (meters). */
  center: Vec3Like;
  /** Unit vector pointing right across the window when viewed from inside the room. */
  right: Vec3Like;
  /** Unit vector pointing up along the window plane. */
  up: Vec3Like;
  /** Unit vector pointing from the window into the room. */
  inwardNormal: Vec3Like;
  /** Window opening width in meters (default 1.2 m). */
  widthM: number;
  /** Window opening height in meters (default 1.4 m). */
  heightM: number;
  /** Compass direction the exterior glass faces. */
  facing: CompassFacing;
}

export interface SolarState {
  hour: number;
  season: SeasonMode;
  latitudeDeg: number;
  declinationDeg: number;
  hourAngleDeg: number;
  elevationDeg: number;
  azimuthDeg: number;
  /** Unit vector toward the sun in Earth ENU coordinates (x=East, y=Up, z=North). */
  sunDirENU: Vec3Like;
  /** Unit vector toward the sun in room/world space. */
  toSunWorld: Vec3Like;
  /** Unit vector pointing along incoming sunlight rays (from sky into room). */
  beamDirWorld: Vec3Like;
  /** Cosine of incidence against exterior window normal (<= 0 means sun behind wall). */
  facingDot: number;
  /** Smoothed direct beam intensity in [0, 1]. Strictly 0 when sun is behind window plane. */
  directIntensity: number;
  /** Ambient indirect window sky-light factor in [0, 1]. */
  ambientIntensity: number;
  /** Color temperature RGB for the current solar hour. */
  color: RGB;
}

export interface ProjectedPatch {
  valid: boolean;
  /** Projected corners ordered TL, TR, BR, BL in world meters. */
  corners: [Vec3Like, Vec3Like, Vec3Like, Vec3Like];
  /** Window corners ordered TL, TR, BR, BL in world meters. */
  windowCorners: [Vec3Like, Vec3Like, Vec3Like, Vec3Like];
  /** Target plane height in meters. */
  planeY: number;
  /** Incidence intensity driving alpha fade. */
  intensity: number;
}

export interface SurfaceExposure {
  point: Vec3Like;
  directHours: number;
  indirectHours: number;
  effectiveHours: number;
  hourlyDirect: number[]; // indices 0..12 map to hours 6..18
  afternoonGlareHours: number;
  peakStartHour: number;
  peakEndHour: number;
  category: VerdictCategory;
  badgeText: string;
  ringColor: RGB;
}

export const METERS_TO_CM = 100.0;
export const DEFAULT_LATITUDE_DEG = 40.0;
export const SUMMER_DECLINATION_DEG = 23.44;
export const WINTER_DECLINATION_DEG = -23.44;
export const MIN_HOUR = 6.0;
export const MAX_HOUR = 18.0;
export const DEFAULT_WINDOW_WIDTH_M = 1.2;
export const DEFAULT_WINDOW_HEIGHT_M = 1.4;
export const SURFACE_OFFSET_M = 0.004;
export const VERDICT_RING_DIAMETER_M = 0.22;
export const DESK_GLARE_MIN_Y_M = 0.55;
export const MAX_RAY_REACH_M = 12.0;

const DEG_TO_RAD = Math.PI / 180.0;
const RAD_TO_DEG = 180.0 / Math.PI;

export function v3(x: number, y: number, z: number): Vec3Like {
  return { x, y, z };
}

export function add3(a: Vec3Like, b: Vec3Like): Vec3Like {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub3(a: Vec3Like, b: Vec3Like): Vec3Like {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale3(a: Vec3Like, s: number): Vec3Like {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function dot3(a: Vec3Like, b: Vec3Like): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function length3(a: Vec3Like): number {
  return Math.sqrt(dot3(a, a));
}

export function normalize3(a: Vec3Like): Vec3Like {
  const len = length3(a);
  if (len < 1e-8) return { x: 0, y: 1, z: 0 };
  return { x: a.x / len, y: a.y / len, z: a.z / len };
}

export function clamp(val: number, minVal: number, maxVal: number): number {
  if (!isFinite(val)) return minVal;
  return Math.max(minVal, Math.min(maxVal, val));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function getDeclinationDeg(season: SeasonMode): number {
  return season === 'summer' ? SUMMER_DECLINATION_DEG : WINTER_DECLINATION_DEG;
}

/**
 * Exact hour angle formula: H = 15 deg * (hour - 12.0).
 */
export function getHourAngleDeg(hour: number): number {
  return 15.0 * (clamp(hour, MIN_HOUR, MAX_HOUR) - 12.0);
}

/**
 * Maps compass facing to Earth ENU outward unit vector (x=East, y=Up, z=North)
 * and the right-hand vector across the glass when looking out from inside the room.
 */
function getFacingBasisENU(facing: CompassFacing): { forward: Vec3Like; right: Vec3Like; up: Vec3Like } {
  const up = v3(0, 1, 0);
  switch (facing) {
    case 'N':
      return { forward: v3(0, 0, 1), right: v3(1, 0, 0), up };
    case 'E':
      return { forward: v3(1, 0, 0), right: v3(0, 0, -1), up };
    case 'S':
      return { forward: v3(0, 0, -1), right: v3(-1, 0, 0), up };
    case 'W':
      return { forward: v3(-1, 0, 0), right: v3(0, 0, 1), up };
  }
}

/**
 * Morning Cool Gold (#FFD89B) -> Noon Warm Crisp (#FFF4D6) -> Golden Hour Amber (#FF9E5E)
 */
export function getSunColorRGB(hour: number): RGB {
  const h = clamp(hour, MIN_HOUR, MAX_HOUR);
  const morning: RGB = { r: 1.0, g: 0.847, b: 0.608 }; // #FFD89B
  const noon: RGB = { r: 1.0, g: 0.957, b: 0.839 };    // #FFF4D6
  const golden: RGB = { r: 1.0, g: 0.620, b: 0.369 };  // #FF9E5E

  if (h <= 12.0) {
    const t = smoothstep(6.0, 12.0, h);
    return {
      r: morning.r + (noon.r - morning.r) * t,
      g: morning.g + (noon.g - morning.g) * t,
      b: morning.b + (noon.b - morning.b) * t,
    };
  }
  const t = smoothstep(12.0, 18.0, h);
  return {
    r: noon.r + (golden.r - noon.r) * t,
    g: noon.g + (golden.g - noon.g) * t,
    b: noon.b + (golden.b - noon.b) * t,
  };
}

/**
 * Deterministic astronomical solar state relative to the anchored window frame.
 */
export function computeSolarState(
  hour: number,
  season: SeasonMode,
  win: WindowGeometry,
  latitudeDeg: number = DEFAULT_LATITUDE_DEG
): SolarState {
  const h = clamp(hour, MIN_HOUR, MAX_HOUR);
  const declinationDeg = getDeclinationDeg(season);
  const hourAngleDeg = getHourAngleDeg(h);

  const phi = latitudeDeg * DEG_TO_RAD;
  const delta = declinationDeg * DEG_TO_RAD;
  const H = hourAngleDeg * DEG_TO_RAD;

  // Exact Earth ENU vector pointing TOWARD the sun (x=East, y=Up, z=North).
  const east = -Math.cos(delta) * Math.sin(H);
  const up = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(H);
  const north = Math.sin(delta) * Math.cos(phi) - Math.cos(delta) * Math.sin(phi) * Math.cos(H);
  const sunDirENU = normalize3(v3(east, up, north));

  const elevationDeg = Math.asin(clamp(sunDirENU.y, -1, 1)) * RAD_TO_DEG;
  let azimuthDeg = Math.atan2(sunDirENU.x, sunDirENU.z) * RAD_TO_DEG;
  if (azimuthDeg < 0) azimuthDeg += 360.0;

  // Transform sun vector into the anchored window's room frame.
  const basis = getFacingBasisENU(win.facing);
  const sunRight = dot3(sunDirENU, basis.right);
  const sunUp = dot3(sunDirENU, basis.up);
  const sunOut = dot3(sunDirENU, basis.forward);

  const outwardWorld = normalize3(scale3(win.inwardNormal, -1));
  const rightWorld = normalize3(win.right);
  const upWorld = normalize3(win.up);

  const toSunWorld = normalize3(
    add3(
      add3(scale3(rightWorld, sunRight), scale3(upWorld, sunUp)),
      scale3(outwardWorld, sunOut)
    )
  );
  const beamDirWorld = scale3(toSunWorld, -1);

  // Back-face culling: strictly zero direct beam when behind window plane or below horizon.
  const facingDot = dot3(toSunWorld, outwardWorld);
  let directIntensity = 0.0;
  if (sunDirENU.y > 0.0 && facingDot > 0.0) {
    directIntensity = smoothstep(0.0, 0.14, facingDot) * smoothstep(0.0, 0.09, sunDirENU.y);
  }

  // Indirect daylight exists mildly whenever sun is above horizon, stronger when sky faces window.
  const dayFactor = smoothstep(-0.02, 0.15, sunDirENU.y);
  const skyFacingFactor = 0.22 + 0.38 * smoothstep(-0.2, 0.6, facingDot);
  const ambientIntensity = dayFactor * skyFacingFactor;

  return {
    hour: h,
    season,
    latitudeDeg,
    declinationDeg,
    hourAngleDeg,
    elevationDeg,
    azimuthDeg,
    sunDirENU,
    toSunWorld,
    beamDirWorld,
    facingDot,
    directIntensity,
    ambientIntensity,
    color: getSunColorRGB(h),
  };
}

/**
 * Returns the 4 corners of the anchored window frame in world meters: [TL, TR, BR, BL].
 */
export function getWindowCorners(win: WindowGeometry): [Vec3Like, Vec3Like, Vec3Like, Vec3Like] {
  const r = normalize3(win.right);
  const u = normalize3(win.up);
  const hw = win.widthM * 0.5;
  const hh = win.heightM * 0.5;

  const tl = add3(add3(win.center, scale3(r, -hw)), scale3(u, hh));
  const tr = add3(add3(win.center, scale3(r, hw)), scale3(u, hh));
  const br = add3(add3(win.center, scale3(r, hw)), scale3(u, -hh));
  const bl = add3(add3(win.center, scale3(r, -hw)), scale3(u, -hh));
  return [tl, tr, br, bl];
}

/**
 * Projects all 4 window corners along the live sun beam vector onto y = planeY.
 * Produces the true skewed/trapezoidal floor or desk patch geometry.
 */
export function projectWindowToPlane(
  win: WindowGeometry,
  solar: SolarState,
  planeY: number,
  surfaceOffsetM: number = SURFACE_OFFSET_M
): ProjectedPatch {
  const wc = getWindowCorners(win);
  const fallback: [Vec3Like, Vec3Like, Vec3Like, Vec3Like] = [wc[0], wc[1], wc[2], wc[3]];

  if (solar.directIntensity <= 0.001 || solar.beamDirWorld.y >= -0.02) {
    return {
      valid: false,
      corners: fallback,
      windowCorners: wc,
      planeY,
      intensity: 0.0,
    };
  }

  const out: Vec3Like[] = [];
  for (let i = 0; i < 4; i++) {
    const p = wc[i];
    const dy = planeY - p.y;
    const rawT = dy / solar.beamDirWorld.y;
    const t = clamp(rawT, 0.0, MAX_RAY_REACH_M);
    const hit = add3(p, scale3(solar.beamDirWorld, t));
    out.push(v3(hit.x, planeY + surfaceOffsetM, hit.z));
  }

  return {
    valid: true,
    corners: [out[0], out[1], out[2], out[3]],
    windowCorners: wc,
    planeY,
    intensity: solar.directIntensity,
  };
}

/**
 * Tests whether a 3D surface point receives direct sunlight through the anchored window
 * at the given solar state, and computes local sky-bounce indirect strength in [0, 1].
 */
export function testPointSunlight(
  point: Vec3Like,
  win: WindowGeometry,
  solar: SolarState
): { directHit: boolean; indirectFactor: number } {
  const r = normalize3(win.right);
  const u = normalize3(win.up);
  const inward = normalize3(win.inwardNormal);

  const rel = sub3(point, win.center);
  const indoorDepth = dot3(rel, inward);
  const distSq = dot3(rel, rel);

  // Point must lie inside the room (on the inward side of the window plane).
  if (indoorDepth < -0.01) {
    return { directHit: false, indirectFactor: 0.0 };
  }

  let indirectFactor = 0.0;
  if (solar.ambientIntensity > 0.01) {
    const viewDir = normalize3(sub3(win.center, point));
    const winAngle = Math.max(0.15, dot3(viewDir, scale3(inward, -1)));
    const distAtten = 1.0 / (1.0 + distSq * 0.28);
    indirectFactor = clamp(solar.ambientIntensity * winAngle * distAtten * 2.2, 0, 1);
  }

  if (solar.directIntensity <= 0.001) {
    return { directHit: false, indirectFactor };
  }

  // Intersect ray from surface point TOWARD sun with the window plane.
  const denom = dot3(solar.toSunWorld, inward);
  // Ray must travel outward through the window (denom < 0).
  if (denom >= -1e-4) {
    return { directHit: false, indirectFactor };
  }

  const t = -dot3(rel, inward) / denom;
  if (t <= 0.0 || !isFinite(t)) {
    return { directHit: false, indirectFactor };
  }

  const planeHit = add3(point, scale3(solar.toSunWorld, t));
  const local = sub3(planeHit, win.center);
  const lu = dot3(local, r);
  const lv = dot3(local, u);

  const directHit = Math.abs(lu) <= win.widthM * 0.5 && Math.abs(lv) <= win.heightM * 0.5;
  return { directHit, indirectFactor };
}

function formatHourShort(hour24: number): string {
  const h = Math.round(hour24);
  if (h === 0 || h === 24) return '12 AM';
  if (h === 12) return '12 PM';
  if (h > 12) return `${h - 12}`;
  return `${h}`;
}

function formatHourRange(startH: number, endH: number): string {
  const s = Math.round(startH);
  const e = Math.round(endH);
  const suffix = e >= 12 ? 'PM' : 'AM';
  const s12 = s > 12 ? s - 12 : s === 0 ? 12 : s;
  const e12 = e > 12 ? e - 12 : e === 0 ? 12 : e;
  if (s < 12 && e >= 12) {
    return `${formatHourShort(s)}-${e12} ${suffix}`;
  }
  return `${s12}-${e12} ${suffix}`;
}

/**
 * Counts words ignoring bullet separators ("·") and slashes ("/").
 */
export function countVerdictWords(badgeText: string): number {
  const cleaned = badgeText
    .replace(/[·•/]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

/**
 * Integrates real hourly direct-hit tests from 6:00 AM to 6:00 PM (15-min steps)
 * for a 3D surface point against the anchored window geometry.
 */
export function integrateDailyExposure(
  point: Vec3Like,
  win: WindowGeometry,
  season: SeasonMode,
  latitudeDeg: number = DEFAULT_LATITUDE_DEG
): SurfaceExposure {
  const stepHours = 0.25;
  const hourlyDirect = new Array<number>(13).fill(0);
  let directHours = 0.0;
  let indirectHours = 0.0;
  let afternoonGlareHours = 0.0;

  for (let h = MIN_HOUR; h <= MAX_HOUR - 1e-6; h += stepHours) {
    const midHour = h + stepHours * 0.5;
    const solar = computeSolarState(midHour, season, win, latitudeDeg);
    const res = testPointSunlight(point, win, solar);
    const bucket = clamp(Math.floor(midHour) - 6, 0, 12);

    if (res.directHit) {
      directHours += stepHours;
      hourlyDirect[bucket] += stepHours;
      if (midHour >= 14.0 && midHour < 17.5) {
        afternoonGlareHours += stepHours;
      }
    } else if (res.indirectFactor >= 0.16) {
      indirectHours += stepHours * clamp(res.indirectFactor * 1.15, 0.35, 0.85);
    }
  }

  // Round to nearest 0.5h for crisp plain-English reporting.
  const roundedDirect = Math.round(directHours * 2) / 2;
  const roundedIndirect = Math.round(indirectHours * 2) / 2;
  const effectiveHours = Math.round((directHours + indirectHours) * 2) / 2;

  // Locate peak contiguous afternoon glare window (14:00..18:00) or overall peak hour.
  let bestStart = 14;
  let bestEnd = 16;
  let inRun = false;
  let runStart = 14;
  let bestLen = 0;

  for (let h = 14; h <= 18; h++) {
    const idx = h - 6;
    const hit = idx >= 0 && idx < hourlyDirect.length && hourlyDirect[idx] >= 0.25;
    if (hit && !inRun) {
      inRun = true;
      runStart = h;
    } else if (!hit && inRun) {
      inRun = false;
      const len = h - runStart;
      if (len > bestLen) {
        bestLen = len;
        bestStart = runStart;
        bestEnd = h;
      }
    }
  }
  if (inRun) {
    const len = 18 - runStart;
    if (len > bestLen) {
      bestStart = runStart;
      bestEnd = 18;
    }
  }

  let category: VerdictCategory = 'low';
  let badgeText = '';
  let ringColor: RGB = { r: 0.55, g: 0.67, b: 0.58 }; // muted sage

  // Direct afternoon desk hit (y >= 0.55 m, 14:00-17:00 hit)
  if (point.y >= DESK_GLARE_MIN_Y_M && afternoonGlareHours >= 0.5) {
    category = 'glare';
    const range = formatHourRange(bestStart, Math.max(bestStart + 1, bestEnd));
    badgeText = `Glare ${range} · Shift Desk`;
    ringColor = { r: 1.0, g: 0.62, b: 0.31 }; // amber pulse
  } else if (directHours >= 4.5) {
    category = 'direct';
    badgeText = `${roundedDirect.toFixed(1)}h Direct · Cactus / Herbs`;
    ringColor = { r: 1.0, g: 0.80, b: 0.36 }; // warm gold
  } else if (directHours + indirectHours >= 2.0) {
    category = 'indirect';
    const shown = clamp(effectiveHours, 2.0, 4.4);
    badgeText = `${shown.toFixed(1)}h Indirect · Good for Monstera`;
    ringColor = { r: 0.78, g: 0.84, b: 0.58 }; // sage-gold
  } else {
    category = 'low';
    const shown = Math.max(0.5, Math.min(1.5, effectiveHours > 0 ? effectiveHours : roundedIndirect));
    badgeText = `${shown.toFixed(1)}h Low Light · Snake Plant`;
    ringColor = { r: 0.56, g: 0.68, b: 0.59 }; // muted sage
  }

  return {
    point,
    directHours,
    indirectHours,
    effectiveHours,
    hourlyDirect,
    afternoonGlareHours,
    peakStartHour: bestStart,
    peakEndHour: bestEnd,
    category,
    badgeText,
    ringColor,
  };
}

/**
 * Formats a solar hour (6.0..18.0) as concise 12-hour clock label like "3:30 PM".
 */
export function formatClockTime(hour: number): string {
  const hClamped = clamp(hour, MIN_HOUR, MAX_HOUR);
  const wholeH = Math.floor(hClamped);
  const mins = Math.round((hClamped - wholeH) * 60);
  const adjH = mins === 60 ? wholeH + 1 : wholeH;
  const adjM = mins === 60 ? 0 : mins;
  const suffix = adjH >= 12 ? 'PM' : 'AM';
  const h12 = adjH > 12 ? adjH - 12 : adjH === 0 ? 12 : adjH;
  const mStr = adjM < 10 ? `0${adjM}` : `${adjM}`;
  return `${h12}:${mStr} ${suffix}`;
}

/**
 * Cycles compass facing clockwise: N -> E -> S -> W -> N.
 */
export function nextCompassFacing(facing: CompassFacing): CompassFacing {
  switch (facing) {
    case 'N':
      return 'E';
    case 'E':
      return 'S';
    case 'S':
      return 'W';
    case 'W':
      return 'N';
  }
}

/**
 * Builds the default window geometry positioned in front of the viewer in meters.
 * Bottom sill sits at 0.85 m, center at 1.55 m, 1.60 m ahead along -Z.
 */
export function createDefaultWindowGeometry(): WindowGeometry {
  return {
    center: v3(0.0, 1.55, -1.60),
    right: v3(1.0, 0.0, 0.0),
    up: v3(0.0, 1.0, 0.0),
    inwardNormal: v3(0.0, 0.0, 1.0),
    widthM: DEFAULT_WINDOW_WIDTH_M,
    heightM: DEFAULT_WINDOW_HEIGHT_M,
    facing: 'W',
  };
}
