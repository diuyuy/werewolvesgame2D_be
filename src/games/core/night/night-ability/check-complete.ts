import type { PhaseDef } from "../../../../types/game-engine.js";
import { getAvailableNightActions } from "./ability-rules.js";

export const checkNightAbilityComplete: NonNullable<
  PhaseDef["checkComplete"]
> = (state) => {
  const night = state.night;
  if (!night || night.day !== state.day || !night.wolfVote.resolved)
    return false;

  return Object.values(state.players).every(
    (player) =>
      getAvailableNightActions(state, player).length === 0 ||
      Object.hasOwn(night.ability.actions, player.id),
  );
};
