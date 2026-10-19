import type { Winner } from "../../../types/game.js";
import type { PhaseDef } from "../../../types/game-engine.js";

export const onEnterGameOver: NonNullable<PhaseDef["onEnter"]> = (state) => {
  const survivors = Object.values(state.players).filter((p) => p.alive);
  let winner: Winner;
  if (survivors.length === 0) winner = { team: "DRAW" };
  else if (survivors.length === 1 && survivors[0].team === "INDEPENDENT")
    winner = { team: "INDEPENDENT", playerId: survivors[0].id };
  else if (survivors.every((p) => p.team === "CITIZEN"))
    winner = { team: "CITIZEN" };
  else if (survivors.every((p) => p.team === "WEREWOLF"))
    winner = { team: "WEREWOLF" };
  else throw new Error("Game is not over");

  state.gameOver = {
    winner,
    winnerIds: Object.values(state.players)
      .filter((p) =>
        winner.team === "INDEPENDENT"
          ? p.id === winner.playerId
          : p.team === winner.team,
      )
      .map((p) => p.id),
    endedAt: state.phaseStartedAt,
  };
};
