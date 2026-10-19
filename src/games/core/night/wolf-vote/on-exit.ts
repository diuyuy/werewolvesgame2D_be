import { randomInt } from "node:crypto";
import type { PlayerId } from "../../../../types/game.js";
import type { PhaseDef } from "../../../../types/game-engine.js";
import { getEligibleWolfVoters, isLivingTarget } from "./eligible-voters.js";

/** 대상만 확정하며, 공격과 감염은 이후 밤 결과 처리에서 수행한다. */
export const onExitWolfVote: NonNullable<PhaseDef["onExit"]> = (state) => {
  const vote = state.night?.wolfVote;
  if (!vote || vote.resolved) return;

  const tally = new Map<PlayerId, number>();

  for (const player of getEligibleWolfVoters(state)) {
    if (!Object.hasOwn(vote.votes, player.id)) continue;
    const targetId = vote.votes[player.id];

    if (!isLivingTarget(state, targetId)) continue;

    tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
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

  vote.resolvedTargetId =
    candidates.length > 0 ? candidates[randomInt(candidates.length)] : null;

  vote.resolved = true;
};
