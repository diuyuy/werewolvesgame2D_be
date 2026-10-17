import type { PlayerId, RoomId, Timestamp } from "./game.js";

export interface Session {
  sessionToken: string; // 비밀값. 로그에 출력 금지
  playerId: PlayerId; // GameState/PlayerState가 쓰는 식별자
  nickname: string;
  roomId: RoomId | null; // 현재 들어가 있는 방 (재접속 복귀용)
  socketId: string | null; // 현재 연결된 소켓. 끊기면 null
  createdAt: Timestamp;
  lastSeenAt: Timestamp;
}

export interface SessionStorage {
  sessionsByToken: Map<string, Session>;
  sessionsByPlayerId: Map<PlayerId, Session>; // 이 속성이 필요한지 체크 필요
}
