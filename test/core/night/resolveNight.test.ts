import { describe, expect, it } from "vitest";
import { resolveNight } from "../../../src/games/core/night/night-ability/resolve-night.js";
import {
  createLobbyPlayer,
  createLobbyState,
} from "../../../src/http/services/room-defaults.js";
import type {
  AbilityState,
  GameState,
  NightAction,
  NightState,
  PlayerState,
  RoleId,
  WizardGuess,
} from "../../../src/types/game.js";

const abilities = {
  DOCTOR: { role: "DOCTOR", lastHealTargetId: null, lastHealDay: null },
  GUARD: { role: "GUARD" },
  DETECTIVE: { role: "DETECTIVE" },
  HUNTER: { role: "HUNTER" },
  DICTATOR: { role: "DICTATOR", used: false },
  WITCH: { role: "WITCH", healPotionUsed: false, deathPotionUsed: false },
  BLACK_WOLF: { role: "BLACK_WOLF", used: false },
  GRAY_WOLF: { role: "GRAY_WOLF", lastUsedDay: null },
  ANESTHETIST: {
    role: "ANESTHETIST",
    lastSedateTargetId: null,
    lastSedateDay: null,
  },
  GRAVEKEEPER: { role: "GRAVEKEEPER" },
  AGITATOR: { role: "AGITATOR" },
  INFORMANT: { role: "INFORMANT", used: false },
  ENGINEER: { role: "ENGINEER" },
  COWBOY: { role: "COWBOY", lastUsedDay: null },
  WHITE_WOLF: { role: "WHITE_WOLF", lastUsedDay: null },
  WIZARD: { role: "WIZARD" },
  ASSASSIN: { role: "ASSASSIN" },
} satisfies Record<RoleId, AbilityState>;

function player(
  id: string,
  role: RoleId | null = null,
  overrides: Partial<PlayerState> = {},
): PlayerState {
  const team =
    role === "BLACK_WOLF" || role === "GRAY_WOLF"
      ? "WEREWOLF"
      : role === "WHITE_WOLF" || role === "WIZARD" || role === "ASSASSIN"
        ? "INDEPENDENT"
        : "CITIZEN";
  return {
    ...createLobbyPlayer(id, id),
    role,
    originalRole: role,
    team,
    originalTeam: team,
    ability: role ? structuredClone(abilities[role]) : null,
    ...overrides,
  };
}

// 기본 일차는 하얀 늑대도 능력을 사용할 수 있는 3일차다.
function createState(
  players: PlayerState[] = [player("target")],
  actions: Record<string, NightAction> = {},
  wolfTargetId: string | null = null,
): GameState & { night: NightState } {
  const wolf = player("wolf", null, { team: "WEREWOLF" });
  const allPlayers = [wolf, ...players];
  return {
    ...createLobbyState("room", "code", wolf),
    phase: "NIGHT_ABILITY",
    day: 3,
    players: Object.fromEntries(allPlayers.map((p) => [p.id, p])),
    seatOrder: allPlayers.map((p) => p.id),
    night: {
      day: 3,
      sedatedIds: [],
      detectiveCases: [],
      wolfVote: {
        initialWolfIds: ["wolf"],
        votes: {},
        proposals: {},
        chat: [],
        resolvedTargetId: wolfTargetId,
        resolved: true,
      },
      ability: { actions },
    },
  };
}

function attackState() {
  return createState(
    [
      player("target", "GUARD"),
      player("wizard", "WIZARD"),
      player("witch", "WITCH"),
      player("assassin", "ASSASSIN"),
      player("white", "WHITE_WOLF"),
      player("detective", "DETECTIVE"),
    ],
    {
      // 의도적으로 공격 우선순위의 역순으로 입력한다.
      wizard: {
        type: "WIZARD_GUESS",
        targetId: "target",
        guess: { kind: "TEAM", team: "CITIZEN" },
      },
      witch: { type: "WITCH_DEATH_POTION", targetId: "target" },
      assassin: { type: "ASSASSIN_KILL", targetId: "target" },
      white: { type: "WHITE_WOLF_KILL", targetId: "target" },
      detective: { type: "DETECTIVE_WATCH", targetId: "target" },
    },
    "target",
  );
}

function addDoctor(state: ReturnType<typeof createState>, targetId: string) {
  state.players.doctor = player("doctor", "DOCTOR");
  state.night.ability.actions.doctor = { type: "DOCTOR_HEAL", targetId };
}

function addHealingPotion(state: ReturnType<typeof createState>) {
  state.players.healer = player("healer", "WITCH");
  state.night.ability.actions.healer = { type: "WITCH_HEAL_POTION" };
}

describe("resolveNight", () => {
  describe("실행 조건과 입력 검증", () => {
    it.each(["밤 없음", "일차 불일치", "투표 미완료", "이미 처리됨"])(
      "%s이면 상태를 변경하지 않는다",
      (condition) => {
        const state: GameState = createState();
        if (condition === "밤 없음") state.night = null;
        if (condition === "일차 불일치" && state.night) state.night.day = 2;
        if (condition === "투표 미완료" && state.night)
          state.night.wolfVote.resolved = false;
        if (condition === "이미 처리됨")
          state.lastNightResult = {
            day: 3,
            deaths: [],
            protectedId: null,
            healedIds: [],
          };
        const before = structuredClone(state);

        resolveNight(state);

        expect(state).toEqual(before);
      },
    );

    it("같은 밤을 다시 처리해도 사망과 능력 효과를 중복 적용하지 않는다", () => {
      const state = attackState();
      resolveNight(state);
      const before = structuredClone(state);

      resolveNight(state);

      expect(state).toEqual(before);
    });

    it.each([
      "사망자",
      "마취 대상",
      "능력 없음",
      "직업 불일치",
      "사용 완료",
      "존재하지 않는 대상",
      "사망한 대상",
      "잘못된 형식",
      "미제출",
    ])("%s의 입력은 null로 무효화한다", (condition) => {
      const state = createState(
        [player("actor", "INFORMANT"), player("target")],
        { actor: { type: "INFORMANT_REVEAL", targetId: "target" } },
      );
      const actor = state.players.actor;
      switch (condition) {
        case "사망자":
          actor.alive = false;
          break;
        case "마취 대상":
          state.night.sedatedIds = ["actor"];
          break;
        case "능력 없음":
          actor.ability = null;
          break;
        case "직업 불일치":
          actor.role = "GUARD";
          break;
        case "사용 완료":
          actor.ability = { role: "INFORMANT", used: true };
          break;
        case "존재하지 않는 대상":
          delete state.players.target;
          break;
        case "사망한 대상":
          state.players.target.alive = false;
          break;
        case "잘못된 형식":
          Object.assign(state.night.ability.actions, {
            actor: { type: "UNKNOWN" },
          });
          break;
        case "미제출":
          delete state.night.ability.actions.actor;
          break;
      }

      resolveNight(state);

      expect(state.night.ability.actions.actor).toBeNull();
      expect(state.pendingDayEffects.informantReveals).toEqual([]);
    });

    it("공격이 없는 밤도 결과를 저장하고 이전 감염 표시를 초기화한다", () => {
      const state = createState([
        player("target", null, { lastNightInfected: true }),
      ]);
      state.pendingDayEffects.wizardShieldNotice = true;

      resolveNight(state);

      expect(state.players.target.lastNightInfected).toBe(false);
      expect(state.pendingDayEffects.wizardShieldNotice).toBe(false);
      expect(state.lastNightResult).toEqual({
        day: 3,
        deaths: [],
        protectedId: null,
        healedIds: [],
      });
    });
  });

  describe("공격과 사망 확정", () => {
    it.each([
      [[], "WOLF_ATTACK"],
      [["wolf"], "WHITE_WOLF_ATTACK"],
      [["wolf", "white"], "ASSASSIN_ATTACK"],
      [["wolf", "white", "assassin"], "DEATH_POTION"],
      [["wolf", "white", "assassin", "witch"], "WIZARD_GUESS"],
    ] as const)("공격 제거 %j: 대표 사망 원인은 %s", (removed, cause) => {
      const state = attackState();
      for (const id of removed) {
        if (id === "wolf") state.night.wolfVote.resolvedTargetId = null;
        else delete state.night.ability.actions[id];
      }

      resolveNight(state);

      const record = {
        playerId: "target",
        cause,
        day: 3,
        phase: "NIGHT_ABILITY",
        teamAtDeath: "CITIZEN",
        roleAtDeath: "GUARD",
      };
      expect(state.players.target.alive).toBe(false);
      expect(state.players.target.death).toEqual(record);
      expect(state.deaths).toEqual([record]);
      expect(state.lastNightResult?.deaths).toEqual([record]);
    });

    it.each([null, "missing", "dead"])(
      "늑대 대상이 %s이면 공격하지 않는다",
      (targetId) => {
        const state = createState(
          [player("dead", null, { alive: false })],
          {},
          targetId,
        );

        resolveNight(state);

        expect(state.deaths).toEqual([]);
      },
    );

    it("하얀 늑대와 마녀의 사용 이력을 갱신한다", () => {
      const state = attackState();
      resolveNight(state);
      expect(state.players.white.ability).toEqual({
        role: "WHITE_WOLF",
        lastUsedDay: 3,
      });
      expect(state.players.witch.ability).toEqual({
        role: "WITCH",
        healPotionUsed: false,
        deathPotionUsed: true,
      });
    });

    it("동시에 사망한 암살자도 암살하고 사망 당시 직업을 기록한다", () => {
      const state = attackState();
      state.night.wolfVote.resolvedTargetId = "assassin";

      resolveNight(state);

      expect(state.players.assassin.alive).toBe(false);
      expect(state.players.assassin.independentKills).toEqual([
        { day: 3, targetId: "target", team: "CITIZEN", role: "GUARD" },
      ]);
    });

    it("시장이자 사냥꾼의 사망 시 시장 승계와 사냥꾼 처리를 예약한다", () => {
      const state = createState([player("target", "HUNTER")], {}, "target");
      state.mayorId = "target";

      resolveNight(state);

      expect(state.mayorId).toBeNull();
      expect(state.pendingMayorId).toBe("target");
      expect(state.pendingHunterIds).toEqual(["target"]);
    });

    it("이미 대기 중인 사냥꾼을 중복 추가하지 않는다", () => {
      const state = createState([player("target", "HUNTER")], {}, "target");
      state.pendingHunterIds = ["target"];
      resolveNight(state);
      expect(state.pendingHunterIds).toEqual(["target"]);
    });
  });

  describe("보호와 회복", () => {
    it("의사 치료는 동일 대상의 모든 공격과 독립 진영 처치·탐정 기록을 막는다", () => {
      const state = attackState();
      addDoctor(state, "target");
      state.mayorId = "target";

      resolveNight(state);

      expect(state.players.target.alive).toBe(true);
      expect(state.players.doctor.ability).toEqual({
        role: "DOCTOR",
        lastHealTargetId: "target",
        lastHealDay: 3,
      });
      expect(state.lastNightResult).toEqual({
        day: 3,
        deaths: [],
        protectedId: "target",
        healedIds: [],
      });
      for (const id of ["white", "assassin", "wizard"]) {
        expect(state.players[id].independentKills).toEqual([]);
      }
      expect(state.night.detectiveCases).toEqual([]);
      expect(state.mayorId).toBe("target");
      expect(state.pendingMayorId).toBeNull();
    });

    it("피격되지 않은 치료 대상은 결과의 protectedId에 남기지 않는다", () => {
      const state = createState();
      addDoctor(state, "target");
      resolveNight(state);
      expect(state.lastNightResult?.protectedId).toBeNull();
      expect(state.players.doctor.ability).toMatchObject({
        lastHealTargetId: "target",
        lastHealDay: 3,
      });
    });

    it("전날과 같은 대상에 대한 의사 치료는 무효다", () => {
      const state = createState([], {}, "doctor");
      addDoctor(state, "doctor");
      state.players.doctor.ability = {
        role: "DOCTOR",
        lastHealTargetId: "doctor",
        lastHealDay: 2,
      };
      resolveNight(state);
      expect(state.night.ability.actions.doctor).toBeNull();
      expect(state.players.doctor.alive).toBe(false);
    });

    it("회복 물약은 여러 대상의 모든 사망을 취소하고 중복 없이 치료 결과를 남긴다", () => {
      const state = attackState();
      state.night.ability.actions.assassin = {
        type: "ASSASSIN_KILL",
        targetId: "white",
      };
      addHealingPotion(state);
      state.mayorId = "target";

      resolveNight(state);

      expect(state.deaths).toEqual([]);
      expect(state.lastNightResult?.healedIds).toEqual(["target", "white"]);
      expect(
        Object.values(state.players).every((p) => p.alive && p.death === null),
      ).toBe(true);
      expect(state.players.healer.ability).toEqual({
        role: "WITCH",
        healPotionUsed: true,
        deathPotionUsed: false,
      });
      for (const id of ["white", "assassin", "wizard"]) {
        expect(state.players[id].independentKills).toEqual([]);
      }
      expect(state.night.detectiveCases).toEqual([]);
      expect(state.mayorId).toBe("target");
    });

    it.each(["wolf", "white", "assassin", "witch"])(
      "마법사 자기 보호는 %s 공격을 막고 공지한다",
      (attacker) => {
        const state = attackState();
        state.night.ability.actions = { wizard: { type: "WIZARD_PROTECT" } };
        state.night.wolfVote.resolvedTargetId =
          attacker === "wolf" ? "wizard" : null;
        if (attacker !== "wolf") {
          const type =
            attacker === "white"
              ? "WHITE_WOLF_KILL"
              : attacker === "assassin"
                ? "ASSASSIN_KILL"
                : "WITCH_DEATH_POTION";
          state.night.ability.actions[attacker] = { type, targetId: "wizard" };
        }

        resolveNight(state);

        expect(state.players.wizard.alive).toBe(true);
        expect(state.deaths).toEqual([]);
        expect(state.pendingDayEffects.wizardShieldNotice).toBe(true);
        for (const id of ["white", "assassin", "wizard"]) {
          expect(state.players[id].independentKills).toEqual([]);
        }
      },
    );

    it.each(["공격 없음", "의사 치료", "회복 물약"])(
      "%s이면 마법사 보호 공지를 숨긴다",
      (condition) => {
        const state = createState(
          [player("wizard", "WIZARD")],
          { wizard: { type: "WIZARD_PROTECT" } },
          condition === "공격 없음" ? null : "wizard",
        );
        if (condition === "의사 치료") addDoctor(state, "wizard");
        if (condition === "회복 물약") addHealingPotion(state);

        resolveNight(state);

        expect(state.pendingDayEffects.wizardShieldNotice).toBe(false);
        expect(state.lastNightResult?.healedIds).toEqual(
          condition === "회복 물약" ? ["wizard"] : [],
        );
      },
    );
  });

  describe("독립 진영 능력 처치 정보", () => {
    const attackers = [
      {
        role: "WHITE_WOLF",
        action: { type: "WHITE_WOLF_KILL", targetId: "target" },
      },
      {
        role: "ASSASSIN",
        action: { type: "ASSASSIN_KILL", targetId: "target" },
      },
      {
        role: "WIZARD",
        action: {
          type: "WIZARD_GUESS",
          targetId: "target",
          guess: { kind: "TEAM", team: "CITIZEN" },
        },
      },
    ] satisfies Array<{ role: RoleId; action: NonNullable<NightAction> }>;

    it.each(attackers)("$role: 같은 밤 사망해도 처치 정보를 기록한다", ({ role, action }) => {
      const state = createState(
        [player("actor", role), player("target", "GUARD")],
        { actor: action },
        "actor",
      );

      resolveNight(state);

      expect(state.players.actor.alive).toBe(false);
      expect(state.players.actor.independentKills).toEqual([
        { day: 3, targetId: "target", team: "CITIZEN", role: "GUARD" },
      ]);
      expect(state.players.wolf.independentKills).toEqual([]);
    });

    it.each(attackers)("$role: 마취되면 결과를 생성하지 않는다", ({ role, action }) => {
      const state = createState(
        [player("actor", role), player("target")],
        { actor: action },
        "target",
      );
      state.night.sedatedIds = ["actor"];

      resolveNight(state);

      expect(state.players.target.alive).toBe(false);
      expect(state.players.actor.independentKills).toEqual([]);
    });

    it("하얀 늑대는 늑대 투표에 참여해도 본인 능력을 쓰지 않으면 정보를 받지 않는다", () => {
      const state = createState(
        [player("white", "WHITE_WOLF"), player("target")],
        {},
        "target",
      );
      state.night.wolfVote.initialWolfIds = ["wolf", "white"];
      state.night.wolfVote.votes.white = "target";

      resolveNight(state);

      expect(state.players.target.alive).toBe(false);
      expect(state.players.white.independentKills).toEqual([]);
    });

    it("마법사 보호에 본인 공격이 막히면 다른 원인으로 사망해도 결과를 받지 않는다", () => {
      const state = createState(
        [
          player("white", "WHITE_WOLF"),
          player("assassin", "ASSASSIN"),
          player("target", "WIZARD"),
          player("wizard", "WIZARD"),
        ],
        {
          white: { type: "WHITE_WOLF_KILL", targetId: "target" },
          assassin: { type: "ASSASSIN_KILL", targetId: "target" },
          target: { type: "WIZARD_PROTECT" },
          wizard: {
            type: "WIZARD_GUESS",
            targetId: "target",
            guess: { kind: "ROLE", role: "WIZARD" },
          },
        },
      );

      resolveNight(state);

      expect(state.players.target.alive).toBe(false);
      expect(state.players.white.independentKills).toEqual([]);
      expect(state.players.assassin.independentKills).toEqual([]);
      expect(state.players.wizard.independentKills).toEqual([
        { day: 3, targetId: "target", team: "INDEPENDENT", role: "WIZARD" },
      ]);
    });

    it("감염된 직업 없는 대상은 사망 당시 늑대 진영과 null 직업을 기록한다", () => {
      const state = createState(
        [
          player("assassin", "ASSASSIN"),
          player("target", null, { team: "WEREWOLF", originalRole: "GUARD" }),
        ],
        { assassin: { type: "ASSASSIN_KILL", targetId: "target" } },
      );

      resolveNight(state);

      expect(state.players.assassin.independentKills).toEqual([
        { day: 3, targetId: "target", team: "WEREWOLF", role: null },
      ]);
    });

    it("능력 사용자가 같은 밤 감염되어 직업을 잃어도 결과를 유지한다", () => {
      const state = createState(
        [
          player("black", "BLACK_WOLF"),
          player("white", "WHITE_WOLF"),
          player("target", "GUARD"),
        ],
        {
          black: { type: "BLACK_WOLF_INFECT" },
          white: { type: "WHITE_WOLF_KILL", targetId: "target" },
        },
        "white",
      );

      resolveNight(state);

      expect(state.players.white).toMatchObject({
        alive: true,
        team: "WEREWOLF",
        role: null,
      });
      expect(state.players.white.independentKills).toEqual([
        { day: 3, targetId: "target", team: "CITIZEN", role: "GUARD" },
      ]);
    });
  });

  describe("마법사 추측", () => {
    it.each<{ guess: WizardGuess; success: boolean; shield: boolean }>([
      {
        guess: { kind: "TEAM", team: "CITIZEN" },
        success: true,
        shield: false,
      },
      { guess: { kind: "ROLE", role: "GUARD" }, success: true, shield: true },
      {
        guess: { kind: "TEAM", team: "WEREWOLF" },
        success: false,
        shield: false,
      },
      {
        guess: { kind: "ROLE", role: "DOCTOR" },
        success: false,
        shield: false,
      },
    ])(
      "$guess: 성공=$success, 자기 보호=$shield",
      ({ guess, success, shield }) => {
        const state = createState(
          [player("wizard", "WIZARD"), player("target", "GUARD")],
          {
            wizard: { type: "WIZARD_GUESS", targetId: "target", guess },
          },
          "wizard",
        );

        resolveNight(state);

        expect(state.players.target.alive).toBe(!success);
        expect(state.players.wizard.alive).toBe(shield);
        expect(state.pendingDayEffects.wizardShieldNotice).toBe(shield);
        expect(state.players.wizard.independentKills).toEqual(
          success
            ? [{ day: 3, targetId: "target", team: "CITIZEN", role: "GUARD" }]
            : [],
        );
        if (success)
          expect(state.players.target.death?.cause).toBe("WIZARD_GUESS");
      },
    );

    it.each([false, true])(
      "추측 실패의 역공도 회복 물약 적용 대상이다: %s",
      (heal) => {
        const state = createState(
          [player("wizard", "WIZARD"), player("target")],
          {
            wizard: {
              type: "WIZARD_GUESS",
              targetId: "target",
              guess: { kind: "TEAM", team: "WEREWOLF" },
            },
          },
        );
        if (heal) addHealingPotion(state);
        resolveNight(state);
        expect(state.players.wizard.alive).toBe(heal);
        expect(state.players.wizard.death?.cause).toBe(
          heal ? undefined : "WIZARD_BACKFIRE",
        );
        expect(state.lastNightResult?.healedIds).toEqual(
          heal ? ["wizard"] : [],
        );
      },
    );

    it("다른 마법사의 추측 공격은 자기 보호로 막지 못한다", () => {
      const state = createState(
        [player("wizard", "WIZARD"), player("other", "WIZARD")],
        {
          wizard: { type: "WIZARD_PROTECT" },
          other: {
            type: "WIZARD_GUESS",
            targetId: "wizard",
            guess: { kind: "ROLE", role: "WIZARD" },
          },
        },
      );
      resolveNight(state);
      expect(state.players.wizard.death?.cause).toBe("WIZARD_GUESS");
      expect(state.pendingDayEffects.wizardShieldNotice).toBe(false);
    });
  });

  describe("감염과 동시 실행", () => {
    function infectedState(role: RoleId | null = "DOCTOR") {
      return createState(
        [player("black", "BLACK_WOLF"), player("target", role)],
        { black: { type: "BLACK_WOLF_INFECT" } },
        "target",
      );
    }

    it.each(["의사 치료", "회복 물약", "마법사 보호"])(
      "감염은 %s를 무시하며 시장직을 유지한다",
      (protection) => {
        const state = infectedState(
          protection === "마법사 보호" ? "WIZARD" : "DOCTOR",
        );
        state.mayorId = "target";
        if (protection === "의사 치료") addDoctor(state, "target");
        if (protection === "회복 물약") addHealingPotion(state);
        if (protection === "마법사 보호")
          state.night.ability.actions.target = { type: "WIZARD_PROTECT" };

        resolveNight(state);

        expect(state.players.target).toMatchObject({
          alive: true,
          team: "WEREWOLF",
          lastNightInfected: true,
        });
        expect(state.players.black.ability).toEqual({
          role: "BLACK_WOLF",
          used: true,
        });
        expect(state.pendingDayEffects.infectionNotice).toBe(true);
        expect(state.deaths).toEqual([]);
        expect(state.mayorId).toBe("target");
        expect(state.pendingMayorId).toBeNull();
      },
    );

    it.each(Object.keys(abilities) as RoleId[])(
      "감염된 %s의 직업·능력 유지 규칙을 적용한다",
      (role) => {
        const state = infectedState(role);
        const before = structuredClone(state.players.target);
        const retained = [
          "BLACK_WOLF",
          "GRAY_WOLF",
          "ANESTHETIST",
          "GRAVEKEEPER",
          "AGITATOR",
          "INFORMANT",
          "ENGINEER",
          "COWBOY",
        ].includes(role);

        resolveNight(state);

        expect(state.players.target.role).toBe(retained ? role : null);
        expect(state.players.target.ability).toEqual(
          retained ? before.ability : null,
        );
        expect(state.players.target.originalRole).toBe(role);
        expect(state.players.target.originalTeam).toBe(before.originalTeam);
      },
    );

    it("다른 공격으로 사망하면 감염하지 않지만 검은 늑대의 사용 횟수는 소모한다", () => {
      const state = infectedState();
      state.players.assassin = player("assassin", "ASSASSIN");
      state.night.ability.actions.assassin = {
        type: "ASSASSIN_KILL",
        targetId: "target",
      };

      resolveNight(state);

      expect(state.players.target).toMatchObject({
        alive: false,
        team: "CITIZEN",
        role: "DOCTOR",
        lastNightInfected: false,
      });
      expect(state.players.target.death?.cause).toBe("ASSASSIN_ATTACK");
      expect(state.pendingDayEffects.infectionNotice).toBe(false);
      expect(state.players.black.ability).toMatchObject({ used: true });
    });

    it("같은 밤 감염되어 능력을 잃는 의사도 제출한 치료를 실행한다", () => {
      const state = infectedState();
      state.players.assassin = player("assassin", "ASSASSIN");
      state.players.victim = player("victim");
      state.night.ability.actions.target = {
        type: "DOCTOR_HEAL",
        targetId: "victim",
      };
      state.night.ability.actions.assassin = {
        type: "ASSASSIN_KILL",
        targetId: "victim",
      };

      resolveNight(state);

      expect(state.players.target.ability).toBeNull();
      expect(state.players.victim.alive).toBe(true);
      expect(state.lastNightResult?.protectedId).toBe("victim");
    });

    it("마법사 추측은 감염 전 진영·직업으로 판정한다", () => {
      const state = infectedState("GUARD");
      state.players.wizard = player("wizard", "WIZARD");
      state.night.ability.actions.wizard = {
        type: "WIZARD_GUESS",
        targetId: "target",
        guess: { kind: "ROLE", role: "GUARD" },
      };
      addHealingPotion(state);

      resolveNight(state);

      expect(state.players.wizard.alive).toBe(true);
      expect(state.lastNightResult?.healedIds).toEqual(["target"]);
      expect(state.players.target).toMatchObject({
        team: "WEREWOLF",
        role: null,
      });
    });
  });

  describe("탐정과 다음 페이즈 효과", () => {
    it("대표 사망 원인 외의 모든 공격자도 중복 없이 탐정 사건에 보관한다", () => {
      const state = attackState();
      state.night.wolfVote.initialWolfIds = ["wolf", "white", "wolf"];

      resolveNight(state);

      expect(state.night.detectiveCases).toEqual([
        {
          detectiveId: "detective",
          targetId: "target",
          culpritIds: ["wolf", "white", "assassin", "witch", "wizard"],
          result: null,
        },
      ]);
      for (const id of ["white", "assassin", "wizard"]) {
        expect(state.players[id].independentKills).toEqual([
          { day: 3, targetId: "target", team: "CITIZEN", role: "GUARD" },
        ]);
      }
    });

    it("감염으로 생존한 대상은 탐정 사건에 포함하지 않는다", () => {
      const state = createState(
        [
          player("black", "BLACK_WOLF"),
          player("detective", "DETECTIVE"),
          player("target"),
        ],
        {
          black: { type: "BLACK_WOLF_INFECT" },
          detective: { type: "DETECTIVE_WATCH", targetId: "target" },
        },
        "target",
      );
      resolveNight(state);
      expect(state.night.detectiveCases).toEqual([]);
    });

    it("마취는 현재 밤의 공격을 취소하지 않고 다음 밤에 예약한다", () => {
      const state = createState(
        [
          player("sedator", "ANESTHETIST"),
          player("assassin", "ASSASSIN"),
          player("target"),
        ],
        {
          sedator: { type: "ANESTHETIST_SEDATE", targetId: "assassin" },
          assassin: { type: "ASSASSIN_KILL", targetId: "target" },
        },
      );
      resolveNight(state);
      expect(state.players.target.alive).toBe(false);
      expect(state.pendingNightEffects).toEqual({
        day: 4,
        sedatedIds: ["assassin"],
      });
      expect(state.players.sedator.ability).toEqual({
        role: "ANESTHETIST",
        lastSedateTargetId: "assassin",
        lastSedateDay: 3,
      });
    });

    it.each(["생존", "사망", "감염"])(
      "독재자 활성화 후 %s에 맞게 낮 사격을 예약한다",
      (outcome) => {
        const state = createState(
          [player("dictator", "DICTATOR"), player("black", "BLACK_WOLF")],
          { dictator: { type: "DICTATOR_ACTIVATE" } },
          outcome === "생존" ? null : "dictator",
        );
        if (outcome === "감염")
          state.night.ability.actions.black = { type: "BLACK_WOLF_INFECT" };
        resolveNight(state);
        expect(state.pendingDayEffects.dictatorId).toBe(
          outcome === "생존" ? "dictator" : null,
        );
        if (outcome !== "감염")
          expect(state.players.dictator.ability).toMatchObject({ used: true });
      },
    );

    it("선동 표를 누적하고 사망 대상의 표는 제거한다", () => {
      const state = createState(
        [player("agitator", "AGITATOR"), player("target"), player("dead")],
        { agitator: { type: "AGITATOR_AGITATE", targetId: "target" } },
        "dead",
      );
      state.pendingDayEffects.agitationVotes = { target: 2, dead: 1 };
      resolveNight(state);
      expect(state.pendingDayEffects.agitationVotes).toEqual({ target: 3 });
    });

    it.each(["감염", "사망"])(
      "밀고자는 %s 확정 후의 진영과 직업을 공개한다",
      (outcome) => {
        const state = createState(
          [
            player("informant", "INFORMANT"),
            player("black", "BLACK_WOLF"),
            player("target", "GUARD"),
          ],
          { informant: { type: "INFORMANT_REVEAL", targetId: "target" } },
          "target",
        );
        if (outcome === "감염")
          state.night.ability.actions.black = { type: "BLACK_WOLF_INFECT" };
        resolveNight(state);
        expect(state.pendingDayEffects.informantReveals).toEqual([
          {
            targetId: "target",
            team: outcome === "감염" ? "WEREWOLF" : "CITIZEN",
            role: outcome === "감염" ? null : "GUARD",
          },
        ]);
        expect(state.players.informant.ability).toMatchObject({ used: true });
      },
    );

    it.each([true, false])(
      "엔지니어는 유효한 능력 제출 여부를 감지한다: %s",
      (valid) => {
        const state = createState(
          [
            player("engineer", "ENGINEER"),
            player("doctor", "DOCTOR"),
            player("target"),
          ],
          {
            engineer: { type: "ENGINEER_INSTALL", targetId: "doctor" },
            doctor: { type: "DOCTOR_HEAL", targetId: "target" },
          },
          "doctor",
        );
        if (!valid) state.night.sedatedIds = ["doctor"];
        resolveNight(state);
        expect(state.players.doctor.alive).toBe(false);
        expect(state.pendingDayEffects.engineerDetections).toEqual([
          { targetId: "doctor", usedAbility: valid },
        ]);
      },
    );

    it("경비병·묘지기의 제출 시 조사를 다시 실행하지 않는다", () => {
      const state = createState(
        [
          player("guard", "GUARD"),
          player("grave", "GRAVEKEEPER"),
          player("target"),
          player("dead", null, { alive: false }),
        ],
        {
          guard: { type: "GUARD_INVESTIGATE", targetId: "target" },
          grave: { type: "GRAVEKEEPER_INVESTIGATE", targetId: "dead" },
        },
      );
      resolveNight(state);
      expect(state.night.ability.actions.guard).not.toBeNull();
      expect(state.night.ability.actions.grave).not.toBeNull();
      expect(state.players.guard.investigations).toEqual([]);
      expect(state.players.grave.investigations).toEqual([]);
      expect(state.deaths).toEqual([]);
    });
  });
});
