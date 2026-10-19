import type { GameState } from "../../../types/game.js";

export function onEnterHunter(state: GameState): void {
  const shooterId = state.pendingHunterIds[0];
  if (shooterId === undefined || !Object.hasOwn(state.players, shooterId)) {
    throw new Error("Cannot enter HUNTER without a pending hunter");
  }

  const shooter = state.players[shooterId];
  if (shooter.alive || shooter.role !== "HUNTER") {
    throw new Error("Hunter shooter must be a dead hunter");
  }

  state.pendingHunterIds.shift();
  state.hunter = { shooterId, targetId: null, submitted: false };
}
