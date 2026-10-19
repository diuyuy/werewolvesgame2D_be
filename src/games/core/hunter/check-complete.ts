import type { PhaseDef } from "../../../types/game-engine.js";

export const checkHunterComplete: NonNullable<PhaseDef["checkComplete"]> = (
  state,
) => state.hunter?.submitted === true;
