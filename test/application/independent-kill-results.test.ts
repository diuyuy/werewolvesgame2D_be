import { describe, expect, it } from "vitest";
import {
  toPrivatePlayerState,
  toPublicGameState,
} from "../../src/application/game-state.js";
import {
  createLobbyPlayer,
  createLobbyState,
} from "../../src/http/services/room-defaults.js";
import type {
  IndependentKillResult,
  Phase,
} from "../../src/types/game.js";

const previous: IndependentKillResult = {
  day: 2,
  targetId: "previous-target",
  team: "WEREWOLF",
  role: null,
};
const current: IndependentKillResult = {
  day: 3,
  targetId: "current-target",
  team: "CITIZEN",
  role: "GUARD",
};

function createState() {
  const actor = createLobbyPlayer("actor", "actor");
  actor.team = "INDEPENDENT";
  actor.role = "WHITE_WOLF";
  actor.independentKills = structuredClone([previous, current]);
  const state = createLobbyState("room", "code", actor);
  state.day = 3;
  state.dayVote = { day: 2, lassoedIds: [], votes: {}, timerShortened: false };
  state.players.observer = createLobbyPlayer("observer", "observer");
  state.seatOrder.push("observer");
  return state;
}

describe("독립 진영 처치 결과 개인 상태", () => {
  it.each<Phase>([
    "NIGHT_RESULT",
    "HUNTER",
    "HUNTER_RESULT",
    "DICTATOR",
    "DICTATOR_RESULT",
    "DAY_ANNOUNCE",
    "MAYOR_SUCCESSION",
    "MAYOR_SUCCESSION_RESULT",
  ])("%s: 당일 결과는 숨기고 이전에 공개된 결과만 제공한다", (phase) => {
    const state = createState();
    state.phase = phase;

    expect(toPrivatePlayerState(state, "actor").independentKills).toEqual([
      previous,
    ]);
  });

  it.each<Phase>(["DAY", "VOTE_RESULT", "WOLF_VOTE", "NIGHT_ABILITY"])(
    "%s: DAY에 공개된 누적 결과는 이후 페이즈와 재동기화에서도 유지한다",
    (phase) => {
      const state = createState();
      state.phase = phase;
      state.dayVote = { day: 3, lassoedIds: [], votes: {}, timerShortened: false };

      const first = toPrivatePlayerState(state, "actor");
      const synced = toPrivatePlayerState(state, "actor");

      expect(first.independentKills).toEqual([previous, current]);
      expect(synced.independentKills).toEqual(first.independentKills);
      // 클라이언트 전송용 객체는 서버 내부 결과와 참조를 공유하지 않는다.
      first.independentKills.length = 0;
      expect(state.players.actor.independentKills).toEqual([previous, current]);
    },
  );

  it("DAY에 진입하지 않고 게임 종료되어도 당일 결과를 제공한다", () => {
    const state = createState();
    state.phase = "GAME_OVER";
    state.dayVote = null;

    expect(toPrivatePlayerState(state, "actor").independentKills).toEqual([
      previous,
      current,
    ]);
  });

  it.each(["사망", "감염"])("%s 이후에도 이미 획득한 결과를 제공한다", (condition) => {
    const state = createState();
    state.phase = "DAY";
    state.dayVote = { day: 3, lassoedIds: [], votes: {}, timerShortened: false };
    if (condition === "사망") state.players.actor.alive = false;
    else {
      state.players.actor.team = "WEREWOLF";
      state.players.actor.role = null;
      state.players.actor.ability = null;
    }

    expect(toPrivatePlayerState(state, "actor").independentKills).toEqual([
      previous,
      current,
    ]);
  });

  it.each([false, true])("블라인드=%s: 본인에게만 새 필드로 결과를 제공한다", (blind) => {
    const state = createState();
    state.phase = "DAY";
    state.dayVote = { day: 3, lassoedIds: [], votes: {}, timerShortened: false };
    state.settings.modes.blind = blind;

    const personal = toPrivatePlayerState(state, "actor");
    expect(personal.independentKills).toEqual([previous, current]);
    expect(personal).not.toHaveProperty("assassinations");
    expect(toPrivatePlayerState(state, "observer").independentKills).toEqual([]);
    const publicState = toPublicGameState(state);
    expect(publicState).not.toHaveProperty("independentKills");
    for (const player of publicState.players) {
      expect(player).not.toHaveProperty("independentKills");
    }
  });

  it("새 플레이어는 비어 있는 처치 기록으로 초기화한다", () => {
    expect(createLobbyPlayer("new", "new").independentKills).toEqual([]);
  });
});
