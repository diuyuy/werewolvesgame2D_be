import type { ErrorCode, SocketError } from "../types/socket.js";

/** Transport는 이 오류를 ack 또는 server:error로 변환한다. */
export class ApplicationError extends Error {
	constructor(
		readonly code: ErrorCode,
		message: string,
	) {
		super(message);
		this.name = "ApplicationError";
	}

	toSocketError(): SocketError {
		return { code: this.code, message: this.message };
	}
}
