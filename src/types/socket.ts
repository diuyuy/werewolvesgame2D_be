/**
 * 2D 마피아 게임 - Socket.io 타입 정의 (기능 명세 v0.5 기준)
 *
 * 구성
 *  1. 공통: handshake / Ack / 에러 코드
 *  2. 로비·방 관련 타입
 *  3. Client → Server 이벤트 (페이로드 + ack)
 *  4. Server → Client 이벤트
 *  5. Socket.io 제네릭 연결용 타입 (Server / Socket / Client)
 *
 */

import type {
  AccusationNotice,
  ChatMessage,
  GameSettings,
  NightAction,
  Phase,
  PlayerId,
  PrivateNotice,
  PrivatePlayerState,
  PublicGameOver,
  PublicGameState,
  RoomId,
  Timestamp,
  VoteChoice,
} from "./game.js";

/* =========================================================================
 * 1. 공통
 * ========================================================================= */

/** Socket.io handshake auth (AUTH-2). 유효하지 않으면 서버가 연결 거부 (AUTH-3) */
export interface SocketHandshakeAuth {
  sessionToken: string;
}

/** 서버가 socket.data에 보관하는 연결 컨텍스트 */
export interface SocketData {
  playerId: PlayerId;
  nickname: string;
  /** 현재 들어가 있는 방. 없으면 null */
  roomId: RoomId | null;
}

export type ErrorCode =
  // 인증/세션
  | "INVALID_SESSION"
  | "NICKNAME_TAKEN"
  | "NICKNAME_INVALID"
  // 방/로비
  | "ROOM_NOT_FOUND"
  | "ROOM_FULL"
  | "ROOM_IN_GAME"
  | "ROOM_WRONG_PASSWORD"
  | "ALREADY_IN_ROOM"
  | "NOT_IN_ROOM"
  | "NOT_HOST"
  | "NOT_LOBBY"
  | "SETTINGS_INVALID"
  | "NOT_ALL_READY"
  // 게임 진행 공통
  | "NOT_IN_GAME"
  | "WRONG_PHASE"
  | "PHASE_ENDED"
  | "NOT_ALIVE"
  | "INVALID_TARGET"
  | "RATE_LIMITED"
  | "BAD_REQUEST"
  // 투표
  | "ALREADY_VOTED" // 낮 투표는 변경 불가
  | "SEDATED" // 마취되어 투표 불가
  // 능력
  | "NO_ABILITY"
  | "ABILITY_UNAVAILABLE" // 사용 완료, 쿨다운, 2일차 제한 등
  | "TARGET_BLOCKED" // 의사: 이틀 연속 같은 대상
  | "ACCUSE_NOT_ALLOWED" // 지목 모드 꺼짐/사용 불가 진영
  | "NOT_SHOOTER"
  // 채팅
  | "CHAT_NOT_ALLOWED"
  | "CHAT_TOO_LONG"
  | "INTERNAL";

export interface SocketError {
  code: ErrorCode;
  message: string;
}

export type Ack<T = void> =
  | (T extends void ? { ok: true } : { ok: true; data: T })
  | { ok: false; error: SocketError };

export type AckCallback<T = void> = (res: Ack<T>) => void;

/** 채팅 최대 길이 (서버/클라이언트 공용 상수) */
export const CHAT_MAX_LENGTH = 200;

/* =========================================================================
 * 2. 로비 / 방
 * ========================================================================= */

export type RoomStatus = "LOBBY" | "IN_GAME";

/** 방 목록용 요약 (REST 목록 응답에도 동일하게 사용) */
export interface RoomSummary {
  roomId: RoomId;
  title: string;
  maxPlayers: number;
  playerCount: number;
  isPrivate: boolean;
  status: RoomStatus;
  hostNickname: string;
}

export interface LobbyPlayer {
  id: PlayerId;
  nickname: string;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
}

/** 방 전체 브로드캐스트용 로비 상태 */
export interface RoomState {
  roomId: RoomId;
  title: string;
  maxPlayers: number;
  isPrivate: boolean;
  status: RoomStatus;
  hostId: PlayerId;
  players: LobbyPlayer[];
  /** 현재 방장 설정. 로비에서만 변경 가능 */
  settings: GameSettings;
}

/** 설정 유효성 검증 결과 (4.1 서버 검증) */
export type SettingsIssueCode =
  | "TEAM_COUNT_MISMATCH" // 진영별 인원 합계 ≠ 입장 인원
  | "ROLE_TEAM_CONSTRAINT" // 직업의 진영 제약 위반
  | "ROLE_COUNT_EXCEEDS_TEAM" // 진영 내 직업 합계 > 진영 인원
  | "INDEPENDENT_LIMIT" // 독립 진영 인원이 독립 능력 수 초과
  | "ROLE_MAX_EXCEEDED" // 직업별 최대 인원 초과
  | "WEREWOLF_MIN" // 늑대인간 최소 인원 미달
  | "PHASE_DURATION_INVALID";

export interface SettingsIssue {
  code: SettingsIssueCode;
  message: string;
}

/* =========================================================================
 * 3. Client → Server
 *    (각 이벤트: (payload, ack) 형태)
 * ========================================================================= */

/* ---- 로비 ---- */

export interface RoomJoinPayload {
  roomId: RoomId;
  /** 비공개 방일 때만 필요 */
  password?: string;
}

export interface RoomSetReadyPayload {
  ready: boolean;
}

export interface RoomUpdateSettingsPayload {
  /** 전체 교체. 서버가 검증 후 반영하고 전원에게 room:state 브로드캐스트 */
  settings: GameSettings;
}

/** 설정 변경 실패 시 상세 사유를 error 외에 함께 돌려줌 */
export interface RoomUpdateSettingsAckData {
  issues: SettingsIssue[];
}

/* ---- 시장 선거 ---- */

export interface MayorVotePayload {
  targetId: PlayerId;
}

/* ---- 밤 ---- */

export interface NightSubmitActionPayload {
  action: NightAction;
}

export interface NightWolfVotePayload {
  targetId: PlayerId;
}

export interface NightAccusePayload {
  /** 지목 모드. 자기 자신 불가. null이면 지목 취소 */
  targetId: PlayerId | null;
}

/* ---- 낮 ---- */

export interface DayVotePayload {
  /** 낮 투표는 한 번 제출하면 변경 불가 (확정사항) */
  choice: VoteChoice;
}

/* ---- 사격 (HUNTER / DICTATOR) ---- */

export interface ShootPayload {
  /** null = 사격 포기 (사냥꾼은 사냥꾼만 사망) */
  targetId: PlayerId | null;
}

/* ---- 채팅 ---- */

/** 클라이언트가 보낼 수 있는 채팅 채널. DEAD는 사망자 채팅 확정 시 활성화 [확인 필요] */
export type ChatChannel = "DAY" | "WOLF" | "DEAD";

export interface ChatSendPayload {
  channel: ChatChannel;
  text: string;
}

export interface ClientToServerEvents {
  /* 로비 */
  "room:leave": (ack: AckCallback) => void;
  "room:setReady": (p: RoomSetReadyPayload, ack: AckCallback) => void;
  "room:updateSettings": (
    p: RoomUpdateSettingsPayload,
    ack: AckCallback<RoomUpdateSettingsAckData>,
  ) => void;
  "room:start": (ack: AckCallback) => void;

  /* 재접속/새로고침 시 전체 상태 재요청 (AUTH-4) */
  "game:sync": (ack: AckCallback<GameSyncPayload>) => void;

  /* 게임 진행 */
  "mayor:vote": (p: MayorVotePayload, ack: AckCallback) => void;

  "night:submitAction": (p: NightSubmitActionPayload, ack: AckCallback) => void;
  "night:wolfVote": (p: NightWolfVotePayload, ack: AckCallback) => void;
  "night:accuse": (p: NightAccusePayload, ack: AckCallback) => void;

  "day:vote": (p: DayVotePayload, ack: AckCallback) => void;

  "hunter:shoot": (p: ShootPayload, ack: AckCallback) => void;
  "dictator:shoot": (p: ShootPayload, ack: AckCallback) => void;

  "chat:send": (p: ChatSendPayload, ack: AckCallback) => void;
}

/* =========================================================================
 * 4. Server → Client
 * ========================================================================= */

/** 재접속 시 Phaser Scene 재구성용 전체 상태 */
export interface GameSyncPayload {
  /** 로비 정보 (게임 중에도 방 설정/방장 표시에 필요) */
  room: RoomState;
  /** 게임 시작 전이면 null */
  game: PublicGameState | null;
  /** 게임 시작 전이면 null */
  me: PrivatePlayerState | null;
  /** 지금까지의 낮 채팅 (최근 N개). 늑대 진영이면 늑대 채팅은 me.night.wolfChat 참고 */
  dayChat: ChatMessage[];
}

/** 채팅 수신. channel로 UI 탭 분리 */
export interface ChatReceivedPayload {
  channel: ChatChannel;
  message: ChatMessage;
}

/** 낮 투표 진행 현황 (안개여도 완료 여부는 공개 - 타이머 단축 반영) */
export interface DayVoteProgressPayload {
  votedIds: PlayerId[];
  /** 안개면 null */
  votes: Record<PlayerId, VoteChoice> | null;
}

/** 낮 페이즈 10초 단축 발동 알림 (6.3) */
export interface TimerShortenedPayload {
  phase: Phase;
  phaseEndsAt: Timestamp;
  serverNow: Timestamp;
}

/** DAY 시작 시 지목 모드 문구 표시용 (PublicGameState.accusationNotice와 동일 값) */
export interface AccusationNoticePayload {
  day: number;
  notice: AccusationNotice | null;
}

export interface RoomClosedPayload {
  reason: "EMPTY" | "HOST_CLOSED" | "SERVER";
}

export interface ServerErrorPayload extends SocketError {
  /** 어떤 이벤트에 대한 에러인지 (선택) */
  event?: keyof ClientToServerEvents;
}

export interface ServerToClientEvents {
  /* 로비 */
  "room:state": (state: RoomState) => void;
  "room:closed": (p: RoomClosedPayload) => void;

  /* 게임 시작/동기화 */
  "game:started": (sync: GameSyncPayload) => void;
  "game:sync": (sync: GameSyncPayload) => void;

  /**
   * 공개 상태 전체 갱신 (방 전체 브로드캐스트).
   * 페이즈 전환·사망·시장 변경 등 PublicGameState가 바뀔 때마다 전송.
   */
  "game:state": (state: PublicGameState) => void;

  /**
   * 개인 상태 갱신 (해당 소켓에만).
   * 능력 사용 여부, 투표 가중치, 마취 여부 등이 바뀔 때 전송.
   */
  "game:private": (state: PrivatePlayerState) => void;

  /** 개인 알림 (조사 결과, 마취 통지, 감염 통지, 마법사 추측 결과) */
  "game:notice": (notice: PrivateNotice) => void;

  /** 낮 투표 진행 현황 (가벼운 증분 업데이트) */
  "day:voteProgress": (p: DayVoteProgressPayload) => void;
  "game:timerShortened": (p: TimerShortenedPayload) => void;
  "day:accusationNotice": (p: AccusationNoticePayload) => void;

  /** 게임 종료 + 전원 직업 공개 */
  "game:over": (p: PublicGameOver) => void;

  /* 채팅 */
  "chat:message": (p: ChatReceivedPayload) => void;

  /* 에러 (ack로 못 돌려주는 비동기 에러 등) */
  "server:error": (p: ServerErrorPayload) => void;
}

/* =========================================================================
 * 5. Socket.io 제네릭 연결용 타입
 *
 *   서버:   import { Server } from 'socket.io';
 *           const io: TypedServer = new Server(httpServer);
 *   클라:   import { io } from 'socket.io-client';
 *           const socket: TypedClientSocket = io(url, { auth: { sessionToken } });
 * ========================================================================= */

/** 서버 간(멀티 인스턴스) 이벤트. 현재 미사용 */
export interface InterServerEvents {
  ping: () => void;
}
