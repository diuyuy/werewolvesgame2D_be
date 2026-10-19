import { randomInt } from "node:crypto";
import type {
	GameState,
	NightActionType,
	RoleId,
	RouletteResult,
} from "../../../../types/game.js";
import type { GameCmd } from "../../../../types/game-engine.js";
import type {
	Ack,
	ErrorCode,
	NightSubmitActionAckData,
} from "../../../../types/socket.js";
import {
	canSubmitNightAction,
	getAvailableNightActions,
	isNightAction,
} from "./ability-rules.js";

const actionRoles: Record<NightActionType, RoleId> = {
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
};

function failure(code: ErrorCode, message: string): Ack<never> {
	return { ok: false, error: { code, message } };
}

export function handleNightSubmitAction(
	state: GameState,
	cmd: GameCmd,
): Ack<NightSubmitActionAckData | undefined> {
	if (cmd.type !== "night:submitAction" || !isNightAction(cmd.action))
		return failure("BAD_REQUEST", "Invalid night action");
	if (state.phase !== "NIGHT_ABILITY")
		return failure("WRONG_PHASE", "Not in night ability");
	if (!Object.hasOwn(state.players, cmd.playerId))
		return failure("NOT_IN_GAME", "Player is not in game");
	const player = state.players[cmd.playerId];
	if (!player.alive) return failure("NOT_ALIVE", "Player is not alive");
	const night = state.night;
	if (!night || night.day !== state.day || !night.wolfVote.resolved)
		return failure(
			"INTERNAL",
			"Night is not initialized or wolf vote is unresolved",
		);
	if (night.sedatedIds.includes(player.id))
		return failure("SEDATED", "Player is sedated tonight");
	if (
		!player.ability ||
		player.role !== player.ability.role ||
		player.role === "HUNTER"
	)
		return failure("NO_ABILITY", "Player has no night ability");
	if (Object.hasOwn(night.ability.actions, player.id))
		return failure("ALREADY_VOTED", "Night action is already submitted");

	const action = cmd.action;
	if (action !== null) {
		if (actionRoles[action.type] !== player.role)
			return failure("NO_ABILITY", "Action does not match player role");
		if ("targetId" in action) {
			if (
				!Object.hasOwn(state.players, action.targetId) ||
				(action.targetId === player.id && action.type !== "DOCTOR_HEAL") ||
				state.players[action.targetId].alive ===
					(action.type === "GRAVEKEEPER_INVESTIGATE")
			)
				return failure("INVALID_TARGET", "Invalid ability target");
			const ability = player.ability;
			if (
				(action.type === "DOCTOR_HEAL" &&
					ability.role === "DOCTOR" &&
					ability.lastHealDay === state.day - 1 &&
					ability.lastHealTargetId === action.targetId) ||
				(action.type === "ANESTHETIST_SEDATE" &&
					ability.role === "ANESTHETIST" &&
					ability.lastSedateDay === state.day - 1 &&
					ability.lastSedateTargetId === action.targetId)
			)
				return failure(
					"TARGET_BLOCKED",
					"Cannot select the same target on consecutive nights",
				);
		}
		if (!canSubmitNightAction(state, player, action))
			return failure("ABILITY_UNAVAILABLE", "Ability is unavailable tonight");
	} else if (getAvailableNightActions(state, player).length === 0) {
		return failure("ABILITY_UNAVAILABLE", "Ability is unavailable tonight");
	}

	let resultData: NightSubmitActionAckData | undefined;
	if (
		action?.type === "GUARD_INVESTIGATE" ||
		action?.type === "GRAVEKEEPER_INVESTIGATE"
	) {
		const target = state.players[action.targetId];
		resultData = {
			type: "INVESTIGATION",
			result: {
				day: state.day,
				source: action.type === "GUARD_INVESTIGATE" ? "GUARD" : "GRAVEKEEPER",
				targetId: target.id,
				team: target.team,
				role: target.role,
			},
		};
		player.investigations = [
			...player.investigations,
			structuredClone(resultData.result),
		];
	} else if (action?.type === "GAMBLER_ROLL") {
		const roll = randomInt(100);
		const result: RouletteResult =
			roll < 10 ? 0 : roll < 45 ? 1 : roll < 75 ? 2 : 3;
		state.pendingDayEffects.gamblerResults = {
			...state.pendingDayEffects.gamblerResults,
			[player.id]: result,
		};
		resultData = { type: "GAMBLER_RESULT", day: state.day, result };
	}
	night.ability.actions = {
		...night.ability.actions,
		[player.id]: structuredClone(action),
	};
	if (resultData) {
		return { ok: true, data: resultData };
	}
	return { ok: true };
}
