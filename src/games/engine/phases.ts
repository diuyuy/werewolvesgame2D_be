import type { PhaseDef } from "../../types/engine.js";

/** Phase rules are intentionally unimplemented. Do not infer a transition graph. */
const nextNotImplemented: PhaseDef["next"] = () => {
  throw new Error("Phase next rule is not implemented");
};

/** Durations are milliseconds; game settings store seconds. */
export const phaseList: PhaseDef[] = [
  { name: "LOBBY", next: nextNotImplemented },
  { name: "ROLE_REVEAL", next: nextNotImplemented },
  {
    name: "MAYOR_ELECTION",
    duration: (state) => state.settings.phaseDurations.MAYOR_ELECTION * 1_000,
    next: nextNotImplemented,
  },
  {
    name: "NIGHT",
    duration: (state) => state.settings.phaseDurations.NIGHT * 1_000,
    next: nextNotImplemented,
  },
  { name: "NIGHT_RESULT", next: nextNotImplemented },
  { name: "HUNTER", next: nextNotImplemented },
  { name: "HUNTER_RESULT", next: nextNotImplemented },
  { name: "DICTATOR", next: nextNotImplemented },
  { name: "DICTATOR_RESULT", next: nextNotImplemented },
  {
    name: "DAY",
    duration: (state) => state.settings.phaseDurations.DAY * 1_000,
    next: nextNotImplemented,
  },
  { name: "VOTE_RESULT", next: nextNotImplemented },
  { name: "GAME_OVER", next: nextNotImplemented },
];
