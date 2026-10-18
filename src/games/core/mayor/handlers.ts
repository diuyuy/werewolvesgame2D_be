import type { GameCmd, PhaseHandlers } from "../../../types/engine.js";
import type { GameState } from "../../../types/game.js";

export const mayorHandlers: PhaseHandlers<GameState, GameCmd> = {
  MAYOR_VOTE: (state, cmd) => {
    if (state.phase !== "MAYOR_ELECTION" || !state.mayorElection) {
      throw new Error("Mayor election is not active");
    }
    if (!Object.hasOwn(state.players, cmd.playerId)) {
      throw new Error(`Unknown player: ${cmd.playerId}`);
    }
    if (!state.players[cmd.playerId].alive) {
      throw new Error("Only living players can vote for mayor");
    }
    if (
      !Object.hasOwn(state.players, cmd.targetId) ||
      !state.players[cmd.targetId].alive
    ) {
      throw new Error("Mayor vote target must be a living player");
    }

    state.mayorElection.votes = {
      ...state.mayorElection.votes,
      [cmd.playerId]: cmd.targetId,
    };

    return undefined;
  },
};
