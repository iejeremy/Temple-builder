import { isPersistentWorld, type PersistentWorld } from "./worldProgression";

export const PERSISTENT_WORLD_STORAGE_KEY = "echoes-temple-world-v1";

export type WorldStorage = Pick<Storage, "getItem" | "setItem">;

export type WorldLoadResult =
  | { status: "missing" }
  | { status: "valid"; world: PersistentWorld }
  | { status: "invalid"; raw: string };

/**
 * World progress has its own storage key. It must never share the editor's
 * design-draft key or any purchased Legacy Coin balance.
 */
export function loadPersistentWorld(storage: WorldStorage): WorldLoadResult {
  const raw = storage.getItem(PERSISTENT_WORLD_STORAGE_KEY);
  if (raw === null) return { status: "missing" };
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPersistentWorld(parsed)
      ? { status: "valid", world: parsed }
      : { status: "invalid", raw };
  } catch {
    return { status: "invalid", raw };
  }
}

/** Save only validated world state. Invalid data is never written over a save. */
export function savePersistentWorld(storage: WorldStorage, world: PersistentWorld): boolean {
  if (!isPersistentWorld(world)) return false;
  storage.setItem(PERSISTENT_WORLD_STORAGE_KEY, JSON.stringify(world));
  return true;
}
