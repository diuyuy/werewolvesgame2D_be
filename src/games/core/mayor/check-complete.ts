import type { PhaseDef } from "../../../types/engine.js";

export const checkMayorElectionComplete: NonNullable<
  PhaseDef["checkComplete"]
> = (state) => {
  if (state.phase !== "MAYOR_ELECTION" || !state.mayorElection) return false;

  const alivePlayers = Object.values(state.players).filter(
    (player) => player.alive,
  );
  const aliveIds = new Set(alivePlayers.map((player) => player.id));
  const { votes } = state.mayorElection;

  return (
    alivePlayers.length > 0 &&
    alivePlayers.every(
      (player) =>
        Object.hasOwn(votes, player.id) && aliveIds.has(votes[player.id]),
    )
  );
};
