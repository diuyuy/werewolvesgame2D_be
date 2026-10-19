/**
 * 2D 마피아 게임 - GameState 타입 정의 (기능 명세 v0.5 기준)
 *
 * 구성
 *  1. 기본 식별자 / Phase / 진영 / 직업
 *  2. 방장 설정 (GameSettings)
 *  3. 서버 내부 상태 (GameState)  ← 단일 진실 공급원, 클라이언트로 그대로 보내지 않음
 *  4. 클라이언트 전송용 공개 상태 (PublicGameState)  ← 방 전체 브로드캐스트
 *  5. 클라이언트 전송용 개인 상태 (PrivatePlayerState) ← 해당 소켓에만 전송
 *
 * 시간 값은 모두 epoch ms(number), 제한 시간 설정은 초(seconds) 단위.
 */

/* =========================================================================
 * 1. 기본 타입
 * ========================================================================= */

export type PlayerId = string;
export type RoomId = string;
/** epoch milliseconds */
export type Timestamp = number;

export type Phase =
  | "LOBBY"
  | "ROLE_REVEAL"
  | "MAYOR_ELECTION"
  | "MAYOR_RESULT"
  | "NIGHT"
  | "NIGHT_RESULT"
  | "HUNTER"
  | "HUNTER_RESULT"
  | "DICTATOR"
  | "DICTATOR_RESULT"
  | "DAY" // 토론 + 투표 통합
  | "VOTE_RESULT"
  | "GAME_OVER";

/** 타이머가 있는 페이즈 (방장이 시간 설정 가능) */
export type TimedPhase = Extract<Phase, "NIGHT" | "MAYOR_ELECTION" | "DAY">;

export type Team = "CITIZEN" | "WEREWOLF" | "INDEPENDENT";

/** 7.1 시민 전용 */
export type CitizenRole = "DOCTOR" | "GUARD" | "HUNTER" | "DICTATOR" | "WITCH";
/** 7.2 늑대인간 전용 */
export type WerewolfRole = "BLACK_WOLF" | "FOG_WOLF" | "GRAY_WOLF";
/** 7.3 공용 (시민·늑대인간 어느 쪽에도 배정 가능) */
export type SharedRole = "CLONER" | "ANESTHETIST" | "GRAVEKEEPER";
/**
 * 7.4 독립 진영 고유 능력.
 * 명세상 "직업"은 아니지만, 한 사용자가 하나만 가지므로 같은 슬롯으로 취급한다.
 */
export type IndependentRole = "WHITE_WOLF" | "WIZARD";

export type RoleId = CitizenRole | WerewolfRole | SharedRole | IndependentRole;

export type GameMode = "BLIND" | "ACCUSATION";

/** 낮 투표 선택지: 생존자 또는 건너뛰기 */
export type VoteChoice = PlayerId | "SKIP";

/* =========================================================================
 * 2. 방장 설정 (4.1)
 * ========================================================================= */

export interface TeamCounts {
  citizen: number;
  werewolf: number;
  independent: number;
}

/**
 * 진영별 직업 배정 수. 진영 인원 수 - 직업 합계 = 일반 시민/일반 늑대인간 수.
 * 공용 직업은 citizen / werewolf 양쪽에 각각 지정할 수 있다.
 */
export interface RoleCounts {
  citizen: Partial<Record<CitizenRole | SharedRole, number>>;
  werewolf: Partial<Record<WerewolfRole | SharedRole, number>>;
  independent: Partial<Record<IndependentRole, number>>;
}

export interface GameModes {
  blind: boolean;
  accusation: boolean;
}

/** 페이즈별 제한 시간 (초) */
export type PhaseDurations = Record<TimedPhase, number>;

export interface GameSettings {
  teamCounts: TeamCounts;
  roleCounts: RoleCounts;
  modes: GameModes;
  phaseDurations: PhaseDurations;
}

/* =========================================================================
 * 3. 서버 내부 상태
 * ========================================================================= */

export type DeathCause =
  | "WOLF_ATTACK"
  | "WHITE_WOLF_ATTACK"
  | "DEATH_POTION"
  | "DAY_VOTE"
  | "HUNTER_SHOT"
  | "DICTATOR_SHOT"
  | "DICTATOR_BACKFIRE" // 독재자가 시민을 쏴서 본인도 사망
  | "WIZARD_GUESS"
  | "WIZARD_BACKFIRE"; // 마법사 추측 실패

/** 서버 기록용 사망 정보 */
export interface DeathRecord {
  playerId: PlayerId;
  cause: DeathCause;
  day: number;
  phase: Phase;
  /** 사망 시점의 진영 (감염자는 WEREWOLF) */
  teamAtDeath: Team;
  roleAtDeath: RoleId | null;
}

/** 직업별 능력 사용 상태 (판별 유니온) */
export type AbilityState =
  | {
      role: "DOCTOR";
      lastHealTargetId: PlayerId | null;
      lastHealDay: number | null;
    }
  | { role: "GUARD" }
  | { role: "HUNTER" }
  | { role: "DICTATOR"; used: boolean }
  | { role: "WITCH"; healPotionUsed: boolean; deathPotionUsed: boolean }
  | { role: "BLACK_WOLF"; used: boolean }
  | { role: "FOG_WOLF"; used: boolean }
  | { role: "GRAY_WOLF"; used: boolean }
  | { role: "CLONER"; used: boolean }
  | { role: "ANESTHETIST"; used: boolean }
  | { role: "GRAVEKEEPER" }
  | { role: "WHITE_WOLF"; lastUsedDay: number | null }
  | { role: "WIZARD" };

export interface PlayerState {
  id: PlayerId;
  nickname: string;
  connected: boolean;
  seatIndex: number;

  /** 현재 진영 (검은 늑대 감염 시 WEREWOLF로 변경) */
  team: Team;
  /** 게임 시작 시 배정된 진영 */
  originalTeam: Team;
  /** 현재 직업. 일반 시민/일반 늑대인간 또는 감염으로 직업을 잃은 경우 null */
  role: RoleId | null;
  /** 게임 시작 시 배정된 직업 */
  originalRole: RoleId | null;
  /** 전날 밤 검은 늑대에게 감염되었는지 */
  infectedLastNight: boolean;

  ability: AbilityState | null;

  alive: boolean;
  death: DeathRecord | null;
}

export type WizardGuess =
  | { kind: "TEAM"; team: Team }
  | { kind: "ROLE"; role: RoleId };

/** 밤에 제출하는 직업 능력 (지목/늑대 투표는 별도 필드) */
export type NightAction =
  | { type: "DOCTOR_HEAL"; targetId: PlayerId }
  | { type: "GUARD_INVESTIGATE"; targetId: PlayerId }
  /** 밤에 발동만 하고, 사격 대상은 DICTATOR 페이즈에서 선택 */
  | { type: "DICTATOR_ACTIVATE" }
  | { type: "WITCH_HEAL_POTION" }
  | { type: "WITCH_DEATH_POTION"; targetId: PlayerId }
  /** 늑대 투표 결과 대상에게 적용 */
  | { type: "BLACK_WOLF_INFECT" }
  | { type: "FOG_WOLF_ACTIVATE" }
  | { type: "GRAY_WOLF_ACTIVATE" }
  | { type: "CLONER_ACTIVATE" }
  | { type: "ANESTHETIST_SEDATE"; targetId: PlayerId }
  | { type: "GRAVEKEEPER_INVESTIGATE"; targetId: PlayerId }
  | { type: "WHITE_WOLF_KILL"; targetId: PlayerId }
  | { type: "WIZARD_PROTECT" }
  | { type: "WIZARD_GUESS"; targetId: PlayerId; guess: WizardGuess };

export type NightActionType = NightAction["type"];

export interface ChatMessage {
  id: string;
  senderId: PlayerId;
  text: string;
  sentAt: Timestamp;
}

export interface NightState {
  day: number;
  /** 밤 입력을 확정한 생존자. 확정 전에는 능력·투표·지목 수정 가능 */
  readyIds: PlayerId[];
  /** 늑대 진영(하얀 늑대 포함) 제거 투표: 투표자 → 대상 */
  wolfVotes: Record<PlayerId, PlayerId>;
  wolfChat: ChatMessage[];
  /** 능력 보유자 → 제출한 능력. 미제출은 키 없음 */
  actions: Record<PlayerId, NightAction>;
  /** 지목 모드: 지목자 → 대상 (자기 자신 불가) */
  accusations: Record<PlayerId, PlayerId>;
}

/** 밤 처리 결과로 다음 낮에 적용될 효과 */
export interface PendingDayEffects {
  fog: boolean;
  grayWolf: boolean;
  /** 마취된 플레이어 (낮 투표 불가) */
  sedatedIds: PlayerId[];
  /** 복제술사 효과가 적용된 투표자 (투표 수 ×2) */
  clonerIds: PlayerId[];
  /** DICTATOR 페이즈에서 사격할 독재자 */
  dictatorId: PlayerId | null;
  /** 검은 늑대에게 감염된 사용자 있을 시 공지 */
  infectionNotice: boolean | null;
  /** 지목 모드 공지. null이면 공지 없음 (모드 꺼짐 또는 생존 늑대 1명) */
  accusationNotice: AccusationNotice | null;
}

export type AccusationNotice = "WEREWOLF_ACCUSED" | "NO_WEREWOLF_ACCUSED";

export interface MayorElectionState {
  votes: Record<PlayerId, PlayerId>;
}

export interface DayState {
  day: number;
  votes: Record<PlayerId, VoteChoice>;
  /** 10초 단축이 이미 적용되었는지 (페이즈당 1회) */
  timerShortened: boolean;
}

export interface VoteTally {
  /** 대상별 가중치 합 (시장 1.5, 복제술사 ×2 반영) */
  byTarget: Record<PlayerId, number>;
  skip: number;
  /** 과반 기준이 된 생존자 수 */
  aliveCount: number;
}

export interface VoteResult {
  day: number;
  killedId: PlayerId | null;
  tally: VoteTally;
  votes: Record<PlayerId, VoteChoice>;
  fog: boolean;
}

export interface NightResult {
  day: number;
  deaths: DeathRecord[];
}

export interface ShooterPhaseState {
  shooterId: PlayerId;
  targetId: PlayerId | null;
}

export type InvestigationResult = {
  day: number;
  source: "GUARD" | "GRAVEKEEPER";
  targetId: PlayerId;
  team: Team;
  role: RoleId | null;
};

/** 플레이어 개인에게만 전달되는 알림 */
export type PrivateNotice =
  | { type: "INVESTIGATION"; result: InvestigationResult }
  | { type: "SEDATED"; day: number }
  | { type: "INFECTED"; day: number }
  | {
      type: "WIZARD_GUESS_RESULT";
      day: number;
      targetId: PlayerId;
      success: boolean;
    };

export type Winner =
  | { team: "CITIZEN" }
  | { team: "WEREWOLF" }
  | { team: "INDEPENDENT"; playerId: PlayerId };

export interface GameOverInfo {
  winner: Winner;
  winnerIds: PlayerId[];
  endedAt: Timestamp;
}

/** 서버 내부 전체 게임 상태. 이 객체 자체는 절대 클라이언트로 보내지 않는다. */
export interface GameState {
  roomId: RoomId;
  hostId: PlayerId;
  settings: GameSettings;

  phase: Phase;
  phaseStartedAt: Timestamp;
  /** 타이머 없는 페이즈는 null */
  phaseEndsAt: Timestamp | null;
  /** 1일차부터 시작. 밤/낮이 같은 day 값을 공유 (N일차 밤 → N일차 낮) */
  day: number;

  players: Record<PlayerId, PlayerState>;
  /** 좌석 순서 */
  seatOrder: PlayerId[];

  mayorId: PlayerId | null;

  mayorElection: MayorElectionState | null;
  night: NightState | null;
  dayVote: DayState | null;
  hunter: ShooterPhaseState | null;
  dictator: ShooterPhaseState | null;

  pendingDayEffects: PendingDayEffects;
  lastNightResult: NightResult | null;
  lastVoteResult: VoteResult | null;

  deaths: DeathRecord[];
  privateNotices: Record<PlayerId, PrivateNotice[]>;

  gameOver: GameOverInfo | null;
}

/* =========================================================================
 * 4. 공개 상태 (방 전체 브로드캐스트)
 *    - 비공개 진영/직업/능력 사용 여부 등은 포함하지 않는다.
 * ========================================================================= */

export interface PublicPlayer {
  id: PlayerId;
  nickname: string;
  seatIndex: number;
  connected: boolean;
  alive: boolean;
  isMayor: boolean;
  isHost: boolean;
  /**
   * 사망 시 공개 진영.
   * 일반 모드: 사망자는 Team, 생존자는 null / 블라인드 모드: 항상 null
   */
  revealedTeam: Team | null;
}

/** 공개용 사망 정보 (사망 원인 포함, 직업 제외) */
export interface PublicDeath {
  playerId: PlayerId;
  cause: DeathCause;
  /** 블라인드 모드면 null */
  team: Team | null;
}

export interface PublicDayVote {
  /** 투표를 완료한 플레이어 (안개여도 완료 여부는 공개 - 타이머 단축 반영용) */
  votedIds: PlayerId[];
  /** 누가 누구에게 투표했는지. 안개면 null */
  votes: Record<PlayerId, VoteChoice> | null;
  fog: boolean;
  timerShortened: boolean;
}

export interface PublicVoteResult {
  killed: PublicDeath | null;
  /** 안개면 null */
  tally: VoteTally | null;
  /** 안개면 null */
  votes: Record<PlayerId, VoteChoice> | null;
  fog: boolean;
}

export interface PublicShotResult {
  shooterId: PlayerId;
  /** 사격 포기면 null. */
  targetId: PlayerId | null;
  /** 이번 사격으로 사망한 플레이어. 사격 포기면 빈 배열. */
  deaths: PublicDeath[];
}

export interface PublicGameOver {
  winner: Winner;
  winnerIds: PlayerId[];
  /** 게임 종료 시 전원 직업 공개 (블라인드 모드 포함) */
  reveals: Array<{
    playerId: PlayerId;
    team: Team;
    originalTeam: Team;
    role: RoleId | null;
    originalRole: RoleId | null;
  }>;
}

export interface PublicGameState {
  roomId: RoomId;
  phase: Phase;
  day: number;
  phaseStartedAt: Timestamp;
  phaseEndsAt: Timestamp | null;
  /** 클라이언트 타이머 보정용 서버 현재 시각 */
  serverNow: Timestamp;

  modes: GameModes;
  players: PublicPlayer[];
  mayorId: PlayerId | null;

  /** MAYOR_ELECTION 중 투표 완료자 */
  mayorElectionVotedIds: PlayerId[] | null;
  /** DAY 페이즈 중에만 값 존재 */
  dayVote: PublicDayVote | null;
  /** DAY 시작 시 지목 모드 공지. 표시 안 하는 경우 null */
  accusationNotice: AccusationNotice | null;
  /** 검은 늑대에게 감염된 사용자가 있는지. 있으면 true */
  infectionNotice: boolean;
  /** 회색 늑대 효과로 낮 시간이 1분으로 고정되었는지 */
  grayWolfActive: boolean;

  lastNightResult: {
    lastNightDeaths: PublicDeath[];
    protectedId: string | null;
    healedIds: string[];
  } | null;
  lastVoteResult: PublicVoteResult | null;
  lastShotResult: PublicShotResult | null;
  /** HUNTER / DICTATOR 페이즈의 사격자 (공개 범위는 [확인 필요]) */
  shooterId: PlayerId | null;

  gameOver: PublicGameOver | null;
}

/* =========================================================================
 * 5. 개인 상태 (해당 플레이어 소켓에만 전송)
 * ========================================================================= */

/** 클라이언트 UI용 능력 상태 (남은 횟수, 오늘 밤 사용 가능 여부) */
export interface PrivateAbilityView {
  role: RoleId;
  /** 오늘 밤 사용 가능 여부 (쿨다운, 2일차 제한, 사용 완료 등을 서버가 판단) */
  availableTonight: boolean;
  /** 1회성 능력의 남은 횟수. 무제한이면 null */
  remainingUses: number | null;
  /** 마녀 전용 */
  witchPotions?: { heal: boolean; death: boolean };
  /** 의사 전용: 오늘 밤 선택 불가한 대상 (어제 치료 대상) */
  blockedTargetIds?: PlayerId[];
}

export interface PrivateNightView {
  /** true이면 능력·투표·지목 수정 불가 (늑대 채팅은 가능) */
  ready: boolean;
  /** 내가 제출한 능력 */
  submittedAction: NightAction | null;
  /** 지목 모드: 내가 지목한 대상 */
  accusationTargetId: PlayerId | null;
  /** 늑대 진영(하얀 늑대 포함)만: 늑대 투표 현황 */
  wolfVotes: Record<PlayerId, PlayerId> | null;
  /** 늑대 진영만: 늑대 채팅 */
  wolfChat: ChatMessage[] | null;
}

export interface PrivatePlayerState {
  playerId: PlayerId;
  team: Team;
  role: RoleId | null;
  lastNightInfected: boolean;

  /**
   * 내가 알고 있는 늑대인간 목록 (늑대 진영 + 하얀 늑대에게만 제공).
   * 하얀 늑대도 늑대들에게는 "같은 편"으로 포함된다.
   */
  knownWolfIds: PlayerId[] | null;

  ability: PrivateAbilityView | null;
  /** 지목 모드 사용 가능 여부 (시민 진영 + 마법사, 감염자 제외) */
  canAccuse: boolean;

  /** NIGHT 페이즈 중에만 값 존재 */
  night: PrivateNightView | null;

  /** 현재 낮 투표에서의 내 상태 */
  myDayVote: VoteChoice | null;
  myMayorVote: PlayerId | null;
  /** 이번 낮 마취 상태 (투표 불가) */
  sedated: boolean;
  /** 이번 낮 내 투표 가중치 (시장 1.5 × 복제술사 2 반영) */
  voteWeight: number;

  /** HUNTER/DICTATOR 페이즈에서 내가 사격자인지 */
  isShooter: boolean;

  /** 경비병/묘지기 조사 결과 누적 */
  investigations: InvestigationResult[];
  /** 아직 확인하지 않은 개인 알림 */
  notices: PrivateNotice[];
}
