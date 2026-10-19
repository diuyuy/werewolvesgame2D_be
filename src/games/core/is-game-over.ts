import type { GameState } from "../../types/game.js";

/** 사망 처리가 확정된 뒤 현재 진영을 기준으로 종료 조건을 판정한다. */
export function isGameOver(state: GameState): boolean {
  const survivors = Object.values(state.players).filter(
    (player) => player.alive,
  );
  const firstSurvivor = survivors[0];
  if (!firstSurvivor) return false;

  return (
    survivors.length === 1 ||
    (firstSurvivor.team !== "INDEPENDENT" &&
      survivors.every((player) => player.team === firstSurvivor.team))
  );
}
