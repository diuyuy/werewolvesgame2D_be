import type { PhaseDef } from "../../../../types/game-engine.js";

/** 이번 밤 입력과 이전 낮 효과만 초기화한다. */
export const onEnterWolfVote: NonNullable<PhaseDef["onEnter"]> = (state) => {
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

  // 미래 밤의 예약은 유지하고, 적용되었거나 이미 지난 예약만 제거한다.
  if (pending && pending.day <= state.day) state.pendingNightEffects = null;

  state.pendingDayEffects = {
    agitationVotes: {},
    gamblerResults: {},
    dictatorId: null,
    infectionNotice: false,
    informantReveals: [],
    engineerDetections: [],
  };
};
