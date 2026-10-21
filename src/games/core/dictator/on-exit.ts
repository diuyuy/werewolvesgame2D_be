import type { DeathRecord } from "../../../types/game.js";
import type { PhaseDef } from "../../../types/game-engine.js";
import { appointMayor, vacateMayor } from "../mayor/office.js";

/** 사격 사망과 시장 교체를 확정한다. 시간 초과 미제출은 독재자 본인이 사망한다. */
export const onExitDictator: NonNullable<PhaseDef["onExit"]> = (state) => {
  const dictator = state.dictator;
  if (!dictator) return;
  if (!Object.hasOwn(state.players, dictator.shooterId)) return;
  const shooter = state.players[dictator.shooterId];
  if (!shooter.alive) return;

  const victims: Array<{
    player: typeof shooter;
    cause: DeathRecord["cause"];
  }> = [];
  let becomesMayor = false;

  if (!dictator.submitted) {
    dictator.targetId = null;
    victims.push({ player: shooter, cause: "DICTATOR_BACKFIRE" });
  } else {
    if (
      dictator.targetId === null ||
      dictator.targetId === dictator.shooterId ||
      !Object.hasOwn(state.players, dictator.targetId)
    ) {
      return;
    }
    const target = state.players[dictator.targetId];
    if (!target.alive) return;

    victims.push({ player: target, cause: "DICTATOR_SHOT" });
    if (target.team === "CITIZEN") {
      victims.push({ player: shooter, cause: "DICTATOR_BACKFIRE" });
    } else {
      becomesMayor = true;
    }
  }

  for (const { player, cause } of victims) {
    const record: DeathRecord = {
      playerId: player.id,
      cause,
      day: state.day,
      phase: state.phase,
      teamAtDeath: player.team,
      roleAtDeath: player.role,
    };
    player.alive = false;
    player.death = record;
    state.deaths.push(record);

    vacateMayor(state, player.id);
    if (
      player.role === "HUNTER" &&
      !state.pendingHunterIds.includes(player.id)
    ) {
      state.pendingHunterIds.push(player.id);
    }
  }

  if (becomesMayor) appointMayor(state, shooter.id);
};
