import type { GameState } from "../../../types/game.js";
import { assignRoles } from "./assign-roles.js";
import { createAbility } from "./create-ability.js";

/** 새 게임 진입 시 연결 여부와 무관하게 모든 플레이어의 직업을 배정한다. */
export function onEnterRoleReveal(state: GameState): void {
  const players = Object.values(state.players);
  const assignments = assignRoles(state.settings, players.length).map(
    (assignment) => ({
      ...assignment,
      ability: createAbility(assignment.role),
    }),
  );

  for (const [index, player] of players.entries()) {
    const { team, role, ability } = assignments[index];
    player.team = team;
    player.originalTeam = team;
    player.role = role;
    player.originalRole = role;
    player.ability = ability;
    player.alive = true;
    player.death = null;
    player.infectedLastNight = false;
  }
}
