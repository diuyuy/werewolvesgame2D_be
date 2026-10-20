import { ApplicationError } from "../../application/application-error.js";
import {
	requireHost,
	requireLobby,
	requireRoom,
} from "../../application/room-service.js";
import {
	roomSettingsPayloadSchema,
	validateRoomSettings,
} from "../../application/room-settings.js";
import type {
	AckCallback,
	RoomUpdateSettingsAckData,
	RoomUpdateSettingsPayload,
	TypedServerSocket,
} from "../../types/socket.js";
import { broadcastRoom, runRoomHandler } from "./common.js";

export function handleUpdateSettings(
	socket: TypedServerSocket,
	payload: RoomUpdateSettingsPayload,
	ack: AckCallback<RoomUpdateSettingsAckData>,
): void {
	runRoomHandler(socket, "room:updateSettings", ack, () => {
		const room = requireRoom(socket.data, socket.id);
		requireHost(room, socket.data.playerId);
		requireLobby(room);
		const parsed = roomSettingsPayloadSchema.safeParse(payload);
		if (!parsed.success)
			throw new ApplicationError(
				"BAD_REQUEST",
				"Invalid settings payload; counts must be nonnegative integers and durations positive integer seconds",
			);
		const issues = validateRoomSettings(
			parsed.data.settings,
			Object.keys(room.players).length,
		);
		if (issues.length > 0) {
			ack({
				ok: false,
				error: { code: "SETTINGS_INVALID", message: "Invalid room settings" },
				issues,
			});
			return;
		}
		room.state.settings = parsed.data.settings;
		room.maxPlayers = parsed.data.settings.maxPlayers;
		broadcastRoom(socket, room);
		ack({ ok: true, data: { issues: [] } });
	});
}
