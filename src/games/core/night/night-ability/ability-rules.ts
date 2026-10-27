import type {
  GameState,
  NightAction,
  PlayerState,
  RoleId,
} from "../../../../types/game.js";

const roles: readonly RoleId[] = [
  "DOCTOR",
  "GUARD",
  "DETECTIVE",
  "HUNTER",
  "DICTATOR",
  "WITCH",
  "BLACK_WOLF",
  "GRAY_WOLF",
  "ANESTHETIST",
  "GRAVEKEEPER",
  "AGITATOR",
  "INFORMANT",
  "ENGINEER",
  "COWBOY",
  "WHITE_WOLF",
  "WIZARD",
  "ASSASSIN",
];

/** 소켓 입력은 타입 선언과 별개로 런타임에도 검증한다. */
export function isNightAction(value: unknown): value is NightAction {
  if (value === null) return true;
  if (typeof value !== "object" || Array.isArray(value)) return false;
  const action = value as Record<string, unknown>;

  switch (action.type) {
    case "DICTATOR_ACTIVATE":
    case "WITCH_HEAL_POTION":
    case "BLACK_WOLF_INFECT":
    case "GRAY_WOLF_HIDE":
    case "WIZARD_PROTECT":
      return true;
    case "DOCTOR_HEAL":
    case "DETECTIVE_WATCH":
    case "GUARD_INVESTIGATE":
    case "WITCH_DEATH_POTION":
    case "ANESTHETIST_SEDATE":
    case "GRAVEKEEPER_INVESTIGATE":
    case "AGITATOR_AGITATE":
    case "INFORMANT_REVEAL":
    case "ENGINEER_INSTALL":
    case "COWBOY_LASSO":
    case "WHITE_WOLF_KILL":
    case "ASSASSIN_KILL":
      return typeof action.targetId === "string";
    case "WIZARD_GUESS": {
      if (
        typeof action.targetId !== "string" ||
        !action.guess ||
        typeof action.guess !== "object" ||
        Array.isArray(action.guess)
      )
        return false;
      const guess = action.guess as Record<string, unknown>;

      return (
        (guess.kind === "TEAM" &&
          ["CITIZEN", "WEREWOLF", "INDEPENDENT"].includes(
            guess.team as string,
          )) ||
        (guess.kind === "ROLE" && roles.includes(guess.role as RoleId))
      );
    }
    default:
      return false;
  }
}

/** 유효한 선택지가 없는 플레이어는 조기 종료 대기 대상에서 제외한다. */
export function getAvailableNightActions(
  state: GameState,
  player: PlayerState,
): NonNullable<NightAction>[] {
  const night = state.night;
  const ability = player.ability;

  if (
    !night ||
    !player.alive ||
    night.sedatedIds.includes(player.id) ||
    !ability ||
    player.role !== ability.role
  )
    return [];

  const living = Object.values(state.players).filter((target) => target.alive);
  const others = living.filter((target) => target.id !== player.id);

  switch (ability.role) {
    case "DOCTOR":
      return living
        .filter(
          (target) =>
            ability.lastHealDay !== state.day - 1 ||
            ability.lastHealTargetId !== target.id,
        )
        .map((target) => ({ type: "DOCTOR_HEAL", targetId: target.id }));
    case "GUARD":
      return others.map((target) => ({
        type: "GUARD_INVESTIGATE",
        targetId: target.id,
      }));
    case "DETECTIVE":
      return others.map((target) => ({
        type: "DETECTIVE_WATCH",
        targetId: target.id,
      }));
    case "HUNTER":
      return [];
    case "DICTATOR":
      return ability.used ? [] : [{ type: "DICTATOR_ACTIVATE" }];
    case "WITCH":
      return [
        ...(!ability.healPotionUsed
          ? [{ type: "WITCH_HEAL_POTION" } as const]
          : []),
        ...(!ability.deathPotionUsed
          ? others.map((target) => ({
              type: "WITCH_DEATH_POTION" as const,
              targetId: target.id,
            }))
          : []),
      ];
    case "BLACK_WOLF": {
      const id = night.wolfVote.resolvedTargetId;
      return !ability.used &&
        night.wolfVote.resolved &&
        id !== null &&
        Object.hasOwn(state.players, id) &&
        state.players[id].alive
        ? [{ type: "BLACK_WOLF_INFECT" }]
        : [];
    }
    case "GRAY_WOLF":
      return ability.lastUsedDay !== null && state.day - ability.lastUsedDay < 2
        ? []
        : [{ type: "GRAY_WOLF_HIDE" }];
    case "ANESTHETIST":
      return others
        .filter(
          (target) =>
            ability.lastSedateDay !== state.day - 1 ||
            ability.lastSedateTargetId !== target.id,
        )
        .map((target) => ({ type: "ANESTHETIST_SEDATE", targetId: target.id }));
    case "GRAVEKEEPER":
      return Object.values(state.players)
        .filter((target) => !target.alive && target.id !== player.id)
        .map((target) => ({
          type: "GRAVEKEEPER_INVESTIGATE",
          targetId: target.id,
        }));
    case "AGITATOR":
      return others.map((target) => ({
        type: "AGITATOR_AGITATE",
        targetId: target.id,
      }));
    case "INFORMANT":
      return ability.used
        ? []
        : others.map((target) => ({
            type: "INFORMANT_REVEAL",
            targetId: target.id,
          }));
    case "ENGINEER":
      return others.map((target) => ({
        type: "ENGINEER_INSTALL",
        targetId: target.id,
      }));
    case "COWBOY":
      return ability.lastUsedDay !== null && state.day - ability.lastUsedDay < 2
        ? []
        : others.map((target) => ({
            type: "COWBOY_LASSO",
            targetId: target.id,
          }));
    case "WHITE_WOLF":
      return state.day < 2 ||
        (ability.lastUsedDay !== null && state.day - ability.lastUsedDay < 2)
        ? []
        : others.map((target) => ({
            type: "WHITE_WOLF_KILL",
            targetId: target.id,
          }));
    case "ASSASSIN":
      return others.map((target) => ({
        type: "ASSASSIN_KILL",
        targetId: target.id,
      }));
    case "WIZARD":
      return [
        { type: "WIZARD_PROTECT" },
        ...others.map((target) => ({
          type: "WIZARD_GUESS" as const,
          targetId: target.id,
          guess: { kind: "TEAM" as const, team: "CITIZEN" as const },
        })),
      ];
  }
}

export function canSubmitNightAction(
  state: GameState,
  player: PlayerState,
  action: NonNullable<NightAction>,
): boolean {
  return getAvailableNightActions(state, player).some(
    (candidate) =>
      candidate.type === action.type &&
      (!("targetId" in candidate) ||
        ("targetId" in action && candidate.targetId === action.targetId)),
  );
}
