import type { GameState } from "../../../../types/game.js";

export function onEnterWolfVote(state: GameState): void {
  if (state.night?.day === state.day) state.day++;

  const pending = state.pendingNightEffects;
  const sedatedIds =
    pending?.day === state.day
      ? [...new Set(pending.sedatedIds)].filter(
          (id) => Object.hasOwn(state.players, id) && state.players[id].alive,
        )
      : [];

  state.night = {
    day: state.day,
    sedatedIds,
    wolfVote: {
      votes: {},
      chat: [],
      resolvedTargetId: null,
      resolved: false,
    },
    ability: { actions: {} },
  };

  if (pending && pending.day <= state.day) state.pendingNightEffects = null;

  for (const playerId of sedatedIds) {
    state.privateNotices[playerId] ??= [];
    state.privateNotices[playerId].push({
      type: "SEDATED",
      day: state.day,
    });
  }
}
