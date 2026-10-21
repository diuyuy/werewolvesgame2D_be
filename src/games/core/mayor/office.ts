import type { GameState, PlayerId } from "../../../types/game.js";

/** 사망이 최종 확정된 시장만 승계를 예약한다. */
export function vacateMayor(state: GameState, playerId: PlayerId): void {
	if (state.mayorId !== playerId) return;
	state.mayorId = null;
	state.pendingMayorId = playerId;
}

/** 독재자 취임과 승계 모두 이전 시장의 승계 예약을 취소한다. */
export function appointMayor(state: GameState, playerId: PlayerId): void {
	state.mayorId = playerId;
	state.pendingMayorId = null;
}
