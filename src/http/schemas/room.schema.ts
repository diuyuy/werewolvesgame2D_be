import { z } from "zod";

// 닉네임은 한글·영문·숫자·밑줄, 1~20자.
const nicknameSchema = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[\p{L}\p{N}_]+$/u);

export const createRoomSchema = z.object({
  nickname: nicknameSchema,
  title: z.string().trim().min(1).max(100),
  maxPlayers: z.number().int().min(2).max(20),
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
