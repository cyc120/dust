import { bedroomSurfaces } from './home-bedroom.js?v=cleanup-20261116';
import { COMMON_SURFACES } from './home-common.js?v=cleanup-20261116';

// Drawing-space contact geometry. A mote's two-pixel radius sits above the
// visible edge; floor-plan metres must never be mixed with these coordinates.
export const DUST_RADIUS = 2;
export const DUST_BOUNDS = Object.freeze({ left: 22, right: 746, top: 22, bottom: 424 });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const surfacesFor = (room, act = 0) => room === 'bedroom' ? bedroomSurfaces(act) : COMMON_SURFACES[room] || [];
export function surfaceY(surface, x) {
  const t = clamp((x - surface.x1) / (surface.x2 - surface.x1 || 1), 0, 1);
  return surface.y1 + (surface.y2 - surface.y1) * t;
}
export function supportAt(room, act, point, tolerance = 2) {
  return surfacesFor(room, act).find(surface => point.x >= surface.x1 && point.x <= surface.x2 &&
    Math.abs(point.y + DUST_RADIUS - surfaceY(surface, point.x)) <= tolerance) || null;
}
export function settlePoint(room, act, point) {
  const candidates = surfacesFor(room, act).map(surface => {
    const x = clamp(point.x, surface.x1, surface.x2), y = surfaceY(surface, x) - DUST_RADIUS;
    return { x, y, support: surface.id, distance: Math.hypot(x - point.x, y - point.y) };
  });
  return candidates.sort((a, b) => a.distance - b.distance)[0] || { ...point, support: null, distance: Infinity };
}
export function resolveLanding(room, act, previous, next) {
  if (next.y <= previous.y) return { ...next, support: null };
  const hits = [];
  for (const surface of surfacesFor(room, act)) {
    const dy = (surface.y2 - surface.y1) / (surface.x2 - surface.x1 || 1);
    const before = previous.y + DUST_RADIUS - (surface.y1 + (previous.x - surface.x1) * dy);
    const after = next.y + DUST_RADIUS - (surface.y1 + (next.x - surface.x1) * dy);
    if (before > .001 || after < 0 || after <= before) continue;
    const t = clamp(-before / (after - before), 0, 1), x = previous.x + (next.x - previous.x) * t;
    if (x >= surface.x1 && x <= surface.x2) hits.push({ x, y: surfaceY(surface, x) - DUST_RADIUS, support: surface.id, t });
  }
  return hits.sort((a, b) => a.t - b.t)[0] || { ...next, support: null };
}
export function transferPoint(fromPort, toPort, point) {
  const height = Math.max(DUST_RADIUS, fromPort.floorY - point.y);
  // Both drawings use the same logical scale. Camera floors can differ;
  // preserving screen y instead would change the mote's physical height.
  const x = toPort.exitX ?? toPort.x + (toPort.x > 600 ? -30 : toPort.x < 160 ? 30 : 0);
  return { x: clamp(x, DUST_BOUNDS.left, DUST_BOUNDS.right),
    y: clamp(toPort.floorY - height, DUST_BOUNDS.top, DUST_BOUNDS.bottom), support: null };
}
