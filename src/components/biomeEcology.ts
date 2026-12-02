import type { LandscapeTheme } from "./sceneryPresets";

/**
 * Relative ecology densities, not fixed object counts. Each biome uses the
 * same efficient instanced geometry but activates a different share of it.
 */
export const biomeEcology: Record<LandscapeTheme, {
  trees: number;
  shrubs: number;
  stones: number;
  pebbles: number;
  flowers: number;
  ferns: number;
  grass: number;
}> = {
  jungle:  { trees: 1.00, shrubs: 1.00, stones: .72, pebbles: .68, flowers: .52, ferns: 1.00, grass: .92 },
  forest:  { trees: .88, shrubs: .86, stones: .78, pebbles: .72, flowers: .46, ferns: .88, grass: .84 },
  garden:  { trees: .52, shrubs: .62, stones: .38, pebbles: .42, flowers: .88, ferns: .48, grass: .72 },
  desert:  { trees: .14, shrubs: .22, stones: .92, pebbles: .90, flowers: .08, ferns: 0, grass: .04 },
  twilight:{ trees: .68, shrubs: .72, stones: .55, pebbles: .58, flowers: .42, ferns: .62, grass: .62 },
  autumn:  { trees: .82, shrubs: .74, stones: .66, pebbles: .62, flowers: .26, ferns: .54, grass: .66 },
  alpine:  { trees: .48, shrubs: .42, stones: 1.00, pebbles: .86, flowers: .52, ferns: .30, grass: .58 },
  coast:   { trees: .26, shrubs: .58, stones: .70, pebbles: .88, flowers: .34, ferns: 0, grass: .48 },
};

export function ecologyVisible(theme: LandscapeTheme, kind: keyof typeof biomeEcology[LandscapeTheme], index: number): boolean {
  const threshold = biomeEcology[theme][kind];
  if (threshold <= 0) return false;
  if (threshold >= 1) return true;
  // Stable distribution: never flickers between renders or reloads.
  const value = Math.sin((index + 1) * 127.1 + 41.7) * 43758.5453;
  return value - Math.floor(value) < threshold;
}
