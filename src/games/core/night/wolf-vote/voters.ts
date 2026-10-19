import type {
  GameState,
  NightState,
  PlayerState,
} from "../../../../types/game.js";

export function requireNight(state: GameState): NightState {
  if (!state.night) throw new Error("Night state is not initialized");
  return state.night;
}

export function isWolf(player: PlayerState): boolean {
  return player.team === "WEREWOLF" || player.role === "WHITE_WOLF";
}

/** 접속이 끊긴 생존자도 투표 가능 인원에 포함한다. */
export function getWolfVoters(state: GameState): PlayerState[] {
  const night = requireNight(state);
  return Object.values(state.players).filter(
    (player) =>
      player.alive && isWolf(player) && !night.sedatedIds.includes(player.id),
  );
}

export function checkWolfVoteComplete(state: GameState): boolean {
  const night = requireNight(state);
  return getWolfVoters(state).every((player) => {
    if (!Object.hasOwn(night.wolfVote.votes, player.id)) return false;
    const targetId = night.wolfVote.votes[player.id];
    return (
      Object.hasOwn(state.players, targetId) && state.players[targetId].alive
    );
  });
}

export function wolfVoteCompletionDelay(state: GameState): number {
  return getWolfVoters(state).length === 0 ? 4_000 : 3_000;
}
