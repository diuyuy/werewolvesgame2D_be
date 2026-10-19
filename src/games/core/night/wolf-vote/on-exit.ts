import { randomInt } from "node:crypto";
import type { GameState, PlayerId } from "../../../../types/game.js";
import { getWolfVoters, requireNight } from "./voters.js";

export function onExitWolfVote(state: GameState): void {
  const { wolfVote } = requireNight(state);
  if (wolfVote.resolved) return;

  const tally = new Map<PlayerId, number>();

  for (const player of getWolfVoters(state)) {
    if (!Object.hasOwn(wolfVote.votes, player.id)) continue;
    const targetId = wolfVote.votes[player.id];
    if (
      !Object.hasOwn(state.players, targetId) ||
      !state.players[targetId].alive
    )
      continue;
    tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
  }

  let maxVotes = 0;
  let candidates: PlayerId[] = [];

  for (const [targetId, votes] of tally) {
    if (votes > maxVotes) {
      maxVotes = votes;
      candidates = [targetId];
    } else if (votes === maxVotes) {
      candidates.push(targetId);
    }
  }

  wolfVote.resolvedTargetId =
    candidates.length === 0 ? null : candidates[randomInt(candidates.length)];
  wolfVote.resolved = true;
}
