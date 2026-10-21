import { randomInt } from "node:crypto";
import type { GameState } from "../../../types/game.js";
import type { GameCmd, PhaseDef } from "../../../types/game-engine.js";
import type { Ack } from "../../../types/socket.js";
import { appointMayor } from "./office.js";

/** 연쇄 사망·승패 판정이 끝난 진행 경계에서만 호출한다. */
export function nextWithMayorSuccession<T extends "DAY" | "WOLF_VOTE">(
	state: GameState,
	nextPhase: T,
): "MAYOR_SUCCESSION" | T {
	const previousMayorId = state.pendingMayorId;
	if (
		state.gameOver ||
		state.pendingHunterIds.length > 0 ||
		state.mayorId !== null ||
		previousMayorId === null ||
		!Object.hasOwn(state.players, previousMayorId) ||
		state.players[previousMayorId].alive ||
		!Object.values(state.players).some((player) => player.alive)
	)
		return nextPhase;

	state.mayorSuccession = {
		previousMayorId,
		targetId: null,
		submitted: false,
		nextPhase,
	};
	return "MAYOR_SUCCESSION";
}

export function handleMayorNominate(state: GameState, cmd: GameCmd): Ack {
	if (cmd.type !== "mayor:nominate")
		return {
			ok: false,
			error: { code: "BAD_REQUEST", message: "Invalid command" },
		};
	if (state.phase !== "MAYOR_SUCCESSION")
		return {
			ok: false,
			error: { code: "WRONG_PHASE", message: "Not in mayor succession" },
		};
	if (!Object.hasOwn(state.players, cmd.playerId))
		return {
			ok: false,
			error: { code: "NOT_IN_GAME", message: "Player is not in game" },
		};

	const succession = state.mayorSuccession;
	if (!succession)
		return {
			ok: false,
			error: { code: "INTERNAL", message: "Succession is not initialized" },
		};
	// 사망한 이전 시장의 유일한 행동 예외. 마취는 밤 행동만 제한한다.
	if (succession.previousMayorId !== cmd.playerId)
		return {
			ok: false,
			error: { code: "NOT_NOMINATOR", message: "Player is not the nominator" },
		};
	if (succession.submitted)
		return {
			ok: false,
			error: {
				code: "ABILITY_UNAVAILABLE",
				message: "Nomination already submitted",
			},
		};
	if (
		typeof cmd.targetId !== "string" ||
		!Object.hasOwn(state.players, cmd.targetId) ||
		!state.players[cmd.targetId].alive
	)
		return {
			ok: false,
			error: {
				code: "INVALID_TARGET",
				message: "Target must be a living player",
			},
		};

	succession.targetId = cmd.targetId;
	succession.submitted = true;
	return { ok: true };
}

export const checkMayorSuccessionComplete: NonNullable<
	PhaseDef["checkComplete"]
> = (state) => state.mayorSuccession?.submitted === true;

/** 종료 시 새 시장을 확정한다. 선택 방법은 공개 상태에 포함하지 않는다. */
export const onExitMayorSuccession: NonNullable<PhaseDef["onExit"]> = (
	state,
) => {
	const succession = state.mayorSuccession;
	if (!succession) return;
	const candidates = Object.values(state.players).filter(
		(player) => player.alive,
	);
	if (candidates.length === 0) return;
	const targetId = succession.targetId;
	const successorId =
		succession.submitted &&
		targetId !== null &&
		Object.hasOwn(state.players, targetId) &&
		state.players[targetId].alive
			? targetId
			: candidates[randomInt(candidates.length)].id;
	succession.targetId = successorId;
	appointMayor(state, successorId);
};

export const nextMayorSuccessionResult: PhaseDef["next"] = (state) => {
	if (!state.mayorSuccession) throw new Error("Succession is not initialized");
	return state.mayorSuccession.nextPhase;
};
