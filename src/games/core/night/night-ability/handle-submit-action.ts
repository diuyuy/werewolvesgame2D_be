import { randomInt } from "node:crypto";
import type { GameCmd } from "../../../../types/engine.js";
import type { GameState, RouletteResult } from "../../../../types/game.js";
import type {
  Ack,
  ErrorCode,
  NightSubmitActionAckData,
} from "../../../../types/socket.js";
import { requireNight } from "../wolf-vote/voters.js";
import {
  canUseNightAbility,
  nightActionSchema,
  validateAction,
} from "./actions.js";

function failure(
  code: ErrorCode,
  message: string,
): Extract<Ack, { ok: false }> {
  return { ok: false, error: { code, message } };
}

export function handleSubmitNightAction(
  state: GameState,
  cmd: GameCmd,
): Ack<NightSubmitActionAckData | undefined> {
  if (cmd.type !== "night:submitAction")
    return failure("BAD_REQUEST", "Invalid command");
  if (state.phase !== "NIGHT_ABILITY")
    return failure("WRONG_PHASE", "Not in NIGHT_ABILITY");

  const night = requireNight(state);

  if (
    night.day !== state.day ||
    !night.wolfVote.resolved ||
    state.lastNightResult?.day === state.day
  ) {
    return failure("PHASE_ENDED", "Night is not accepting actions");
  }
  if (!Object.hasOwn(state.players, cmd.playerId))
    return failure("NOT_IN_GAME", "Player is not in the game");

  const player = state.players[cmd.playerId];

  if (!player.alive) return failure("NOT_ALIVE", "Player is not alive");
  if (night.sedatedIds.includes(player.id))
    return failure("SEDATED", "Sedated players cannot use abilities");
  if (Object.hasOwn(night.ability.actions, player.id))
    return failure("ABILITY_UNAVAILABLE", "Action is already confirmed");
  if (
    !player.ability ||
    player.role === "HUNTER" ||
    player.role !== player.ability.role
  ) {
    return failure("NO_ABILITY", "Player has no night ability");
  }

  const parsed = nightActionSchema.safeParse(cmd.action);
  if (!parsed.success) return failure("BAD_REQUEST", "Invalid night action");

  const action = parsed.data;

  if (action !== null) {
    const error = validateAction(state, player, action);
    if (error) return { ok: false, error };
  } else if (!canUseNightAbility(state, player)) {
    return failure("ABILITY_UNAVAILABLE", "No ability is available tonight");
  }

  let notice: NightSubmitActionAckData | undefined;
  if (
    action?.type === "GUARD_INVESTIGATE" ||
    action?.type === "GRAVEKEEPER_INVESTIGATE"
  ) {
    const target = state.players[action.targetId];

    notice = {
      type: "INVESTIGATION",
      result: {
        day: state.day,
        source: action.type === "GUARD_INVESTIGATE" ? "GUARD" : "GRAVEKEEPER",
        targetId: target.id,
        team: target.team,
        role: target.role,
      },
    };
  } else if (action?.type === "GAMBLER_ROLL") {
    const roll = randomInt(100);
    const result: RouletteResult =
      roll < 10 ? 0 : roll < 45 ? 1 : roll < 75 ? 2 : 3;
    state.pendingDayEffects.gamblerResults[player.id] = result;
    notice = { type: "GAMBLER_RESULT", day: state.day, result };
  }
  night.ability.actions[player.id] = action;

  if (notice) {
    state.privateNotices[player.id] ??= [];
    state.privateNotices[player.id].push(notice);
    return { ok: true, data: notice };
  }
  return { ok: true };
}
