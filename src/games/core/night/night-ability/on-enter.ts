import type { PhaseDef } from "../../../../types/game-engine.js";
import { getAvailableNightActions } from "./ability-rules.js";

/** 늑대 투표 결과는 유지하고, 입력 불가능한 플레이어는 미사용으로 확정한다. */
export const onEnterNightAbility: NonNullable<PhaseDef["onEnter"]> = (
  state,
) => {
  const night = state.night;

  if (!night || night.day !== state.day || !night.wolfVote.resolved) {
    throw new Error(
      "Night ability requires a resolved wolf vote for the current night",
    );
  }

  night.ability.actions = Object.fromEntries(
    Object.values(state.players)
      .filter((player) => getAvailableNightActions(state, player).length === 0)
      .map((player) => [player.id, null]),
  );
};
