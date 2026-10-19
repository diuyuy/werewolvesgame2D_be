import { randomInt } from "node:crypto";
import type { PlayerId } from "../../../types/game.js";
import type { PhaseDef } from "../../../types/game-engine.js";

/** 최다 득표 동률은 균등 추첨하며, 유효 표가 없으면 생존자 전원에서 추첨한다. */
export const onExitMayorElection: NonNullable<PhaseDef["onExit"]> = (state) => {
  const aliveIds = Object.values(state.players)
    .filter((player) => player.alive)
    .map((player) => player.id);
  const alive = new Set(aliveIds);
  const tally = new Map<PlayerId, number>();

  for (const [voterId, targetId] of Object.entries(
    state.mayorElection?.votes ?? {},
  )) {
    if (alive.has(voterId) && alive.has(targetId)) {
      tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
    }
  }

  let highest = 0;
  let candidates: PlayerId[] = [];

  for (const [targetId, count] of tally) {
    if (count > highest) {
      highest = count;
      candidates = [targetId];
    } else if (count === highest) {
      candidates.push(targetId);
    }
  }
  if (candidates.length === 0) candidates = aliveIds;

  state.mayorId =
    candidates.length > 0 ? candidates[randomInt(candidates.length)] : null;
};
