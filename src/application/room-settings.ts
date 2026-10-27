import { z } from "zod";
import { type GameSettings, MAX_ROOM_PLAYERS } from "../types/game.js";
import type { SettingsIssue } from "../types/socket.js";

const count = z.number().int().nonnegative();
const duration = z.number();
export const roomSettingsPayloadSchema = z.strictObject({
  settings: z.strictObject({
    maxPlayers: z.number(),
    teamCounts: z.strictObject({ citizen: count, werewolf: count }),
    roles: z.strictObject({
      citizen: z.strictObject({
        DOCTOR: z.boolean(),
        GUARD: z.boolean(),
        DETECTIVE: z.boolean(),
        HUNTER: z.boolean(),
        DICTATOR: z.boolean(),
        WITCH: z.boolean(),
      }),
      werewolf: z.strictObject({ BLACK_WOLF: z.boolean(), GRAY_WOLF: z.boolean() }),
      shared: z.strictObject({
        ANESTHETIST: z.boolean(),
        GRAVEKEEPER: z.boolean(),
        AGITATOR: z.boolean(),
        INFORMANT: z.boolean(),
        ENGINEER: z.boolean(),
        COWBOY: z.boolean(),
      }),
      independent: z.strictObject({
        WHITE_WOLF: z.boolean(),
        WIZARD: z.boolean(),
        ASSASSIN: z.boolean(),
      }),
    }),
    modes: z.strictObject({ blind: z.boolean() }),
    phaseDurations: z.strictObject({
      MAYOR_ELECTION: duration,
      MAYOR_SUCCESSION: duration,
      WOLF_VOTE: duration,
      NIGHT_ABILITY: duration,
      DAY: duration,
    }),
  }),
});

export function validateRoomSettings(
  settings: GameSettings,
  playerCount: number,
): SettingsIssue[] {
  const issues: SettingsIssue[] = [];
  if (
    !Number.isSafeInteger(settings.maxPlayers) ||
    settings.maxPlayers < 2 ||
    settings.maxPlayers > MAX_ROOM_PLAYERS ||
    settings.maxPlayers < playerCount
  ) {
    issues.push({
      code: "MAX_PLAYERS_INVALID",
      message:
        "Max players must be an integer between 2 and 14 and cannot be less than the current player count",
    });
  }
  const enabled = (roles: Record<string, boolean>) =>
    Object.values(roles).filter(Boolean).length;
  const { citizen, werewolf } = settings.teamCounts;
  const independent = enabled(settings.roles.independent);
  if (citizen + werewolf + independent !== playerCount) {
    issues.push({
      code: "TEAM_COUNT_MISMATCH",
      message: "Team counts must match the number of players",
    });
  }
  if (werewolf < 1)
    issues.push({
      code: "WEREWOLF_MIN",
      message: "At least one werewolf is required",
    });
  const citizenRoles = enabled(settings.roles.citizen);
  const wolfRoles = enabled(settings.roles.werewolf);
  if (
    citizenRoles > citizen ||
    wolfRoles > werewolf ||
    citizenRoles + wolfRoles + enabled(settings.roles.shared) >
      citizen + werewolf
  ) {
    issues.push({
      code: "ROLE_COUNT_EXCEEDS_TEAM",
      message: "Enabled roles exceed available team slots",
    });
  }
  if (
    Object.values(settings.phaseDurations).some(
      (seconds) => !Number.isSafeInteger(seconds) || seconds <= 0,
    )
  ) {
    issues.push({
      code: "PHASE_DURATION_INVALID",
      message: "Phase durations must be positive integer seconds",
    });
  }
  // Strict boolean role maps enforce team constraints and at most one of each role.
  // Independent population is derived from enabled independent roles.
  return issues;
}
