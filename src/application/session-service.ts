import { randomBytes, randomUUID } from "node:crypto";
import type { PlayerId, RoomId } from "../types/game.js";
import type { Session, SessionStorage } from "../types/session.js";

/** 서버 전체에서 하나의 인스턴스를 공유하는 메모리 기반 세션 서비스. */
export class SessionService {
  private readonly storage: SessionStorage = {
    sessionsByToken: new Map(),
    sessionsByPlayerId: new Map(),
  };

  /** 닉네임 길이·문자 제한 및 방 내 중복 검증은 별도로 수행한다. */
  createSession(nickname: string): Session {
    const normalizedNickname = nickname.trim();

    if (!normalizedNickname) {
      throw new Error("Nickname must not be empty");
    }

    const now = Date.now();
    const session: Session = {
      sessionToken: randomBytes(32).toString("hex"),
      playerId: randomUUID(),
      nickname: normalizedNickname,
      roomId: null,
      socketId: null,
      createdAt: now,
      lastSeenAt: now,
    };

    // 두 인덱스는 동일한 객체를 참조한다.
    this.storage.sessionsByToken.set(session.sessionToken, session);
    this.storage.sessionsByPlayerId.set(session.playerId, session);

    return session;
  }

  getSessionByToken(sessionToken: string): Session | undefined {
    return this.storage.sessionsByToken.get(sessionToken);
  }

  getSessionByPlayerId(playerId: PlayerId): Session | undefined {
    return this.storage.sessionsByPlayerId.get(playerId);
  }

  /** 새 연결을 현재 연결로 등록한다. 이전 소켓의 종료는 호출부에서 처리한다. */
  connectSession(playerId: PlayerId, socketId: string): Session | undefined {
    const session = this.getSessionByPlayerId(playerId);
    if (!session) return undefined;

    session.socketId = socketId;
    session.lastSeenAt = Date.now();

    return session;
  }

  /** 이전 소켓의 늦은 disconnect 이벤트가 새 연결을 지우지 않도록 한다. */
  disconnectSession(playerId: PlayerId, socketId: string): boolean {
    const session = this.getSessionByPlayerId(playerId);
    if (!session || session.socketId !== socketId) return false;

    session.socketId = null;
    session.lastSeenAt = Date.now();
    // 재접속 복귀를 위해 세션과 roomId는 유지한다.
    return true;
  }

  setNickname(playerId: PlayerId, nickname: string): Session | undefined {
    const session = this.getSessionByPlayerId(playerId);
    if (!session) return undefined;
    session.nickname = nickname;
    session.lastSeenAt = Date.now();
    return session;
  }

  setRoom(playerId: PlayerId, roomId: RoomId | null): Session | undefined {
    const session = this.getSessionByPlayerId(playerId);
    if (!session) return undefined;

    session.roomId = roomId;
    session.lastSeenAt = Date.now();

    return session;
  }

  /** 세션만 삭제한다. 소켓 연결 종료와 방 정리는 호출부에서 처리한다. */
  deleteSession(playerId: PlayerId): boolean {
    const session = this.getSessionByPlayerId(playerId);
    if (!session) return false;

    this.storage.sessionsByToken.delete(session.sessionToken);
    this.storage.sessionsByPlayerId.delete(playerId);

    return true;
  }
}
