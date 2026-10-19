import type { TypedServerSocket } from "../types/socket.js";
import { handleConnection } from "./connection/handle-connection.js";
import { handleDisconnection } from "./connection/handler-disconnection.js";
import { handleClose } from "./room/handle-close.js";
import { handleKick } from "./room/handle-kick.js";
import { handleLeave } from "./room/handle-leave.js";
import { handleReturnToLobby } from "./room/handle-return-to-lobby.js";
import { handleUpdateSettings } from "./room/handle-update-settings.js";

export async function registerHandlers(
	socket: TypedServerSocket,
): Promise<void> {
	socket.on("disconnect", () => {
		handleDisconnection(socket);
	});

	await handleConnection(socket);

	socket.on("room:leave", (ack) => handleLeave(socket, ack));
	socket.on("room:close", (ack) => handleClose(socket, ack));
	socket.on("room:kick", (payload, ack) => handleKick(socket, payload, ack));
	socket.on("room:updateSettings", (payload, ack) =>
		handleUpdateSettings(socket, payload, ack),
	);
	socket.on("room:returnToLobby", (ack) => handleReturnToLobby(socket, ack));
}
