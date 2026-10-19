import type { PhaseDef } from "../../../types/game-engine.js";

/** 연결 상태와 무관하게 생존자 전원의 제출을 기다린다. */
export const checkMayorElectionComplete: NonNullable<
  PhaseDef["checkComplete"]
> = (state) => {
  const election = state.mayorElection;
  if (!election) return false;

  const alivePlayers = Object.values(state.players).filter(
    (player) => player.alive,
  );

  return (
    alivePlayers.length > 0 &&
    alivePlayers.every((player) => Object.hasOwn(election.votes, player.id))
  );
};
