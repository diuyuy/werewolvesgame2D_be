import type { AbilityState, RoleId } from "../../../types/game.js";

/** 새 게임에서 사용할 직업별 능력 상태를 생성한다. */
export function createAbility(role: RoleId | null): AbilityState | null {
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
      return { role, lastUsedDay: null };
    case "GUARD":
    case "HUNTER":
    case "GRAVEKEEPER":
    case "AGITATOR":
    case "ENGINEER":
    case "GAMBLER":
    case "WIZARD":
      return { role };
  }
}
