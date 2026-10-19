import type { GameCmd } from "../../../types/engine.js";
import type { GameState } from "../../../types/game.js";
import type { Ack, ErrorCode } from "../../../types/socket.js";
import { isValidDayChoice } from "./votes.js";

function failure(
  code: ErrorCode,
  message: string,
): Extract<Ack, { ok: false }> {
  return { ok: false, error: { code, message } };
}

export function handleDayVote(state: GameState, cmd: GameCmd): Ack<void> {
  if (cmd.type !== "day:vote") return failure("BAD_REQUEST", "Invalid command");
  if (state.phase !== "DAY") return failure("WRONG_PHASE", "Not in DAY");

  const dayVote = state.dayVote;

  if (
    !dayVote ||
    dayVote.day !== state.day ||
    state.lastVoteResult?.day === state.day
  ) {
    return failure("PHASE_ENDED", "No day vote is accepting votes");
  }
  if (!Object.hasOwn(state.players, cmd.playerId)) {
    return failure("NOT_IN_GAME", "Player is not in the game");
  }
  if (!state.players[cmd.playerId].alive) {
    return failure("NOT_ALIVE", "Player is not alive");
  }
  if (Object.hasOwn(dayVote.votes, cmd.playerId)) {
    return failure("ALREADY_VOTED", "Day vote is already confirmed");
  }
  if (!isValidDayChoice(state, cmd.choice)) {
    return failure("INVALID_TARGET", "Choice must be a living player or SKIP");
  }

  dayVote.votes = { ...dayVote.votes, [cmd.playerId]: cmd.choice };

  return { ok: true };
}
