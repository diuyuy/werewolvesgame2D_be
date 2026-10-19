import type { DeathRecord } from "../../../types/game.js";
import type { PhaseDef } from "../../../types/game-engine.js";

/** 사격 사망과 시장 교체를 확정한다. 시간 초과 미제출은 사망 없이 종료한다. */
export const onExitDictator: NonNullable<PhaseDef["onExit"]> = (state) => {
  const dictator = state.dictator;
  if (!dictator) return;
  if (!dictator.submitted) {
    dictator.targetId = null;
    return;
  }
  if (
    dictator.targetId === null ||
    dictator.targetId === dictator.shooterId ||
    !Object.hasOwn(state.players, dictator.targetId) ||
    !Object.hasOwn(state.players, dictator.shooterId)
  ) {
    return;
  }

  const target = state.players[dictator.targetId];
  const shooter = state.players[dictator.shooterId];

  if (!target.alive || !shooter.alive) return;

  const victims: Array<{
    player: typeof target;
    cause: DeathRecord["cause"];
  }> = [{ player: target, cause: "DICTATOR_SHOT" }];

  if (target.team === "CITIZEN") {
    victims.push({ player: shooter, cause: "DICTATOR_BACKFIRE" });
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

    if (state.mayorId === player.id) state.mayorId = null;
    if (
      player.role === "HUNTER" &&
      !state.pendingHunterIds.includes(player.id)
    ) {
      state.pendingHunterIds.push(player.id);
    }
  }

  if (target.team !== "CITIZEN") state.mayorId = shooter.id;
};
