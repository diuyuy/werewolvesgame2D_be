import type { PhaseDef } from "../../../../types/game-engine.js";
import { getEligibleWolfVoters, isLivingTarget } from "./eligible-voters.js";

/** 투표 가능자가 없으면 즉시 완료로 판단하여 4초 대기를 시작한다. */
export const checkWolfVoteComplete: NonNullable<PhaseDef["checkComplete"]> = (
  state,
) => {
  const night = state.night;
  if (!night) return false;

  return getEligibleWolfVoters(state).every(
    (player) =>
      Object.hasOwn(night.wolfVote.votes, player.id) &&
      isLivingTarget(state, night.wolfVote.votes[player.id]),
  );
};
