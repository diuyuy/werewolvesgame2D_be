import type { PhaseDef, PhaseName } from "../../types/engine.js";
import { handleDayVote } from "../core/day/handle-vote.js";
import { nextVoteResult } from "../core/day/next.js";
import { onEnterDay } from "../core/day/on-enter.js";
import { onExitDay } from "../core/day/on-exit.js";
import { checkDayVoteComplete, requireDayVote } from "../core/day/votes.js";
import { handleDictatorShoot } from "../core/dictator/handle-shoot.js";
import { nextDictatorResult } from "../core/dictator/next.js";
import { onEnterDictator } from "../core/dictator/on-enter.js";
import { onExitDictator } from "../core/dictator/on-exit.js";
import { handleHunterShoot } from "../core/hunter/handle-shoot.js";
import { nextHunterResult } from "../core/hunter/next.js";
import { onEnterHunter } from "../core/hunter/on-enter.js";
import { onExitHunter } from "../core/hunter/on-exit.js";
import { nextNightResult } from "../core/night/next.js";
import { checkNightAbilityComplete } from "../core/night/night-ability/actions.js";
import { handleSubmitNightAction } from "../core/night/night-ability/handle-submit-action.js";
import { onEnterNightAbility } from "../core/night/night-ability/on-enter.js";
import { onExitNightAbility } from "../core/night/night-ability/on-exit.js";
import { handleWolfVote } from "../core/night/wolf-vote/handle-vote.js";
import { onEnterWolfVote } from "../core/night/wolf-vote/on-enter.js";
import { onExitWolfVote } from "../core/night/wolf-vote/on-exit.js";
import {
  checkWolfVoteComplete,
  wolfVoteCompletionDelay,
} from "../core/night/wolf-vote/voters.js";
import { onEnterRoleReveal } from "../core/role-reveal/on-enter.js";

/** 게임 규칙 구현 전까지 임의의 페이즈로 전환하지 않는다. */
function nextNotImplemented(name: PhaseName): never {
  throw new Error(`Phase next is not implemented: ${name}`);
}

/** 페이즈별 전환 및 게임 규칙. 나머지 훅은 각 페이즈 구현 시 추가한다. */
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
    next: () => "MAYOR_RESULT",
  },
  {
    name: "MAYOR_RESULT",
    duration: 4_000,
    next: () => "WOLF_VOTE",
  },
  {
    name: "WOLF_VOTE",
    duration: (state) => state.settings.phaseDurations.WOLF_VOTE * 1_000,
    completionDelay: wolfVoteCompletionDelay,
    onEnter: onEnterWolfVote,
    onExit: onExitWolfVote,
    handlers: { "night:wolfVote": handleWolfVote },
    checkComplete: checkWolfVoteComplete,
    next: () => "NIGHT_ABILITY",
  },
  {
    name: "NIGHT_ABILITY",
    duration: (state) => state.settings.phaseDurations.NIGHT_ABILITY * 1_000,
    completionDelay: 3_000,
    onEnter: onEnterNightAbility,
    onExit: onExitNightAbility,
    handlers: { "night:submitAction": handleSubmitNightAction },
    checkComplete: checkNightAbilityComplete,
    next: () => "NIGHT_RESULT",
  },
  {
    name: "NIGHT_RESULT",
    duration: 5_000,
    next: nextNightResult,
  },
  {
    name: "HUNTER",
    duration: 30_000,
    onEnter: onEnterHunter,
    onExit: onExitHunter,
    handlers: { "hunter:shoot": handleHunterShoot },
    checkComplete: (state) => state.hunter?.submitted === true,
    next: () => "HUNTER_RESULT",
  },
  {
    name: "HUNTER_RESULT",
    next: nextHunterResult,
  },
  {
    name: "DICTATOR",
    duration: 30_000,
    onEnter: onEnterDictator,
    onExit: onExitDictator,
    handlers: { "dictator:shoot": handleDictatorShoot },
    checkComplete: (state) => state.dictator?.submitted === true,
    next: () => "DICTATOR_RESULT",
  },
  {
    name: "DICTATOR_RESULT",
    next: nextDictatorResult,
  },
  {
    name: "DAY",
    duration: (state) => state.settings.phaseDurations.DAY * 1_000,
    completionDelay: 10_000,
    onEnter: onEnterDay,
    onExit: onExitDay,
    handlers: { "day:vote": handleDayVote },
    checkComplete: checkDayVoteComplete,
    onDeadlineShortened: (state) => {
      requireDayVote(state).timerShortened = true;
    },
    next: () => "VOTE_RESULT",
  },
  {
    name: "VOTE_RESULT",
    next: nextVoteResult,
  },
  { name: "GAME_OVER", next: () => nextNotImplemented("GAME_OVER") },
];
