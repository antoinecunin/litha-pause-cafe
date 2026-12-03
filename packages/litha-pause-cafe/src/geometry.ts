/**
 * Géométrie du liquide : le verre peut pivoter, la surface du liquide reste horizontale.
 * Les volumes sont des aires (unités SVG²) de l'intérieur du verre sous une ligne horizontale.
 */
export type Point = readonly [number, number];

/** Fait pivoter un point de `deg` degrés (sens SVG/CSS : positif = horaire) autour de `o`. */
export function rotate([x, y]: Point, deg: number, [ox, oy]: Point): Point {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [ox + (x - ox) * c - (y - oy) * s, oy + (x - ox) * s + (y - oy) * c];
}

/** Aire de la partie du polygone située sous la ligne y = level (y SVG vers le bas). */
export function areaBelow(poly: readonly Point[], level: number): number {
  const clipped: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i] as Point;
    const b = poly[(i + 1) % poly.length] as Point;
    const aIn = a[1] >= level;
    const bIn = b[1] >= level;
    if (aIn) clipped.push(a);
    if (aIn !== bIn) {
      const t = (level - a[1]) / (b[1] - a[1]);
      clipped.push([a[0] + t * (b[0] - a[0]), level]);
    }
  }
  let area = 0;
  for (let i = 0; i < clipped.length; i++) {
    const a = clipped[i] as Point;
    const b = clipped[(i + 1) % clipped.length] as Point;
    area += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(area) / 2;
}

/** Hauteur y de la surface pour qu'un volume donné occupe le bas du polygone. */
export function levelFor(poly: readonly Point[], volume: number): number {
  const ys = poly.map((p) => p[1]);
  let lo = Math.min(...ys); // aire maximale
  let hi = Math.max(...ys); // aire nulle
  if (volume <= 0) return hi;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (areaBelow(poly, mid) > volume) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
