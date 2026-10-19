import type { PhaseDef } from "../../../types/game-engine.js";

export const checkDictatorComplete: NonNullable<PhaseDef["checkComplete"]> = (
  state,
) => state.dictator?.submitted === true;
