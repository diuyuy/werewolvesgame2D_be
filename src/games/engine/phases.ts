import type { PhaseDef } from "../../types/engine.js";
import { nextVoteResult } from "../core/day/next.js";
import { nextDictatorResult } from "../core/dictator/next.js";
import { nextHunterResult } from "../core/hunter/next.js";
import { checkMayorElectionComplete } from "../core/mayor/check-complete.js";
import { mayorHandlers } from "../core/mayor/handlers.js";
import { onEnterMayorElection } from "../core/mayor/on-enter.js";
import { onExitMayorElection } from "../core/mayor/on-exit.js";
import { nextNightResult } from "../core/night/next.js";
import { onEnterRoleReveal } from "../core/role-reveal/on-enter.js";

/** Placeholder for phase rules that have not been implemented yet. */
const nextNotImplemented: PhaseDef["next"] = () => {
  throw new Error("Phase next rule is not implemented");
};

/** Durations are milliseconds; game settings store seconds. */
export const phaseList: PhaseDef[] = [
  { name: "LOBBY", next: () => "ROLE_REVEAL" },
  {
    name: "ROLE_REVEAL",
    duration: 5_000,
    onEnter: onEnterRoleReveal,
    next: () => "MAYOR_ELECTION",
  },
  {
    name: "MAYOR_ELECTION",
    duration: (state) => state.settings.phaseDurations.MAYOR_ELECTION * 1_000,
    onEnter: onEnterMayorElection,
    onExit: onExitMayorElection,
    handlers: mayorHandlers,
    checkComplete: checkMayorElectionComplete,
    completionDelay: 3_000,
    next: () => "MAYOR_RESULT",
  },
  { name: "MAYOR_RESULT", duration: 5_000, next: () => "NIGHT" },
  {
    name: "NIGHT",
    duration: (state) => state.settings.phaseDurations.NIGHT * 1_000,
    next: () => "NIGHT_RESULT",
  },
  { name: "NIGHT_RESULT", next: nextNightResult },
  { name: "HUNTER", next: () => "HUNTER_RESULT" },
  { name: "HUNTER_RESULT", next: nextHunterResult },
  { name: "DICTATOR", next: () => "DICTATOR_RESULT" },
  { name: "DICTATOR_RESULT", next: nextDictatorResult },
  {
    name: "DAY",
    duration: (state) => state.settings.phaseDurations.DAY * 1_000,
    next: () => "VOTE_RESULT",
  },
  { name: "VOTE_RESULT", next: nextVoteResult },
  { name: "GAME_OVER", next: nextNotImplemented },
];
