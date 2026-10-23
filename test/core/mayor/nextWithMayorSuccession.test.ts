import { describe, expect, it } from "vitest";
import { nextWithMayorSuccession } from "../../../src/games/core/mayor/succession.js";
import {
  createLobbyPlayer,
  createLobbyState,
} from "../../../src/http/services/room-defaults.js";
import type { GameState } from "../../../src/types/game.js";

function createState(): GameState {
  const previousMayor = createLobbyPlayer("previous-mayor", "이전 시장");
  previousMayor.alive = false;
  const survivor = createLobbyPlayer("survivor", "생존자");
  const anotherSurvivor = createLobbyPlayer("another-survivor", "다른 생존자");
  const players = [previousMayor, survivor, anotherSurvivor];

  return {
    ...createLobbyState("room", "code", previousMayor),
    phase: "VOTE_RESULT",
    pendingMayorId: previousMayor.id,
    players: Object.fromEntries(players.map((player) => [player.id, player])),
    seatOrder: players.map((player) => player.id),
  };
}

const skipCases: Array<{
  name: string;
  setup: (state: GameState) => void;
}> = [
  {
    name: "게임이 종료됨",
    setup: (state) => {
      state.gameOver = {
        winner: { team: "CITIZEN" },
        winnerIds: ["survivor"],
        endedAt: 1,
      };
    },
  },
  {
    name: "사냥꾼 사격이 대기 중임",
    setup: (state) => {
      state.pendingHunterIds = ["previous-mayor"];
    },
  },
  {
    name: "현재 시장이 존재함",
    setup: (state) => {
      state.mayorId = "survivor";
    },
  },
  {
    name: "승계를 기다리는 이전 시장이 없음",
    setup: (state) => {
      state.pendingMayorId = null;
    },
  },
  {
    name: "이전 시장이 플레이어 목록에 없음",
    setup: (state) => {
      state.pendingMayorId = "missing-player";
    },
  },
  {
    name: "이전 시장이 살아 있음",
    setup: (state) => {
      state.players["previous-mayor"].alive = true;
    },
  },
  {
    name: "생존자가 없음",
    setup: (state) => {
      for (const player of Object.values(state.players)) player.alive = false;
    },
  },
  {
    name: "이전 시장 ID가 상속 프로퍼티 이름임",
    setup: (state) => {
      state.pendingMayorId = "toString";
    },
  },
];

describe.each(["DAY", "WOLF_VOTE"] as const)(
  "nextWithMayorSuccession: 다음 페이즈 %s",
  (nextPhase) => {
    it("승계 정보를 초기화하고 시장 승계 페이즈를 반환한다", () => {
      const state = createState();
      const before = structuredClone(state);

      const result = nextWithMayorSuccession(state, nextPhase);

      expect(result).toBe("MAYOR_SUCCESSION");
      expect(state).toEqual({
        ...before,
        mayorSuccession: {
          previousMayorId: "previous-mayor",
          targetId: null,
          submitted: false,
          nextPhase,
        },
      });
    });

    it.each(skipCases)(
      "$name: 승계를 생략하고 상태를 유지한다",
      ({ setup }) => {
        const state = createState();
        // 생략 시 기존 승계 정보도 변경하지 않아야 한다.
        state.mayorSuccession = {
          previousMayorId: "older-mayor",
          targetId: "survivor",
          submitted: true,
          nextPhase: nextPhase === "DAY" ? "WOLF_VOTE" : "DAY",
        };
        setup(state);
        const before = structuredClone(state);

        expect(nextWithMayorSuccession(state, nextPhase)).toBe(nextPhase);
        expect(state).toEqual(before);
      },
    );

    it("이전 승계 정보가 남아 있으면 새로운 승계 정보로 초기화한다", () => {
      const state = createState();
      state.mayorSuccession = {
        previousMayorId: "older-mayor",
        targetId: "previous-mayor",
        submitted: true,
        nextPhase: nextPhase === "DAY" ? "WOLF_VOTE" : "DAY",
      };
      const before = structuredClone(state);

      expect(nextWithMayorSuccession(state, nextPhase)).toBe(
        "MAYOR_SUCCESSION",
      );
      expect(state).toEqual({
        ...before,
        mayorSuccession: {
          previousMayorId: "previous-mayor",
          targetId: null,
          submitted: false,
          nextPhase,
        },
      });
    });
  },
);
