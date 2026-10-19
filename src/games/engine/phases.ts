import type { PhaseDef, PhaseName } from "../../types/engine.js";

/** 게임 규칙 구현 전까지 임의의 페이즈로 전환하지 않는다. */
function nextNotImplemented(name: PhaseName): never {
  throw new Error(`Phase next is not implemented: ${name}`);
}

/**
 * 페이즈 정의 골격. next는 명시적인 미구현 오류를 발생시키며,
 * checkComplete / handlers / onEnter / onExit의 게임 규칙은 추후 추가한다.
 */
export const phaseList: PhaseDef[] = [
  { name: "LOBBY", next: () => nextNotImplemented("LOBBY") },
  {
    name: "ROLE_REVEAL",
    next: () => nextNotImplemented("ROLE_REVEAL"),
  },
  {
    name: "MAYOR_ELECTION",
    duration: (state) => state.settings.phaseDurations.MAYOR_ELECTION * 1_000,
    next: () => nextNotImplemented("MAYOR_ELECTION"),
  },
  {
    name: "MAYOR_RESULT",
    duration: 4_000,
    next: () => nextNotImplemented("MAYOR_RESULT"),
  },
  {
    name: "WOLF_VOTE",
    duration: (state) => state.settings.phaseDurations.WOLF_VOTE * 1_000,
    completionDelay: 3_000,
    next: () => nextNotImplemented("WOLF_VOTE"),
  },
  {
    name: "NIGHT_ABILITY",
    duration: (state) => state.settings.phaseDurations.NIGHT_ABILITY * 1_000,
    completionDelay: 3_000,
    next: () => nextNotImplemented("NIGHT_ABILITY"),
  },
  {
    name: "NIGHT_RESULT",
    next: () => nextNotImplemented("NIGHT_RESULT"),
  },
  {
    name: "HUNTER",
    duration: 30_000,
    next: () => nextNotImplemented("HUNTER"),
  },
  {
    name: "HUNTER_RESULT",
    next: () => nextNotImplemented("HUNTER_RESULT"),
  },
  {
    name: "DICTATOR",
    duration: 30_000,
    next: () => nextNotImplemented("DICTATOR"),
  },
  {
    name: "DICTATOR_RESULT",
    next: () => nextNotImplemented("DICTATOR_RESULT"),
  },
  {
    name: "DAY",
    duration: (state) => state.settings.phaseDurations.DAY * 1_000,
    completionDelay: 10_000,
    next: () => nextNotImplemented("DAY"),
  },
  {
    name: "VOTE_RESULT",
    next: () => nextNotImplemented("VOTE_RESULT"),
  },
  { name: "GAME_OVER", next: () => nextNotImplemented("GAME_OVER") },
];
