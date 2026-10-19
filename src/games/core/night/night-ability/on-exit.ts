import type { PhaseDef } from "../../../../types/game-engine.js";
import { resolveNight } from "./resolve-night.js";

export const onExitNightAbility: NonNullable<PhaseDef["onExit"]> = resolveNight;
