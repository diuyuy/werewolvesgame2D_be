import { randomInt } from "node:crypto";
import type { GameSettings, RoleId, Team } from "../../../types/game.js";

interface RoleAssignment {
  team: Team;
  role: RoleId | null;
}

function enabledRoles<R extends RoleId>(settings: Record<R, boolean>): R[] {
  return (Object.keys(settings) as R[]).filter((role) => settings[role]);
}

/** 설정을 검증한 뒤 플레이어 수와 일치하는 무작위 배정 목록을 만든다. */
export function assignRoles(
  settings: GameSettings,
  playerCount: number,
): RoleAssignment[] {
  const { citizen, werewolf } = settings.teamCounts;

  if (
    !Number.isSafeInteger(citizen) ||
    !Number.isSafeInteger(werewolf) ||
    citizen < 0 ||
    werewolf < 1
  ) {
    throw new Error(
      "Team counts must be non-negative integers with at least one werewolf",
    );
  }

  const citizenRoles: RoleId[] = enabledRoles(settings.roles.citizen);
  const werewolfRoles: RoleId[] = enabledRoles(settings.roles.werewolf);
  const independentRoles = enabledRoles(settings.roles.independent);
  const sharedRoles = enabledRoles(settings.roles.shared);

  if (citizen + werewolf + independentRoles.length !== playerCount) {
    throw new Error("Team counts must match the number of players");
  }

  if (citizenRoles.length > citizen || werewolfRoles.length > werewolf) {
    throw new Error("Role counts must not exceed their team counts");
  }
  if (
    sharedRoles.length >
    citizen + werewolf - citizenRoles.length - werewolfRoles.length
  ) {
    throw new Error("Shared role counts must not exceed available team slots");
  }

  const assignments: RoleAssignment[] = [];

  for (const role of citizenRoles) assignments.push({ team: "CITIZEN", role });

  for (let i = citizenRoles.length; i < citizen; i++) {
    assignments.push({ team: "CITIZEN", role: null });
  }

  for (const role of werewolfRoles)
    assignments.push({ team: "WEREWOLF", role });

  for (let i = werewolfRoles.length; i < werewolf; i++) {
    assignments.push({ team: "WEREWOLF", role: null });
  }

  // 전용 직업을 제외한 시민·늑대 자리는 각각 동일한 확률로 공용 직업을 받는다.
  const availableSlots = assignments.filter(({ role }) => role === null);

  for (const role of sharedRoles) {
    const index = randomInt(availableSlots.length);
    const [slot] = availableSlots.splice(index, 1);
    slot.role = role;
  }

  for (const role of independentRoles) {
    assignments.push({ team: "INDEPENDENT", role });
  }

  for (let i = assignments.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [assignments[i], assignments[j]] = [assignments[j], assignments[i]];
  }

  return assignments;
}
