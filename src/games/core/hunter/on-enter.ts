import type { PhaseDef } from "../../../types/game-engine.js";

export const onEnterHunter: NonNullable<PhaseDef["onEnter"]> = (state) => {
  const shooterId = state.pendingHunterIds[0];
  const shooter =
    shooterId !== undefined && Object.hasOwn(state.players, shooterId)
      ? state.players[shooterId]
      : undefined;

  if (!shooter || shooter.alive || shooter.death?.roleAtDeath !== "HUNTER") {
    throw new Error("No valid hunter is waiting to shoot");
  }

  state.pendingHunterIds.shift();
  state.hunter = { shooterId: shooter.id, targetId: null, submitted: false };
};
