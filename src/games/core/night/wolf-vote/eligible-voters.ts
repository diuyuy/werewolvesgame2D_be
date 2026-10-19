import type { GameState, PlayerState } from "../../../../types/game.js";

/** 연결 여부와 무관하게 생존한 늑대(하얀 늑대 포함) 중 마취되지 않은 사용자. */
export function getEligibleWolfVoters(state: GameState): PlayerState[] {
  if (!state.night) return [];

  const sedated = new Set(state.night.sedatedIds);
  return Object.values(state.players).filter(
    (player) =>
      player.alive &&
      (player.team === "WEREWOLF" || player.role === "WHITE_WOLF") &&
      !sedated.has(player.id),
  );
}

export function isLivingTarget(
  state: GameState,
  targetId: unknown,
): targetId is string {
  return (
    typeof targetId === "string" &&
    Object.hasOwn(state.players, targetId) &&
    state.players[targetId].alive
  );
}
