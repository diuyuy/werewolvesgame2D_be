import type { DeathRecord } from "../../../types/game.js";
import type { PhaseDef } from "../../../types/game-engine.js";
import { vacateMayor } from "../mayor/office.js";

/** 사격 사망을 확정한다. 제한 시간 내 미제출은 사격 포기로 처리한다. */
export const onExitHunter: NonNullable<PhaseDef["onExit"]> = (state) => {
  const hunter = state.hunter;
  if (!hunter) return;
  if (!hunter.submitted) {
    hunter.targetId = null;
    return;
  }
  if (
    hunter.targetId === null ||
    !Object.hasOwn(state.players, hunter.targetId)
  ) {
    return;
  }

  const target = state.players[hunter.targetId];
  if (!target.alive) return;

  const record: DeathRecord = {
    playerId: target.id,
    cause: "HUNTER_SHOT",
    day: state.day,
    phase: state.phase,
    teamAtDeath: target.team,
    roleAtDeath: target.role,
  };
  target.alive = false;
  target.death = record;
  state.deaths.push(record);

  vacateMayor(state, target.id);
};
