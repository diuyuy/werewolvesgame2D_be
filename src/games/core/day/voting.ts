import type { GameState, VoteTally } from "../../../types/game.js";
import type { GameCmd, PhaseDef } from "../../../types/game-engine.js";
import type { Ack } from "../../../types/socket.js";
import { vacateMayor } from "../mayor/office.js";
import { resolveDetectiveResults } from "./detective.js";

export function voteWeight(state: GameState, id: string): number {
  return state.mayorId === id ? 1.5 : 1;
}

export function tallyVotes(state: GameState): VoteTally {
  const living = Object.values(state.players).filter((p) => p.alive);
  const byTarget: Record<string, number> = Object.fromEntries(
    living.map((p) => [
      p.id,
      state.pendingDayEffects.agitationVotes[p.id] ?? 0,
    ]),
  );
  let skip = 0;
  for (const [id, choice] of Object.entries(state.dayVote?.votes ?? {})) {
    if (!Object.hasOwn(state.players, id) || !state.players[id].alive) continue;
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
  state.dayVote = { day: state.day, votes: {}, timerShortened: false };
  resolveDetectiveResults(state);
};

export const checkDayComplete: NonNullable<PhaseDef["checkComplete"]> = (
  state,
) => {
  const count = Object.values(state.players).filter((p) => p.alive).length;

  return (
    count >= 2 && Object.keys(state.dayVote?.votes ?? {}).length >= count - 1
  );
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
    };

    player.alive = false;
    player.death = death;
    state.deaths.push(death);

    vacateMayor(state, killedId);
    if (player.role === "HUNTER") state.pendingHunterIds.push(killedId);
  }
};
