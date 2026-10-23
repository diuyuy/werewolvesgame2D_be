import type { PhaseDef, PhaseName } from "../../types/game-engine.js";
import { nextVoteResult } from "../core/day/next.js";
import {
  checkDayComplete,
  handleDayVote,
  onDayDeadlineShortened,
  onEnterDay,
  onExitDay,
} from "../core/day/voting.js";
import { checkDictatorComplete } from "../core/dictator/check-complete.js";
import { handleDictatorShoot } from "../core/dictator/handlers.js";
import { nextDictatorResult } from "../core/dictator/next.js";
import { onEnterDictator } from "../core/dictator/on-enter.js";
import { onExitDictator } from "../core/dictator/on-exit.js";
import { onEnterGameOver } from "../core/game-over/on-enter.js";
import { checkHunterComplete } from "../core/hunter/check-complete.js";
import { handleHunterShoot } from "../core/hunter/handlers.js";
import { nextHunterResult } from "../core/hunter/next.js";
import { onEnterHunter } from "../core/hunter/on-enter.js";
import { onExitHunter } from "../core/hunter/on-exit.js";
import { checkMayorElectionComplete } from "../core/mayor/check-complete.js";
import { handleMayorVote } from "../core/mayor/handlers.js";
import { onEnterMayorElection } from "../core/mayor/on-enter.js";
import { onExitMayorElection } from "../core/mayor/on-exit.js";
import {
  checkMayorSuccessionComplete,
  handleMayorNominate,
  nextMayorSuccessionResult,
  nextWithMayorSuccession,
  onExitMayorSuccession,
} from "../core/mayor/succession.js";
import { nextNightResult } from "../core/night/next.js";
import { checkNightAbilityComplete } from "../core/night/night-ability/check-complete.js";
import { handleNightSubmitAction } from "../core/night/night-ability/handlers.js";
import { onEnterNightAbility } from "../core/night/night-ability/on-enter.js";
import { onExitNightAbility } from "../core/night/night-ability/on-exit.js";
import { checkWolfVoteComplete } from "../core/night/wolf-vote/check-complete.js";
import { getEligibleWolfVoters } from "../core/night/wolf-vote/eligible-voters.js";
import {
  handleWolfPropose,
  handleWolfVote,
} from "../core/night/wolf-vote/handlers.js";
import { onEnterWolfVote } from "../core/night/wolf-vote/on-enter.js";
import { onExitWolfVote } from "../core/night/wolf-vote/on-exit.js";
import { onEnterRoleReveal } from "../core/role-reveal/on-enter.js";
import {
  dayAnnounceSceneMs,
  nightResultSceneMs,
  shotResultSceneMs,
  voteResultSceneMs,
} from "./result-duration.js";

/** TODO: next, checkComplete, handlers, onEnter, onExit의 게임 규칙 구현. */
function pendingNext(): PhaseName {
  throw new Error("Phase next is not implemented");
}

/** 설정값은 초 단위이며 스케줄러에는 ms로 전달한다. 미정 시간은 생략한다. */
export const phaseList: PhaseDef[] = [
  { name: "LOBBY", next: () => "ROLE_REVEAL" },
  {
    name: "ROLE_REVEAL",
    duration: 5000,
    onEnter: onEnterRoleReveal,
    next: () => "MAYOR_ELECTION",
  },
  {
    name: "MAYOR_ELECTION",
    duration: (state) => state.settings.phaseDurations.MAYOR_ELECTION * 1000,
    completionDelay: 3000,
    onEnter: onEnterMayorElection,
    onExit: onExitMayorElection,
    handlers: { "mayor:vote": handleMayorVote },
    checkComplete: checkMayorElectionComplete,
    next: () => "MAYOR_RESULT",
  },
  { name: "MAYOR_RESULT", duration: 3500, next: () => "WOLF_VOTE" },
  {
    name: "WOLF_VOTE",
    duration: (state) => state.settings.phaseDurations.WOLF_VOTE * 1000 + 2_000,
    completionDelay: (state) =>
      getEligibleWolfVoters(state).length === 0 ? 4000 : 3000,
    onEnter: onEnterWolfVote,
    onExit: onExitWolfVote,
    handlers: {
      "night:wolfVote": handleWolfVote,
      "night:wolfPropose": handleWolfPropose,
    },
    checkComplete: checkWolfVoteComplete,
    next: () => "NIGHT_ABILITY",
  },
  {
    name: "NIGHT_ABILITY",
    duration: (state) =>
      state.settings.phaseDurations.NIGHT_ABILITY * 1000 + 2_000,
    completionDelay: 3000,
    onEnter: onEnterNightAbility,
    onExit: onExitNightAbility,
    handlers: { "night:submitAction": handleNightSubmitAction },
    checkComplete: checkNightAbilityComplete,
    next: () => "NIGHT_RESULT",
  },
  {
    name: "NIGHT_RESULT",
    duration: nightResultSceneMs,
    next: nextNightResult,
  },
  {
    name: "HUNTER",
    duration: 30_000,
    onEnter: onEnterHunter,
    onExit: onExitHunter,
    handlers: { "hunter:shoot": handleHunterShoot },
    checkComplete: checkHunterComplete,
    next: () => "HUNTER_RESULT",
  },
  {
    name: "HUNTER_RESULT",
    duration: shotResultSceneMs,
    next: nextHunterResult,
  },
  {
    name: "DICTATOR",
    duration: 30_000,
    onEnter: onEnterDictator,
    onExit: onExitDictator,
    handlers: { "dictator:shoot": handleDictatorShoot },
    checkComplete: checkDictatorComplete,
    next: () => "DICTATOR_RESULT",
  },
  {
    name: "DICTATOR_RESULT",
    duration: shotResultSceneMs,
    next: nextDictatorResult,
  },
  {
    name: "DAY_ANNOUNCE",
    duration: dayAnnounceSceneMs,
    next: (state) => nextWithMayorSuccession(state, "DAY"),
  },
  {
    name: "MAYOR_SUCCESSION",
    duration: (state) => state.settings.phaseDurations.MAYOR_SUCCESSION * 1000,
    completionDelay: 3000,
    onExit: onExitMayorSuccession,
    handlers: { "mayor:nominate": handleMayorNominate },
    checkComplete: checkMayorSuccessionComplete,
    next: () => "MAYOR_SUCCESSION_RESULT",
  },
  {
    name: "MAYOR_SUCCESSION_RESULT",
    duration: 3500,
    next: nextMayorSuccessionResult,
  },
  {
    name: "DAY",
    duration: (state) => state.settings.phaseDurations.DAY * 1000,
    completionDelay: (state) =>
      Object.values(state.players)
        .filter((player) => player.alive)
        .every((player) => Object.hasOwn(state.dayVote?.votes ?? {}, player.id))
        ? 0
        : 10_000,
    onEnter: onEnterDay,
    onExit: onExitDay,
    onDeadlineShortened: onDayDeadlineShortened,
    handlers: { "day:vote": handleDayVote },
    checkComplete: checkDayComplete,
    next: () => "VOTE_RESULT",
  },
  {
    name: "VOTE_RESULT",
    duration: voteResultSceneMs,
    next: nextVoteResult,
  },
  { name: "GAME_OVER", onEnter: onEnterGameOver, next: pendingNext },
];
