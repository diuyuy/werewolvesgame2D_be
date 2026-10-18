import { randomInt } from "node:crypto";
import type { PhaseDef } from "../../../types/engine.js";
import type { PlayerId } from "../../../types/game.js";

export const onExitMayorElection: NonNullable<PhaseDef["onExit"]> = (state) => {
  const aliveIds = new Set(
    Object.values(state.players)
      .filter((player) => player.alive)
      .map((player) => player.id),
  );
  const tally = new Map<PlayerId, number>();

  for (const [voterId, targetId] of Object.entries(
    state.mayorElection?.votes ?? {},
  )) {
    if (!aliveIds.has(voterId) || !aliveIds.has(targetId)) continue;
    tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
  }

  let candidates: PlayerId[] = [];
  let highestCount = 0;

  for (const [targetId, count] of tally) {
    if (count > highestCount) {
      highestCount = count;
      candidates = [targetId];
    } else if (count === highestCount) {
      candidates.push(targetId);
    }
  }
  if (candidates.length === 0) candidates = [...aliveIds];

  state.mayorId =
    candidates.length > 0 ? candidates[randomInt(candidates.length)] : null;

  state.mayorElection = null;
};
