import { z } from "zod";

import { nicknameSchema } from "../../application/player-profile.js";
import { MAX_ROOM_PLAYERS } from "../../types/game.js";

export const createRoomSchema = z.object({
  nickname: nicknameSchema,
  title: z.string().trim().min(1).max(100),
  maxPlayers: z.number().int().min(2).max(MAX_ROOM_PLAYERS),
  isPrivate: z.boolean(),
});

export const joinRoomSchema = z.object({
  nickname: nicknameSchema,
  roomCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6}$/),
});

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type JoinRoomInput = z.infer<typeof joinRoomSchema>;
