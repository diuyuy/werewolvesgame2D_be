import { z } from "zod";
import { PLAYER_COLORS } from "../types/game.js";

/** 방 생성·입장·로비 닉네임 변경에 공통으로 적용하는 규칙. */
export const nicknameSchema = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[\p{L}\p{N}_]+$/u);

export const setReadySchema = z.strictObject({ ready: z.boolean() });
export const setNicknameSchema = z.strictObject({ nickname: nicknameSchema });
export const setColorSchema = z.strictObject({ color: z.enum(PLAYER_COLORS) });
