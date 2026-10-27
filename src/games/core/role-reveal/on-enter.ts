import { randomInt } from "node:crypto";
import type { AbilityState, RoleId, Team } from "../../../types/game.js";
import type { PhaseDef } from "../../../types/game-engine.js";

interface Assignment {
  team: Team;
  role: RoleId | null;
}

function enabledRoles<T extends RoleId>(roles: Record<T, boolean>): T[] {
  return (Object.keys(roles) as T[]).filter((role) => roles[role]);
}

/** Fisher–Yates로 각 순열을 균등한 확률로 생성한다. */
function shuffle<T>(values: T[]): void {
  for (let i = values.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }
}

function createAbility(role: RoleId | null): AbilityState | null {
  switch (role) {
    case null:
      return null;
    case "DOCTOR":
      return { role, lastHealTargetId: null, lastHealDay: null };
    case "ANESTHETIST":
      return { role, lastSedateTargetId: null, lastSedateDay: null };
    case "DICTATOR":
    case "BLACK_WOLF":
    case "INFORMANT":
      return { role, used: false };
    case "WITCH":
      return { role, healPotionUsed: false, deathPotionUsed: false };
    case "WHITE_WOLF":
    case "GRAY_WOLF":
    case "COWBOY":
      return { role, lastUsedDay: null };
    case "DETECTIVE":
    case "GUARD":
    case "HUNTER":
    case "GRAVEKEEPER":
    case "AGITATOR":
    case "ENGINEER":
    case "WIZARD":
    case "ASSASSIN":
      return { role };
    default: {
      const exhaustive: never = role;
      throw new Error(`Unknown role: ${exhaustive}`);
    }
  }
}

/** 설정에 따라 배정하며, 검증 실패 시 플레이어 상태를 변경하지 않는다. */
export const onEnterRoleReveal: NonNullable<PhaseDef["onEnter"]> = (state) => {
  const { teamCounts, roles } = state.settings;
  const players = Object.values(state.players);
  const citizenRoles = enabledRoles(roles.citizen);
  const werewolfRoles = enabledRoles(roles.werewolf);
  const sharedRoles = enabledRoles(roles.shared);
  const independentRoles = enabledRoles(roles.independent);

  if (
    !Number.isSafeInteger(teamCounts.citizen) ||
    !Number.isSafeInteger(teamCounts.werewolf) ||
    teamCounts.citizen < 0 ||
    teamCounts.werewolf < 1 ||
    teamCounts.citizen + teamCounts.werewolf + independentRoles.length !==
      players.length ||
    citizenRoles.length > teamCounts.citizen ||
    werewolfRoles.length > teamCounts.werewolf
  ) {
    throw new Error("Invalid team counts or exclusive role counts");
  }

  const assignments: Assignment[] = [
    ...citizenRoles.map((role): Assignment => ({ team: "CITIZEN", role })),
    ...werewolfRoles.map((role): Assignment => ({ team: "WEREWOLF", role })),
    ...independentRoles.map(
      (role): Assignment => ({ team: "INDEPENDENT", role }),
    ),
  ];
  const remaining: Assignment[] = [
    ...Array.from(
      { length: teamCounts.citizen - citizenRoles.length },
      (): Assignment => ({ team: "CITIZEN", role: null }),
    ),
    ...Array.from(
      { length: teamCounts.werewolf - werewolfRoles.length },
      (): Assignment => ({ team: "WEREWOLF", role: null }),
    ),
  ];

  if (sharedRoles.length > remaining.length) {
    throw new Error("Shared roles exceed remaining citizen and werewolf slots");
  }

  // 남는 자리 각각을 균등하게 선택하므로 진영의 빈자리 수에 비례해 배정된다.
  shuffle(remaining);

  for (const [index, role] of sharedRoles.entries()) {
    remaining[index].role = role;
  }
  assignments.push(...remaining);

  shuffle(assignments);

  for (const [index, player] of players.entries()) {
    const { team, role } = assignments[index];
    player.team = team;
    player.originalTeam = team;
    player.role = role;
    player.originalRole = role;
    player.ability = createAbility(role);
    player.lastNightInfected = false;
    player.investigations = [];
    player.independentKills = [];
  }
};
