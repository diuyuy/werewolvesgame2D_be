import type { PhaseDef } from "../../../types/engine.js";
import { assignRoles } from "./assign-roles.js";

export const onEnterRoleReveal: NonNullable<PhaseDef["onEnter"]> = (state) => {
  const players = Object.values(state.players);
  const assignments = assignRoles(state.settings, players.length);

  for (const [index, player] of players.entries()) {
    const { team, role, ability } = assignments[index];

    Object.assign(player, {
      team,
      originalTeam: team,
      role,
      originalRole: role,
      ability,
      alive: true,
      death: null,
      infectedLastNight: false,
    });
  }
  state.day = 1;
  state.mayorId = null;
  state.mayorElection = null;
  state.night = null;
  state.dayVote = null;
  state.hunter = null;
  state.dictator = null;
  state.pendingDayEffects = {
    fog: false,
    grayWolf: false,
    sedatedIds: [],
    clonerIds: [],
    dictatorId: null,
    infectionNotice: null,
    accusationNotice: null,
  };
  state.lastNightResult = null;
  state.lastVoteResult = null;
  state.deaths = [];
  state.privateNotices = Object.fromEntries(
    players.map((player) => [player.id, []]),
  );
  state.gameOver = null;
};
