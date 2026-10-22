import { randomInt } from "node:crypto";
import type { GameState } from "../../../types/game.js";

/** DAY 진입 시 한 번만 추첨한다. 동기화·개인 상태 조회에서는 난수를 사용하지 않는다. */
export function resolveDetectiveResults(state: GameState): void {
  const night = state.night;
  if (!night || night.day !== state.day) return;

  for (const investigation of night.detectiveCases) {
    const detective = state.players[investigation.detectiveId];
    if (
      investigation.result ||
      !detective?.alive ||
      detective.role !== "DETECTIVE" ||
      investigation.culpritIds.length === 0
    )
      continue;

    const culpritId =
      investigation.culpritIds[randomInt(investigation.culpritIds.length)];
    const others = Object.values(state.players).filter(
      (player) =>
        player.alive && player.id !== detective.id && player.id !== culpritId,
    );
    const suspectIds = [culpritId];
    if (others.length > 0) {
      suspectIds.push(others[randomInt(others.length)].id);
      if (randomInt(2) === 1) suspectIds.reverse();
    }
    investigation.result = {
      day: state.day,
      targetId: investigation.targetId,
      suspectIds,
    };
  }
}
