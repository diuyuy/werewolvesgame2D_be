import type { PhaseDef } from "../../../types/game-engine.js";

export const onEnterDictator: NonNullable<PhaseDef["onEnter"]> = (state) => {
  const shooterId = state.pendingDayEffects.dictatorId;
  const shooter =
    shooterId !== null && Object.hasOwn(state.players, shooterId)
      ? state.players[shooterId]
      : undefined;

  if (!shooter?.alive || shooter.role !== "DICTATOR") {
    throw new Error("No valid dictator is waiting to shoot");
  }

  state.dictator = { shooterId: shooter.id, targetId: null, submitted: false };
};
