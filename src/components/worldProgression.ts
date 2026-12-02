/**
 * Persistent-world domain model.
 *
 * This is deliberately separate from the architectural editor's local design
 * draft. World progression must never overwrite temple geometry or purchased
 * Legacy Coins. Storage and UI adapters can be added without coupling this
 * model to Three.js or the editor.
 */

export const WORLD_SCHEMA_VERSION = 1 as const;

export const WORLD_BIOMES = [
  "jungle",
  "forest",
  "garden",
  "desert",
  "twilight",
  "autumn",
  "alpine",
  "coast",
] as const;

export type WorldBiome = (typeof WORLD_BIOMES)[number];
export type RegionStatus = "unlocked" | "locked";
export type PlotStatus =
  | "undiscovered"
  | "available"
  | "claimed"
  | "clearing"
  | "cleared"
  | "building"
  | "built";

export type WorldPlot = {
  id: string;
  regionId: string;
  status: PlotStatus;
  /** Clearing work is persisted so a visit can resume where it stopped. */
  clearingProgress: number;
  /** Idempotency marker: a completed plot can only grant its reward once. */
  clearingRewardGranted: boolean;
};

export type WorldRegion = {
  id: string;
  biome: WorldBiome;
  status: RegionStatus;
  plots: WorldPlot[];
};

export type PersistentWorld = {
  schemaVersion: typeof WORLD_SCHEMA_VERSION;
  id: string;
  createdAt: string;
  /** The first biome chosen by the player; later regions can differ. */
  startingBiome: WorldBiome;
  /** Earned gameplay rewards; intentionally not Legacy Coins or cash value. */
  earnedRewards: number;
  regions: WorldRegion[];
};

export type WorldProgressionResult =
  | { ok: true; world: PersistentWorld }
  | { ok: false; reason: "world-not-found" | "region-locked" | "plot-not-found" | "invalid-transition" | "invalid-progress" };

const validBiome = (value: unknown): value is WorldBiome =>
  typeof value === "string" && (WORLD_BIOMES as readonly string[]).includes(value);

const validPlotStatus = (value: unknown): value is PlotStatus =>
  ["undiscovered", "available", "claimed", "clearing", "cleared", "building", "built"].includes(String(value));

/** Create a single persistent world with one open starting region. */
export function createPersistentWorld(
  startingBiome: WorldBiome,
  now = new Date(),
  worldId = "world-home",
  startingRegionId = "region-start",
): PersistentWorld {
  return {
    schemaVersion: WORLD_SCHEMA_VERSION,
    id: worldId,
    createdAt: now.toISOString(),
    startingBiome,
    earnedRewards: 0,
    regions: [{
      id: startingRegionId,
      biome: startingBiome,
      status: "unlocked",
      plots: [],
    }],
  };
}

/** Validate saved data before using it; malformed saves must not be overwritten. */
export function isPersistentWorld(value: unknown): value is PersistentWorld {
  if (!value || typeof value !== "object") return false;
  const world = value as Partial<PersistentWorld>;
  if (world.schemaVersion !== WORLD_SCHEMA_VERSION) return false;
  if (typeof world.id !== "string" || !world.id) return false;
  if (typeof world.createdAt !== "string" || !Number.isFinite(Date.parse(world.createdAt))) return false;
  if (!validBiome(world.startingBiome)) return false;
  if (!Number.isSafeInteger(world.earnedRewards) || (world.earnedRewards ?? -1) < 0) return false;
  if (!Array.isArray(world.regions)) return false;

  const regionIds = new Set<string>();
  const plotIds = new Set<string>();
  for (const region of world.regions) {
    if (!region || typeof region.id !== "string" || !region.id || regionIds.has(region.id)) return false;
    regionIds.add(region.id);
    if (!validBiome(region.biome) || !["unlocked", "locked"].includes(region.status)) return false;
    if (!Array.isArray(region.plots)) return false;
    for (const plot of region.plots) {
      if (!plot || typeof plot.id !== "string" || !plot.id || plotIds.has(plot.id)) return false;
      plotIds.add(plot.id);
      if (plot.regionId !== region.id || !validPlotStatus(plot.status)) return false;
      if (!Number.isFinite(plot.clearingProgress) || plot.clearingProgress < 0 || plot.clearingProgress > 1) return false;
      if (typeof plot.clearingRewardGranted !== "boolean") return false;
    }
  }
  return world.regions.some(region => region.id && region.status === "unlocked");
}

/** Add a newly discovered plot to an unlocked region. IDs are stable and unique. */
export function discoverPlot(
  world: PersistentWorld,
  regionId: string,
  plotId: string,
): WorldProgressionResult {
  const region = world.regions.find(item => item.id === regionId);
  if (!region) return { ok: false, reason: "world-not-found" };
  if (region.status !== "unlocked") return { ok: false, reason: "region-locked" };
  if (!plotId || world.regions.some(item => item.plots.some(plot => plot.id === plotId))) {
    return { ok: false, reason: "plot-not-found" };
  }
  return {
    ok: true,
    world: {
      ...world,
      regions: world.regions.map(item => item.id !== regionId ? item : {
        ...item,
        plots: [...item.plots, {
          id: plotId,
          regionId,
          status: "available",
          clearingProgress: 0,
          clearingRewardGranted: false,
        }],
      }),
    },
  };
}

/** Claim a discovered plot. A claimed plot can then enter the clearing phase. */
export function claimPlot(world: PersistentWorld, plotId: string): WorldProgressionResult {
  const region = world.regions.find(item => item.plots.some(plot => plot.id === plotId));
  if (!region) return { ok: false, reason: "plot-not-found" };
  if (region.status !== "unlocked") return { ok: false, reason: "region-locked" };
  const plot = region.plots.find(item => item.id === plotId)!;
  if (plot.status !== "available") return { ok: false, reason: "invalid-transition" };
  return updatePlot(world, plotId, item => ({ ...item, status: "claimed" }));
}

/** Start clearing only after a plot has been claimed. */
export function startPlotClearing(world: PersistentWorld, plotId: string): WorldProgressionResult {
  const plot = findPlot(world, plotId);
  if (!plot) return { ok: false, reason: "plot-not-found" };
  if (plot.status !== "claimed") return { ok: false, reason: "invalid-transition" };
  return updatePlot(world, plotId, item => ({ ...item, status: "clearing" }));
}

/**
 * Persist clearing progress in [0, 1]. Reaching 1 marks the plot cleared.
 * Rewards are granted separately by grantClearingReward, allowing the caller
 * to apply a configured reward amount exactly once.
 */
export function setPlotClearingProgress(
  world: PersistentWorld,
  plotId: string,
  progress: number,
): WorldProgressionResult {
  if (!Number.isFinite(progress) || progress < 0 || progress > 1) {
    return { ok: false, reason: "invalid-progress" };
  }
  const plot = findPlot(world, plotId);
  if (!plot) return { ok: false, reason: "plot-not-found" };
  if (plot.status !== "clearing") return { ok: false, reason: "invalid-transition" };
  return updatePlot(world, plotId, item => ({
    ...item,
    clearingProgress: progress,
    status: progress === 1 ? "cleared" : "clearing",
  }));
}

/** Apply an earned gameplay reward once; this never touches Legacy Coins. */
export function grantClearingReward(
  world: PersistentWorld,
  plotId: string,
  rewardAmount: number,
): WorldProgressionResult {
  if (!Number.isSafeInteger(rewardAmount) || rewardAmount < 0) {
    return { ok: false, reason: "invalid-progress" };
  }
  const plot = findPlot(world, plotId);
  if (!plot) return { ok: false, reason: "plot-not-found" };
  if (plot.status !== "cleared" || plot.clearingRewardGranted) {
    return { ok: false, reason: "invalid-transition" };
  }
  const updated = updatePlot(world, plotId, item => ({ ...item, clearingRewardGranted: true }));
  if (!updated.ok) return updated;
  return { ok: true, world: { ...updated.world, earnedRewards: updated.world.earnedRewards + rewardAmount } };
}

/** Unlock another biome region in the same world; never creates a second world. */
export function unlockRegion(
  world: PersistentWorld,
  regionId: string,
  biome: WorldBiome,
  initialPlotIds: string[] = [],
): WorldProgressionResult {
  if (!regionId || world.regions.some(region => region.id === regionId)) {
    return { ok: false, reason: "invalid-transition" };
  }
  if (new Set(initialPlotIds).size !== initialPlotIds.length ||
      initialPlotIds.some(id => !id || world.regions.some(region => region.plots.some(plot => plot.id === id)))) {
    return { ok: false, reason: "invalid-transition" };
  }
  return {
    ok: true,
    world: {
      ...world,
      regions: [...world.regions, {
        id: regionId,
        biome,
        status: "unlocked",
        plots: initialPlotIds.map(id => ({
          id,
          regionId,
          status: "available" as const,
          clearingProgress: 0,
          clearingRewardGranted: false,
        })),
      }],
    },
  };
}

function findPlot(world: PersistentWorld, plotId: string): WorldPlot | undefined {
  return world.regions.find(region => region.plots.some(plot => plot.id === plotId))
    ?.plots.find(plot => plot.id === plotId);
}

function updatePlot(
  world: PersistentWorld,
  plotId: string,
  update: (plot: WorldPlot) => WorldPlot,
): WorldProgressionResult {
  let found = false;
  const regions = world.regions.map(region => ({
    ...region,
    plots: region.plots.map(plot => {
      if (plot.id !== plotId) return plot;
      found = true;
      return update(plot);
    }),
  }));
  return found
    ? { ok: true, world: { ...world, regions } }
    : { ok: false, reason: "plot-not-found" };
}
