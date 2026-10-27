import type { PhaseDef } from "../../../../types/game-engine.js";

/** 다음 밤의 날짜를 반영하고, 이번 밤 입력과 이전 낮 효과를 초기화한다. */
export const onEnterWolfVote: NonNullable<PhaseDef["onEnter"]> = (state) => {
  // 첫날 밤은 유지하고, 낮 투표(사냥꾼 사격 포함) 이후에만 날짜를 넘긴다.
  // 같은 밤에 재진입하더라도 날짜를 중복 증가시키지 않는다.
  if (state.lastVoteResult?.day === state.day) state.day += 1;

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
    detectiveCases: [],
    wolfVote: {
      initialWolfIds: Object.values(state.players)
        .filter(
          (player) =>
            player.alive &&
            (player.team === "WEREWOLF" || player.role === "WHITE_WOLF"),
        )
        .map((player) => player.id),
      votes: {},
      proposals: {},
      chat: [],
      resolvedTargetId: null,
      resolved: false,
    },
    ability: { actions: {} },
  };

  // 미래 밤의 예약은 유지하고, 적용되었거나 이미 지난 예약만 제거한다.
  if (pending && pending.day <= state.day) state.pendingNightEffects = null;

  state.pendingDayEffects = {
    hideVoteDeathTeam: false,
    lassoTargetId: null,
    agitationVotes: {},
    dictatorId: null,
    wizardShieldNotice: false,
    infectionNotice: false,
    informantReveals: [],
    engineerDetections: [],
    detectiveReveals: [],
  };
};
