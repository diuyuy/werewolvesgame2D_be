import { ApplicationError } from "../../application/application-error.js";
import type {
	AckCallback,
	MayorNominatePayload,
	TypedServerSocket,
} from "../../types/socket.js";
import {
	emitPrivate,
	requirePayload,
	runGameHandler,
	submitCommand,
} from "./common.js";

export function handleMayorNominate(
	socket: TypedServerSocket,
	payload: MayorNominatePayload,
	ack: AckCallback,
): void {
	runGameHandler(socket, "mayor:nominate", ack, (room) => {
		requirePayload(payload);
		if (typeof payload.targetId !== "string")
			throw new ApplicationError("BAD_REQUEST", "Invalid targetId");

		const result = submitCommand<void>(room, "MAYOR_SUCCESSION", {
			type: "mayor:nominate",
			playerId: socket.data.playerId,
			targetId: payload.targetId,
		});
		// 지명 대상은 권한자에게만 전송한다. 결과는 다음 페이즈의 game:state로 공지한다.
		if (result.ok) emitPrivate(socket, room, socket.data.playerId);
		ack(result);
	});
}
