import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveDetectiveResults } from "../../../src/games/core/day/detective.js";
import {
  createLobbyPlayer,
  createLobbyState,
} from "../../../src/http/services/room-defaults.js";
import type {
  DetectiveCase,
  GameState,
  PlayerState,
} from "../../../src/types/game.js";

const { randomInt } = vi.hoisted(() => ({
  randomInt: vi.fn<(max: number) => number>(),
}));

vi.mock("node:crypto", () => ({ randomInt }));

function createPlayer(
  id: string,
  overrides: Partial<PlayerState> = {},
): PlayerState {
  return { ...createLobbyPlayer(id, id), ...overrides };
}

function createCase(overrides: Partial<DetectiveCase> = {}): DetectiveCase {
  return {
    detectiveId: "detective",
    targetId: "target",
    culpritIds: ["culprit"],
    result: null,
    ...overrides,
  };
}

function createState(
  cases: DetectiveCase[] = [createCase()],
  players: PlayerState[] = [
    createPlayer("detective", { role: "DETECTIVE" }),
    createPlayer("target", { alive: false }),
    createPlayer("culprit"),
    createPlayer("bystander"),
  ],
): GameState {
  const host = players[0];
  return {
    ...createLobbyState("room", "code", host),
    phase: "DAY",
    day: 3,
    players: Object.fromEntries(players.map((player) => [player.id, player])),
    seatOrder: players.map((player) => player.id),
    night: {
      day: 3,
      sedatedIds: [],
      detectiveCases: cases,
      wolfVote: {
        initialWolfIds: [],
        votes: {},
        proposals: {},
        chat: [],
        resolvedTargetId: null,
        resolved: true,
      },
      ability: { actions: {} },
    },
  };
}

describe("resolveDetectiveResults", () => {
  beforeEach(() => {
    randomInt.mockReset();
    randomInt.mockReturnValue(0);
  });

  it("밤 상태가 없으면 상태를 변경하거나 추첨하지 않는다", () => {
    const state = createState();
    state.night = null;
    const before = structuredClone(state);

    resolveDetectiveResults(state);

    expect(state).toEqual(before);
    expect(randomInt).not.toHaveBeenCalled();
  });

  it.each([2, 4])("밤 일차가 현재 일차와 다르면 처리하지 않는다: %i", (day) => {
    const investigation = createCase();
    const state = createState([investigation]);
    state.day = day;
    const before = structuredClone(state);

    resolveDetectiveResults(state);

    expect(state).toEqual(before);
    expect(randomInt).not.toHaveBeenCalled();
  });

  it("조사 사건이 없으면 추첨하지 않는다", () => {
    resolveDetectiveResults(createState([]));

    expect(randomInt).not.toHaveBeenCalled();
  });

  it.each([
    { name: "탐정이 없음", players: [] },
    {
      name: "탐정이 사망함",
      players: [createPlayer("detective", { role: "DETECTIVE", alive: false })],
    },
    {
      name: "탐정이 직업을 잃음",
      players: [createPlayer("detective", { role: null })],
    },
    {
      name: "다른 직업임",
      players: [createPlayer("detective", { role: "GUARD" })],
    },
  ])("$name: 결과를 생성하지 않는다", ({ players }) => {
    const investigation = createCase();
    const state = createState([investigation]);
    state.players = Object.fromEntries(
      players.map((player) => [player.id, player]),
    );
    const before = structuredClone(state);

    resolveDetectiveResults(state);

    expect(state).toEqual(before);
    expect(randomInt).not.toHaveBeenCalled();
  });

  it("범인 후보가 없으면 결과를 생성하거나 추첨하지 않는다", () => {
    const investigation = createCase({ culpritIds: [] });
    const state = createState([investigation]);
    const before = structuredClone(state);

    resolveDetectiveResults(state);

    expect(state).toEqual(before);
    expect(randomInt).not.toHaveBeenCalled();
  });

  it("기존 결과가 있으면 동일 객체를 유지하고 다시 추첨하지 않는다", () => {
    const result = {
      detectiveId: "detective",
      day: 3,
      targetId: "target",
      suspectIds: ["culprit"],
    };
    const investigation = createCase({ result });

    resolveDetectiveResults(createState([investigation]));

    expect(investigation.result).toBe(result);
    expect(randomInt).not.toHaveBeenCalled();
  });

  it.each([0, 1])("범인 후보의 추첨 인덱스를 반영한다: %i", (index) => {
    const culpritIds = ["culprit", "second-culprit"];
    const investigation = createCase({ culpritIds });
    const state = createState([investigation]);
    state.players["second-culprit"] = createPlayer("second-culprit");
    randomInt.mockReturnValueOnce(index);

    resolveDetectiveResults(state);

    expect(investigation.result).toEqual({
      detectiveId: "detective",
      day: 3,
      targetId: "target",
      suspectIds: [culpritIds[index], index === 0 ? "bystander" : "culprit"],
    });
    expect(randomInt.mock.calls).toEqual([[2], [2], [2]]);
  });

  it.each([0, 1])(
    "생존한 추가 용의자 후보의 추첨 인덱스를 반영한다: %i",
    (index) => {
      const investigation = createCase();
      const state = createState([investigation]);
      state.players["second-bystander"] = createPlayer("second-bystander");
      state.players.dead = createPlayer("dead", { alive: false });
      randomInt
        .mockReturnValueOnce(0)
        .mockReturnValueOnce(index)
        .mockReturnValueOnce(0);

      resolveDetectiveResults(state);

      expect(investigation.result?.suspectIds).toEqual([
        "culprit",
        ["bystander", "second-bystander"][index],
      ]);
      expect(randomInt.mock.calls).toEqual([[1], [2], [2]]);
    },
  );

  it.each([
    { flip: 0, expected: ["culprit", "bystander"] },
    { flip: 1, expected: ["bystander", "culprit"] },
  ])(
    "순서 추첨 결과 $flip에 따라 용의자 순서를 정한다",
    ({ flip, expected }) => {
      const investigation = createCase();
      randomInt
        .mockReturnValueOnce(0)
        .mockReturnValueOnce(0)
        .mockReturnValueOnce(flip);

      resolveDetectiveResults(createState([investigation]));

      expect(investigation.result).toEqual({
        detectiveId: "detective",
        day: 3,
        targetId: "target",
        suspectIds: expected,
      });
      expect(randomInt.mock.calls).toEqual([[1], [1], [2]]);
    },
  );

  it("사망한 범인도 첫 번째 용의자로 선택할 수 있다", () => {
    const investigation = createCase();
    const state = createState([investigation]);
    state.players.culprit.alive = false;

    resolveDetectiveResults(state);

    expect(investigation.result?.suspectIds).toEqual(["culprit", "bystander"]);
  });

  it("다른 범인 후보도 두 번째 용의자로 선택할 수 있다", () => {
    const investigation = createCase({ culpritIds: ["culprit", "bystander"] });

    resolveDetectiveResults(createState([investigation]));

    expect(investigation.result?.suspectIds).toEqual(["culprit", "bystander"]);
    expect(randomInt.mock.calls).toEqual([[2], [1], [2]]);
  });

  it.each([true, false])(
    "추가 후보가 없으면 범인 한 명만 표시한다 (범인 생존: %s)",
    (alive) => {
      const investigation = createCase();
      const state = createState([investigation]);
      state.players.bystander.alive = false;
      state.players.culprit.alive = alive;

      resolveDetectiveResults(state);

      expect(investigation.result).toEqual({
        detectiveId: "detective",
        day: 3,
        targetId: "target",
        suspectIds: ["culprit"],
      });
      expect(randomInt.mock.calls).toEqual([[1]]);
    },
  );

  it("반복 호출 시 생성된 결과를 유지하고 추가 추첨하지 않는다", () => {
    const investigation = createCase();
    const state = createState([investigation]);
    resolveDetectiveResults(state);
    const result = investigation.result;
    const snapshot = structuredClone(state);
    randomInt.mockClear();

    resolveDetectiveResults(state);

    expect(investigation.result).toBe(result);
    expect(state).toEqual(snapshot);
    expect(randomInt).not.toHaveBeenCalled();
  });

  it("무효 사건을 건너뛰고 여러 탐정의 사건을 독립적으로 추첨한다", () => {
    const skipped = createCase({ detectiveId: "missing" });
    const first = createCase();
    const second = createCase({
      detectiveId: "second-detective",
      targetId: "second-target",
    });
    const state = createState([skipped, first, second]);
    state.players["second-detective"] = createPlayer("second-detective", {
      role: "DETECTIVE",
    });
    randomInt
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(1);

    resolveDetectiveResults(state);

    expect(skipped.result).toBeNull();
    expect(first.result).toEqual({
      detectiveId: "detective",
      day: 3,
      targetId: "target",
      suspectIds: ["culprit", "bystander"],
    });
    expect(second.result).toEqual({
      detectiveId: "second-detective",
      day: 3,
      targetId: "second-target",
      suspectIds: ["detective", "culprit"],
    });
    expect(first.result).not.toBe(second.result);
    expect(randomInt.mock.calls).toEqual([[1], [2], [2], [1], [2], [2]]);
  });
});
