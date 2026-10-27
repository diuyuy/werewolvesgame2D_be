/**
 * 2D 마피아 게임 - Socket.io 타입 정의 (기능 명세 v0.6 기준)
 *
 * 구성
 *  1. 공통: handshake / Ack / 에러 코드
 *  2. 로비·방 관련 타입
 *  3. Client → Server 이벤트 (페이로드 + ack)
 *  4. Server → Client 이벤트
 *  5. Socket.io 제네릭 연결용 타입 (Server / Socket / Client)
 *
 */

import type { Server, Socket } from "socket.io";
import type {
  ChatMessage,
  GameSettings,
  NightAction,
  NightActionResult,
  Phase,
  PlayerColor,
  PlayerId,
  PrivatePlayerState,
  PublicDayVote,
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
  | "COLOR_TAKEN"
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
  | "SEDATED" // 마취되어 이번 밤 늑대 투표·능력 사용 불가
  | "LASSOED" // 올가미에 묶여 이번 낮 투표 불가
  // 능력
  | "NO_ABILITY"
  | "ABILITY_UNAVAILABLE" // 사용 완료, 쿨다운, 2일차 제한 등
  | "TARGET_BLOCKED" // 의사·마취사: 연속 대상 제한 등
  | "NOT_SHOOTER"
  | "NOT_NOMINATOR"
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
  | {
      ok: false;
      error: SocketError /** 설정 검증 실패 상세 사유 */;
      issues?: SettingsIssue[];
    };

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
  roomCode: string;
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
  color: PlayerColor;
  isHost: boolean;
  /** 방장은 준비 없이 시작하므로 항상 무시한다. */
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
  | "PHASE_DURATION_INVALID"
  | "MAX_PLAYERS_INVALID";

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

export interface RoomKickPayload {
  targetId: PlayerId;
}

export interface RoomSetReadyPayload {
  ready: boolean;
}

export interface RoomSetNicknamePayload {
  nickname: string;
}

export interface RoomSetColorPayload {
  color: PlayerColor;
}

export interface RoomUpdateSettingsPayload {
  /** 전체 교체. 서버가 검증 후 반영하고 전원에게 room:state 브로드캐스트 */
  settings: GameSettings;
}

/** 설정 변경 성공 시 issues는 빈 배열. 실패 시 Ack.issues에 상세 사유를 제공한다. */
export interface RoomUpdateSettingsAckData {
  issues: SettingsIssue[];
}

/* ---- 시장 선거 ---- */

export interface MayorVotePayload {
  targetId: PlayerId;
}

export interface MayorNominatePayload {
  /** 생존자만 가능. 첫 유효 제출 이후 변경 불가. */
  targetId: PlayerId;
}

/* ---- 밤 ---- */

export interface NightSubmitActionPayload {
  /** null이면 능력 미사용 선택. 첫 성공 제출로 확정되며 변경 불가. */
  action: NightAction | null;
}

/** 조사의 즉시 결과. 처치 등 다른 능력이나 미사용 선택은 data 없이 성공 응답.
 * 독립 진영의 능력 처치 결과는 DAY 진입 후 game:private의 independentKills로 제공한다.
 * 바로 게임 종료 시에도 제공하며, 늑대 투표 및 마법사 추측 실패에 따른 자멸은 제외한다.
 * 탐정의 대상 선택도 data 없이 성공하며, 탐정 신원과 용의자는 DAY_ANNOUNCE부터 game:state의 detectiveReveals로 전체 공개한다.
 */
export type NightSubmitActionAckData = NightActionResult;

export interface NightWolfVotePayload {
  targetId: PlayerId;
}

export interface NightWolfProposePayload {
  targetId: PlayerId;
}

/* ---- 낮 ---- */

export interface DayVotePayload {
  /** 낮 투표는 한 번 제출하면 변경 불가 (확정사항) */
  choice: VoteChoice;
}

/* ---- 사격 (HUNTER / DICTATOR) ---- */

export interface AimPayload {
  /** 사격자가 지금 겨누는 대상. 선택 해제 시 null. 실제 사격은 hunter:shoot / dictator:shoot로 한다. */
  targetId: PlayerId | null;
}

export interface ShootPayload {
  /** 사냥꾼·독재자 모두 null 제출 불가. 시간 초과 미제출 시 사냥꾼은 사격 포기, 독재자는 본인 사망. 독재자는 자기 사격 불가. */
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
  /** 방장이 아닌 플레이어만 허용. 로비에서만 가능. */
  "room:setReady": (p: RoomSetReadyPayload, ack: AckCallback) => void;
  /** 로비에서만 허용. 방 안에서 중복되면 NICKNAME_TAKEN. */
  "room:setNickname": (p: RoomSetNicknamePayload, ack: AckCallback) => void;
  /** 로비에서만 허용. 다른 플레이어가 쓰는 색이면 COLOR_TAKEN. */
  "room:setColor": (p: RoomSetColorPayload, ack: AckCallback) => void;
  "room:leave": (ack: AckCallback) => void;
  /** 방장이 방을 닫는다. */
  "room:close": (ack: AckCallback) => void;
  /** 방장이 지정한 플레이어를 강퇴한다. */
  "room:kick": (p: RoomKickPayload, ack: AckCallback) => void;
  "room:updateSettings": (
    p: RoomUpdateSettingsPayload,
    ack: AckCallback<RoomUpdateSettingsAckData>,
  ) => void;
  "room:returnToLobby": (ack: AckCallback) => void;

  "game:start": (ack: AckCallback) => void;
  /* 재접속/새로고침 시 전체 상태 재요청 (AUTH-4) */
  "game:sync": (ack: AckCallback<GameSyncPayload>) => void;

  /* 게임 진행 */
  "mayor:vote": (p: MayorVotePayload, ack: AckCallback) => void;
  /** MAYOR_SUCCESSION에서 사망한 이전 시장만 허용한다. */
  "mayor:nominate": (p: MayorNominatePayload, ack: AckCallback) => void;

  /** NIGHT_ABILITY에서만 허용 */
  "night:submitAction": (
    p: NightSubmitActionPayload,
    ack: AckCallback<NightSubmitActionAckData | undefined>,
  ) => void;

  /** WOLF_VOTE에서만 허용 */
  "night:wolfVote": (p: NightWolfVotePayload, ack: AckCallback) => void;
  /** WOLF_VOTE에서만 허용. 마취된 늑대는 불가. 변경 가능하며 실제 투표로 집계하지 않는다. */
  "night:wolfPropose": (p: NightWolfProposePayload, ack: AckCallback) => void;

  "day:vote": (p: DayVotePayload, ack: AckCallback) => void;

  /** HUNTER에서 사격자만 허용. 서버 검증 후 방 전체에 shooter:aim을 브로드캐스트한다. */
  "hunter:aim": (p: AimPayload, ack: AckCallback) => void;
  /** DICTATOR에서 사격자만 허용. */
  "dictator:aim": (p: AimPayload, ack: AckCallback) => void;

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

export interface ShooterAimPayload {
  /** 늦게 도착한 이벤트를 걸러 내기 위한 페이즈. HUNTER / DICTATOR. */
  phase: Phase;
  shooterId: PlayerId;
  targetId: PlayerId | null;
}

/** 채팅 수신. channel로 UI 탭 분리 */
export interface ChatReceivedPayload {
  channel: ChatChannel;
  message: ChatMessage;
}

/** 실시간 득표·완료 현황. 개별 투표 대상은 포함하지 않는다. */
export type DayVoteProgressPayload = PublicDayVote;

/** 시장 투표 진행 현황 */
export interface MayorVoteProgressPayload {
  votedIds: PlayerId[];
  /** 시장 선거의 투표 현황 (낮 제거 투표와 별개) */
  votes: Record<PlayerId, PlayerId>;
}

/** 진행 중인 페이즈의 조기 종료로 마감이 단축된 경우의 알림. 낮은 10초 단축 (6.3). */
export interface TimerShortenedPayload {
  phase: Phase;
  phaseEndsAt: Timestamp;
  serverNow: Timestamp;
}

/** 기존 입장자에게 전달하는 새 플레이어 정보. 전체 방 상태는 포함하지 않는다. */
export type RoomJoinedPayload = LobbyPlayer;

/** 강퇴 대상과 기존 입장자가 해당 플레이어를 식별하기 위한 정보. */
export interface RoomKickedPayload {
  playerId: PlayerId;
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
  "room:kicked": (p: RoomKickedPayload) => void;

  /**
   * 공개 상태 전체 갱신 (방 전체 브로드캐스트).
   * 페이즈 진입 및 명시적 동기화 시 전송. 투표 진행과 타이머 단축은 별도 이벤트로 전송.
   */
  "game:state": (state: PublicGameState) => void;

  /**
   * 개인 상태 갱신 (해당 소켓에만).
   * 페이즈 진입·동기화 시, 또는 해당 플레이어의 개인 상태가 바뀔 때 전송.
   */
  "game:private": (state: PrivatePlayerState) => void;

  /** 낮 투표 진행 현황 (가벼운 증분 업데이트) */
  "day:voteProgress": (p: DayVoteProgressPayload) => void;
  "mayor:voteProgress": (p: MayorVoteProgressPayload) => void;
  "game:timerShortened": (p: TimerShortenedPayload) => void;

  /** 사격 페이즈에서 겨누는 대상이 바뀔 때마다 사격자 본인을 포함한 방 전체에 전송한다. */
  "shooter:aim": (p: ShooterAimPayload) => void;

  /* 채팅 */
  "chat:message": (p: ChatReceivedPayload) => void;

  /* 에러 (ack로 못 돌려주는 비동기 에러 등) */
  "server:error": (p: ServerErrorPayload) => void;
}

export type TypedServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

export type TypedServerSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;
