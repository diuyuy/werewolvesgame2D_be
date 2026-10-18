import type { PhaseDef } from "../../../types/engine.js";

export const onEnterMayorElection: NonNullable<PhaseDef["onEnter"]> = (
  state,
) => {
  state.mayorId = null;
  state.mayorElection = { votes: {} };
};
