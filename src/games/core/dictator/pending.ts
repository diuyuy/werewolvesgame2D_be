import type { GameState, PlayerId } from "../../../types/game.js";

/** 밤에 예약했더라도 사망하거나 감염으로 직업을 잃었다면 사격하지 않는다. */
export function getPendingDictatorId(state: GameState): PlayerId | null {
  const playerId = state.pendingDayEffects.dictatorId;

  if (playerId === null || !Object.hasOwn(state.players, playerId)) return null;
  const player = state.players[playerId];

  return player.alive && player.role === "DICTATOR" ? playerId : null;
}
