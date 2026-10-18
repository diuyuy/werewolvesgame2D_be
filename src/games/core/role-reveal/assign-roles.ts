import { randomInt } from "node:crypto";
import type {
  AbilityState,
  GameSettings,
  RoleId,
  Team,
} from "../../../types/game.js";

interface RoleAssignment {
  team: Team;
  role: RoleId | null;
  ability: AbilityState | null;
}

const teams = [
  {
    key: "citizen",
    team: "CITIZEN",
    roles: [
      "DOCTOR",
      "GUARD",
      "HUNTER",
      "DICTATOR",
      "WITCH",
      "CLONER",
      "ANESTHETIST",
      "GRAVEKEEPER",
    ],
  },
  {
    key: "werewolf",
    team: "WEREWOLF",
    roles: [
      "BLACK_WOLF",
      "FOG_WOLF",
      "GRAY_WOLF",
      "CLONER",
      "ANESTHETIST",
      "GRAVEKEEPER",
    ],
  },
  { key: "independent", team: "INDEPENDENT", roles: ["WHITE_WOLF", "WIZARD"] },
] as const;

function createAbility(role: RoleId | null): AbilityState | null {
  switch (role) {
    case null:
      return null;
    case "DOCTOR":
      return { role, lastHealTargetId: null, lastHealDay: null };
    case "WITCH":
      return { role, healPotionUsed: false, deathPotionUsed: false };
    case "WHITE_WOLF":
      return { role, lastUsedDay: null };
    case "DICTATOR":
    case "BLACK_WOLF":
    case "FOG_WOLF":
    case "GRAY_WOLF":
    case "CLONER":
    case "ANESTHETIST":
      return { role, used: false };
    case "GUARD":
    case "HUNTER":
    case "GRAVEKEEPER":
    case "WIZARD":
      return { role };
  }
}

/** Validate and prepare every assignment before mutating any game state. */
export function assignRoles(
  settings: GameSettings,
  playerCount: number,
): RoleAssignment[] {
  const assignments: RoleAssignment[] = [];
  const assignedRoles = new Set<RoleId>();
  let total = 0;

  for (const { key, team, roles } of teams) {
    const count = settings.teamCounts[key];

    if (!Number.isSafeInteger(count) || count < 0 || count > playerCount) {
      throw new Error(`Invalid team count: ${key}`);
    }
    total += count;
    let roleCount = 0;

    for (const [name, amount] of Object.entries(settings.roleCounts[key])) {
      if (!(roles as readonly string[]).includes(name)) {
        throw new Error(`Role ${name} is not allowed for ${key}`);
      }
      if (!Number.isSafeInteger(amount) || amount < 0 || amount > 1) {
        throw new Error(`Invalid role count: ${name}`);
      }
      if (amount === 0) continue;

      const role = name as RoleId;

      if (assignedRoles.has(role)) throw new Error(`Duplicate role: ${role}`);

      assignedRoles.add(role);
      roleCount += amount;
      assignments.push({ team, role, ability: createAbility(role) });
    }

    if (roleCount > count || (key === "independent" && roleCount !== count)) {
      throw new Error(`Role counts do not match team capacity: ${key}`);
    }

    for (let i = roleCount; i < count; i++) {
      assignments.push({ team, role: null, ability: null });
    }
  }

  if (total !== playerCount || settings.teamCounts.werewolf < 1) {
    throw new Error(
      "Team counts must match players and include at least one werewolf",
    );
  }

  if (
    typeof settings.modes.blind !== "boolean" ||
    typeof settings.modes.accusation !== "boolean"
  ) {
    throw new Error("Game modes must be boolean");
  }

  for (const phase of ["MAYOR_ELECTION", "NIGHT", "DAY"] as const) {
    const seconds = settings.phaseDurations[phase];

    if (
      !Number.isFinite(seconds) ||
      seconds < 0 ||
      !Number.isFinite(seconds * 1_000)
    ) {
      throw new Error(`Invalid phase duration: ${phase}`);
    }
  }

  for (let i = assignments.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [assignments[i], assignments[j]] = [assignments[j], assignments[i]];
  }

  return assignments;
}
