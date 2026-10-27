import type { GameState, VoteTally } from "../../../types/game.js";
import type { GameCmd, PhaseDef } from "../../../types/game-engine.js";
import type { Ack } from "../../../types/socket.js";
import { vacateMayor } from "../mayor/office.js";

export function voteWeight(state: GameState, id: string): number {
  return state.mayorId === id ? 1.5 : 1;
}

/** 투표권만 제한하며, 투표 대상·과반 기준의 생존자 수는 바꾸지 않는다. */
export function getEligibleDayVoters(state: GameState) {
  return Object.values(state.players).filter(
    (player) => player.alive && !state.dayVote?.lassoedIds.includes(player.id),
  );
}

export function tallyVotes(state: GameState): VoteTally {
  const living = Object.values(state.players).filter((p) => p.alive);
  const byTarget: Record<string, number> = Object.fromEntries(
    living.map((p) => [
      p.id,
      state.pendingDayEffects.agitationVotes[p.id] ?? 0,
    ]),
  );
  const eligibleIds = new Set(getEligibleDayVoters(state).map((p) => p.id));
  let skip = 0;
  for (const [id, choice] of Object.entries(state.dayVote?.votes ?? {})) {
    if (!eligibleIds.has(id)) continue;
    if (choice === "SKIP") skip += voteWeight(state, id);
    else if (Object.hasOwn(byTarget, choice))
      byTarget[choice] += voteWeight(state, id);
  }
  return { byTarget, skip, aliveCount: living.length };
}

export function handleDayVote(state: GameState, cmd: GameCmd): Ack {
  if (cmd.type !== "day:vote")
    return {
      ok: false,
      error: { code: "BAD_REQUEST", message: "Invalid command" },
    };
  if (state.phase !== "DAY" || !state.dayVote)
    return {
      ok: false,
      error: { code: "WRONG_PHASE", message: "Not in day vote" },
    };
  if (!Object.hasOwn(state.players, cmd.playerId))
    return {
      ok: false,
      error: { code: "NOT_IN_GAME", message: "Player is not in game" },
    };
  if (!state.players[cmd.playerId].alive)
    return {
      ok: false,
      error: { code: "NOT_ALIVE", message: "Player is not alive" },
    };
  if (state.dayVote.lassoedIds.includes(cmd.playerId))
    return {
      ok: false,
      error: { code: "LASSOED", message: "Player cannot vote while lassoed" },
    };
  if (Object.hasOwn(state.dayVote.votes, cmd.playerId))
    return {
      ok: false,
      error: { code: "ALREADY_VOTED", message: "Vote already submitted" },
    };
  if (
    cmd.choice !== "SKIP" &&
    (!Object.hasOwn(state.players, cmd.choice) ||
      !state.players[cmd.choice].alive)
  )
    return {
      ok: false,
      error: { code: "INVALID_TARGET", message: "Target must be alive" },
    };
  state.dayVote.votes = { ...state.dayVote.votes, [cmd.playerId]: cmd.choice };
  return { ok: true };
}

export const onEnterDay: NonNullable<PhaseDef["onEnter"]> = (state) => {
  const targetId = state.pendingDayEffects.lassoTargetId;
  state.dayVote = {
    day: state.day,
    lassoedIds:
      targetId !== null && state.players[targetId]?.alive ? [targetId] : [],
    votes: {},
    timerShortened: false,
  };
};

export const checkDayComplete: NonNullable<PhaseDef["checkComplete"]> = (
  state,
) => {
  const eligible = getEligibleDayVoters(state);
  const votedCount = eligible.filter((player) =>
    Object.hasOwn(state.dayVote?.votes ?? {}, player.id),
  ).length;

  return eligible.length >= 2 && votedCount >= eligible.length - 1;
};

export const onDayDeadlineShortened: NonNullable<
  PhaseDef["onDeadlineShortened"]
> = (state) => {
  if (state.dayVote) state.dayVote.timerShortened = true;
};

export const onExitDay: NonNullable<PhaseDef["onExit"]> = (state) => {
  const tally = tallyVotes(state);
  const ranked = Object.entries(tally.byTarget).sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  const killedId =
    top &&
    top[1] > tally.aliveCount / 2 &&
    top[1] > tally.skip &&
    top[1] > (ranked[1]?.[1] ?? -1)
      ? top[0]
      : null;

  state.lastVoteResult = {
    day: state.day,
    killedId,
    tally,
    votes: { ...state.dayVote?.votes },
  };

  if (killedId) {
    const player = state.players[killedId];
    const death = {
      playerId: killedId,
      cause: "DAY_VOTE" as const,
      day: state.day,
      phase: state.phase,
      teamAtDeath: player.team,
      roleAtDeath: player.role,
      hideTeam: state.pendingDayEffects.hideVoteDeathTeam,
    };

    player.alive = false;
    player.death = death;
    state.deaths.push(death);

    vacateMayor(state, killedId);
    if (player.role === "HUNTER") state.pendingHunterIds.push(killedId);
  }
  // 사망자가 없어도 효과는 소멸하며, 밤에 소모한 쿨다운은 유지한다.
  state.pendingDayEffects.hideVoteDeathTeam = false;
};
