import type { PhaseDef } from "../../../types/game-engine.js";

export const onEnterMayorElection: NonNullable<PhaseDef["onEnter"]> = (
  state,
) => {
  state.mayorElection = { votes: {} };
  state.mayorId = null;
};
