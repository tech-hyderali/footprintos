const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
export const threshold = (x, y) => (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64;

export const hash = (x, y) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
const noise = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x, y) => noise(x, y) * 0.53 + noise(x * 2.1, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3) * 0.14 + noise(x * 8.7, y * 8.7) * 0.06;

/** How much blue a pixel holds, 0 to 1: open sky above, sunlit clouds with soft shadows below. */
export function sky(x, y, h, t) {
  const cloud = fbm((x + t) / 46, y / 25) + (y / h) * 0.62 - 0.72;
  if (cloud < 0) return Math.min(0.62, 0.5 - cloud * 0.25) - 0.25 * Math.max(0, noise((x + t * 0.5) / 60 + 40, y / 7) - 0.62);
  const lit = fbm((x + t) / 46 - 0.1, y / 25 - 0.16) + ((y - 4) / h) * 0.62 - 0.72;
  return Math.max(0, Math.min(0.5, (lit - cloud) * 1.1 + cloud * 0.95 - 0.1));
}
