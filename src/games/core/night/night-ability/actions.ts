import { z } from "zod";
import type {
  GameState,
  NightAction,
  NightActionType,
  PlayerState,
  RoleId,
} from "../../../../types/game.js";
import type { SocketError } from "../../../../types/socket.js";
import { requireNight } from "../wolf-vote/voters.js";

const actionRoles = {
  DOCTOR_HEAL: "DOCTOR",
  GUARD_INVESTIGATE: "GUARD",
  DICTATOR_ACTIVATE: "DICTATOR",
  WITCH_HEAL_POTION: "WITCH",
  WITCH_DEATH_POTION: "WITCH",
  BLACK_WOLF_INFECT: "BLACK_WOLF",
  ANESTHETIST_SEDATE: "ANESTHETIST",
  GRAVEKEEPER_INVESTIGATE: "GRAVEKEEPER",
  AGITATOR_AGITATE: "AGITATOR",
  INFORMANT_REVEAL: "INFORMANT",
  ENGINEER_INSTALL: "ENGINEER",
  GAMBLER_ROLL: "GAMBLER",
  WHITE_WOLF_KILL: "WHITE_WOLF",
  WIZARD_PROTECT: "WIZARD",
  WIZARD_GUESS: "WIZARD",
} as const satisfies Record<NightActionType, RoleId>;

const roleIds = [
  "DOCTOR",
  "GUARD",
  "HUNTER",
  "DICTATOR",
  "WITCH",
  "BLACK_WOLF",
  "ANESTHETIST",
  "GRAVEKEEPER",
  "AGITATOR",
  "INFORMANT",
  "ENGINEER",
  "GAMBLER",
  "WHITE_WOLF",
  "WIZARD",
] as const satisfies readonly RoleId[];

function targeted<T extends NightActionType>(type: T) {
  return z.object({ type: z.literal(type), targetId: z.string().min(1) });
}

/** 소켓 타입을 우회한 잘못된 런타임 입력도 저장하지 않는다. */
export const nightActionSchema = z
  .discriminatedUnion("type", [
    targeted("DOCTOR_HEAL"),
    targeted("GUARD_INVESTIGATE"),
    z.object({ type: z.literal("DICTATOR_ACTIVATE") }),
    z.object({ type: z.literal("WITCH_HEAL_POTION") }),
    targeted("WITCH_DEATH_POTION"),
    z.object({ type: z.literal("BLACK_WOLF_INFECT") }),
    targeted("ANESTHETIST_SEDATE"),
    targeted("GRAVEKEEPER_INVESTIGATE"),
    targeted("AGITATOR_AGITATE"),
    targeted("INFORMANT_REVEAL"),
    targeted("ENGINEER_INSTALL"),
    z.object({ type: z.literal("GAMBLER_ROLL") }),
    targeted("WHITE_WOLF_KILL"),
    z.object({ type: z.literal("WIZARD_PROTECT") }),
    targeted("WIZARD_GUESS").extend({
      guess: z.discriminatedUnion("kind", [
        z.object({
          kind: z.literal("TEAM"),
          team: z.enum(["CITIZEN", "WEREWOLF", "INDEPENDENT"]),
        }),
        z.object({ kind: z.literal("ROLE"), role: z.enum(roleIds) }),
      ]),
    }),
  ])
  .nullable();

export function validateAction(
  state: GameState,
  player: PlayerState,
  action: NonNullable<NightAction>,
): SocketError | null {
  const ability = player.ability;
  if (
    !ability ||
    player.role !== ability.role ||
    actionRoles[action.type] !== ability.role
  ) {
    return {
      code: "NO_ABILITY",
      message: "Action does not match the player's ability",
    };
  }
  const unavailable = {
    code: "ABILITY_UNAVAILABLE",
    message: "Ability is unavailable tonight",
  } as const;
  if ("used" in ability && ability.used) return unavailable;
  if (
    ability.role === "WHITE_WOLF" &&
    (state.day < 2 ||
      (ability.lastUsedDay !== null && state.day - ability.lastUsedDay < 2))
  )
    return unavailable;
  if (
    ability.role === "WITCH" &&
    ((action.type === "WITCH_HEAL_POTION" && ability.healPotionUsed) ||
      (action.type === "WITCH_DEATH_POTION" && ability.deathPotionUsed))
  )
    return unavailable;
  if (action.type === "BLACK_WOLF_INFECT") {
    const targetId = requireNight(state).wolfVote.resolvedTargetId;
    if (
      targetId === null ||
      !Object.hasOwn(state.players, targetId) ||
      !state.players[targetId].alive
    )
      return unavailable;
  }
  if (!("targetId" in action)) return null;
  if (!Object.hasOwn(state.players, action.targetId)) {
    return { code: "INVALID_TARGET", message: "Target is not in the game" };
  }
  const target = state.players[action.targetId];
  if (
    action.type === "GRAVEKEEPER_INVESTIGATE" ? target.alive : !target.alive
  ) {
    return {
      code: "INVALID_TARGET",
      message: "Target has an invalid life state",
    };
  }
  if (target.id === player.id && action.type !== "DOCTOR_HEAL") {
    return { code: "INVALID_TARGET", message: "Cannot target yourself" };
  }
  if (
    (ability.role === "DOCTOR" &&
      ability.lastHealDay === state.day - 1 &&
      ability.lastHealTargetId === target.id) ||
    (ability.role === "ANESTHETIST" &&
      ability.lastSedateDay === state.day - 1 &&
      ability.lastSedateTargetId === target.id)
  ) {
    return {
      code: "TARGET_BLOCKED",
      message: "Cannot select the same target on consecutive nights",
    };
  }
  return null;
}

/** 접속 여부와 제출 여부는 능력 자체의 사용 가능 여부에 영향을 주지 않는다. */
export function canUseNightAbility(
  state: GameState,
  player: PlayerState,
): boolean {
  if (
    !player.alive ||
    !player.ability ||
    requireNight(state).sedatedIds.includes(player.id)
  )
    return false;
  const actionTypes = Object.keys(actionRoles) as NightActionType[];
  return actionTypes.some((type) => {
    if (actionRoles[type] !== player.role) return false;
    // 실제 입력과 같은 검증 경로로 유효한 선택지가 있는지 확인한다.
    return Object.values(state.players).some((target) => {
      const candidate = nightActionSchema.parse({
        type,
        targetId: target.id,
        guess: { kind: "TEAM", team: "CITIZEN" },
      });
      return (
        candidate !== null && validateAction(state, player, candidate) === null
      );
    });
  });
}

export function checkNightAbilityComplete(state: GameState): boolean {
  const night = requireNight(state);
  return Object.values(state.players).every(
    (player) =>
      !canUseNightAbility(state, player) ||
      Object.hasOwn(night.ability.actions, player.id),
  );
}
