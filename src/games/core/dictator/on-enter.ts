import type { GameState } from "../../../types/game.js";
import { getPendingDictatorId } from "./pending.js";

export function onEnterDictator(state: GameState): void {
  const shooterId = getPendingDictatorId(state);
  if (shooterId === null) {
    throw new Error("Cannot enter DICTATOR without a pending living dictator");
  }

  state.pendingDayEffects.dictatorId = null;
  state.dictator = { shooterId, targetId: null, submitted: false };
}
