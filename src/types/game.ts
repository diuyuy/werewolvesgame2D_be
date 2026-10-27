/**
 * 2D 마피아 게임 - GameState 타입 정의 (기능 명세 v0.6 기준)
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
/** 플레이어가 로비에서 고르는 망토 색. 방 안에서 중복 불가. */
export type PlayerColor =
  | "red"
  | "blue"
  | "green"
  | "yellow"
  | "purple"
  | "orange"
  | "pink"
  | "sky"
  | "teal"
  | "lime"
  | "brown"
  | "gray"
  | "black"
  | "white";
/** 기본 색상 배정 및 색 선택 UI에 사용하는 순서. */
export const PLAYER_COLORS = [
  "red", "blue", "green", "yellow", "purple", "orange", "pink",
  "sky", "teal", "lime", "brown", "gray", "black", "white",
] as const satisfies readonly PlayerColor[];

export const MAX_ROOM_PLAYERS = PLAYER_COLORS.length;

export type RoomId = string;
/** epoch milliseconds */
export type Timestamp = number;

export type Phase =
  | "LOBBY"
  | "ROLE_REVEAL"
  | "MAYOR_ELECTION"
  | "MAYOR_RESULT"
  | "MAYOR_SUCCESSION"
  | "MAYOR_SUCCESSION_RESULT"
  | "WOLF_VOTE"
  | "NIGHT_ABILITY"
  | "NIGHT_RESULT"
  | "HUNTER"
  | "HUNTER_RESULT"
  | "DICTATOR"
  | "DICTATOR_RESULT"
  | "DAY_ANNOUNCE" // 마법사 보호·감염·밀고자·엔지니어·탐정 공지 연출 (내용 없으면 생략)
  | "DAY" // 토론 + 투표 통합
  | "VOTE_RESULT"
  | "GAME_OVER";

/** 타이머가 있는 페이즈 (방장이 시간 설정 가능) */
export type TimedPhase = Extract<
  Phase,
  "MAYOR_ELECTION" | "MAYOR_SUCCESSION" | "WOLF_VOTE" | "NIGHT_ABILITY" | "DAY"
>;

export type Team = "CITIZEN" | "WEREWOLF" | "INDEPENDENT";
/** 전체 공개 전용. 실제 진영과 조사 결과에는 사용하지 않는다. */
export type PublicTeam = Team | "unknown";

/** 7.1 시민 전용 */
export type CitizenRole =
  | "DOCTOR"
  | "GUARD"
  | "HUNTER"
  | "DICTATOR"
  | "WITCH"
  | "DETECTIVE";
/** 7.2 늑대인간 전용 */
export type WerewolfRole = "BLACK_WOLF" | "GRAY_WOLF";
/** 7.3 공용 (시민·늑대인간 어느 쪽에도 배정 가능) */
export type SharedRole =
  | "ANESTHETIST"
  | "GRAVEKEEPER"
  | "AGITATOR"
  | "INFORMANT"
  | "ENGINEER"
  | "COWBOY";
/**
 * 7.4 독립 진영 고유 능력.
 * 명세상 "직업"은 아니지만, 한 사용자가 하나만 가지므로 같은 슬롯으로 취급한다.
 */
export type IndependentRole = "WHITE_WOLF" | "WIZARD" | "ASSASSIN";

export type RoleId = CitizenRole | WerewolfRole | SharedRole | IndependentRole;

export type GameMode = "BLIND";

/** 낮 투표 선택지: 생존자 또는 건너뛰기 */
export type VoteChoice = PlayerId | "SKIP";

/* =========================================================================
 * 2. 방장 설정 (4.1)
 * ========================================================================= */

/** 독립 진영 인원 수는 RoleSettings.independent에서 활성화된 역할 수로 계산한다. */
export interface TeamCounts {
  citizen: number;
  werewolf: number;
}

/**
 * 게임당 각 직업 및 독립 진영 역할은 최대 1명만 배정한다.
 * 공용 직업은 사용 여부만 선택하며, 서버가 시민·늑대인간의 남는 자리에 무작위 배정한다.
 * 진영 인원 수 - 해당 진영에 배정된 직업 수 = 일반 시민/일반 늑대인간 수.
 */
export interface RoleSettings {
  citizen: Record<CitizenRole, boolean>;
  werewolf: Record<WerewolfRole, boolean>;
  shared: Record<SharedRole, boolean>;
  independent: Record<IndependentRole, boolean>;
}

export interface GameModes {
  blind: boolean;
}

/** 페이즈별 제한 시간 (초) */
export type PhaseDurations = Record<TimedPhase, number>;

export interface GameSettings {
  /** 방 최대 인원. 방장이 로비에서 바꾼다. */
  maxPlayers: number;
  teamCounts: TeamCounts;
  roles: RoleSettings;
  modes: GameModes;
  phaseDurations: PhaseDurations;
}

/* =========================================================================
 * 3. 서버 내부 상태
 * ========================================================================= */

export type DeathCause =
  | "WOLF_ATTACK"
  | "WHITE_WOLF_ATTACK"
  | "ASSASSIN_ATTACK"
  | "DEATH_POTION"
  | "DAY_VOTE"
  | "HUNTER_SHOT"
  | "DICTATOR_SHOT"
  | "DICTATOR_BACKFIRE" // 독재자가 시민을 쏘거나 시간 내 미사격하여 본인 사망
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
  /** 회색 늑대 효과로 전체 공개 진영을 숨김. 생략하면 false이며 이후에도 유지한다. */
  hideTeam?: boolean;
}

/** 직업별 능력 사용 상태 (판별 유니온) */
export type AbilityState =
  | {
      role: "DOCTOR";
      lastHealTargetId: PlayerId | null;
      lastHealDay: number | null;
    }
  | { role: "GUARD" }
  | { role: "DETECTIVE" }
  | { role: "HUNTER" }
  | { role: "DICTATOR"; used: boolean }
  | { role: "WITCH"; healPotionUsed: boolean; deathPotionUsed: boolean }
  | { role: "BLACK_WOLF"; used: boolean }
  | { role: "GRAY_WOLF"; lastUsedDay: number | null }
  | {
      role: "ANESTHETIST";
      /** 마취 등으로 미사용한 밤에는 갱신하지 않는다. */
      lastSedateTargetId: PlayerId | null;
      lastSedateDay: number | null;
    }
  | { role: "GRAVEKEEPER" }
  | { role: "AGITATOR" }
  /** 밤 결과 처리 시 used를 true로 변경. 실제 공개는 DAY_ANNOUNCE 시작 시 수행 */
  | { role: "INFORMANT"; used: boolean }
  | { role: "ENGINEER" }
  | { role: "COWBOY"; lastUsedDay: number | null }
  | { role: "WHITE_WOLF"; lastUsedDay: number | null }
  | { role: "WIZARD" }
  | { role: "ASSASSIN" };

export interface PlayerState {
  id: PlayerId;
  nickname: string;
  /** 로비에서 선택한 색상. 게임 중에도 유지한다. */
  color: PlayerColor;
  /** 방장의 준비 상태는 게임 시작 조건에서 무시한다. */
  ready: boolean;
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
  lastNightInfected: boolean;

  ability: AbilityState | null;
  /** 본인에게만 공개하는 조사 당시 결과의 누적 스냅샷. */
  investigations: InvestigationResult[];
  /** 독립 진영의 능력 처치 성공 당시 진영·직업의 누적 스냅샷. DAY 진입 후 제공한다. */
  independentKills: IndependentKillResult[];

  alive: boolean;
  death: DeathRecord | null;
}

export type WizardGuess =
  | { kind: "TEAM"; team: Team }
  | { kind: "ROLE"; role: RoleId };

/** NIGHT_ABILITY에서 제출하는 능력. null은 능력 미사용. 늑대 투표는 별도 페이즈 */
export type NightAction =
  | null
  | { type: "DOCTOR_HEAL"; targetId: PlayerId }
  | { type: "GUARD_INVESTIGATE"; targetId: PlayerId }
  | { type: "DETECTIVE_WATCH"; targetId: PlayerId }
  /** 밤에 발동만 하고, 사격 대상은 DICTATOR 페이즈에서 선택 */
  | { type: "DICTATOR_ACTIVATE" }
  | { type: "WITCH_HEAL_POTION" }
  | { type: "WITCH_DEATH_POTION"; targetId: PlayerId }
  /** 늑대 투표 결과 대상에게 적용 */
  | { type: "BLACK_WOLF_INFECT" }
  /** 이어지는 낮 투표 사망자의 공개 진영을 숨김. 대상 선택 없음. */
  | { type: "GRAY_WOLF_HIDE" }
  | { type: "ANESTHETIST_SEDATE"; targetId: PlayerId }
  | { type: "GRAVEKEEPER_INVESTIGATE"; targetId: PlayerId }
  | { type: "AGITATOR_AGITATE"; targetId: PlayerId }
  | { type: "INFORMANT_REVEAL"; targetId: PlayerId }
  | { type: "ENGINEER_INSTALL"; targetId: PlayerId }
  | { type: "COWBOY_LASSO"; targetId: PlayerId }
  | { type: "WHITE_WOLF_KILL"; targetId: PlayerId }
  | { type: "ASSASSIN_KILL"; targetId: PlayerId }
  | { type: "WIZARD_PROTECT" }
  | { type: "WIZARD_GUESS"; targetId: PlayerId; guess: WizardGuess };

export type NightActionType = NonNullable<NightAction>["type"];

export interface ChatMessage {
  id: string;
  senderId: PlayerId;
  text: string;
  sentAt: Timestamp;
}

/** DAY_ANNOUNCE부터 전체 공개. 순서는 무작위이며 실제 범인을 구분하지 않는다. */
export interface DetectiveReveal {
  detectiveId: PlayerId;
  day: number;
  targetId: PlayerId;
  suspectIds: PlayerId[];
}

/** 서버 전용. 밤에 후보를 확정하고 낮 공지 판정 직전에 한 번만 추첨한다. */
export interface DetectiveCase {
  detectiveId: PlayerId;
  targetId: PlayerId;
  culpritIds: PlayerId[];
  result: DetectiveReveal | null;
}

export interface NightState {
  day: number;
  /** 이번 밤 늑대 투표·능력 사용 불가. 낮 투표에는 영향 없음 */
  sedatedIds: PlayerId[];
  detectiveCases: DetectiveCase[];
  wolfVote: {
    /** WOLF_VOTE 시작 시 생존한 늑대 및 하얀 늑대. 마취·투표 여부 무관. */
    initialWolfIds: PlayerId[];
    /** 하얀 늑대 포함. 투표자 → 대상 */
    votes: Record<PlayerId, PlayerId>;
    /** 제안자 → 최신 대상. 실제 투표·집계·조기 종료에는 반영하지 않는다. */
    proposals: Record<PlayerId, PlayerId>;
    chat: ChatMessage[];
    /** WOLF_VOTE 종료 시 확정. 유효 투표가 없으면 null */
    resolvedTargetId: PlayerId | null;
    resolved: boolean;
  };
  ability: {
    /** 능력 보유자 → 제출한 능력. 미사용자도 키를 포함하며 값은 null */
    actions: Record<PlayerId, NightAction>;
  };
}

export interface PendingNightEffects {
  /** 마취가 적용될 밤 (선택한 밤의 다음 day) */
  day: number;
  sedatedIds: PlayerId[];
}

/** 밤 처리 완료 후 진영·직업의 스냅샷. 사망한 대상도 포함 */
export interface InformantReveal {
  targetId: PlayerId;
  team: Team;
  role: RoleId | null;
}

export interface EngineerDetection {
  targetId: PlayerId;
  /** 유효한 능력 사용만 포함. 늑대 투표는 제외 [확인 필요] */
  usedAbility: boolean;
}

/** 밤 처리 결과로 이어지는 낮 한 번에 적용. 낮이 끝나면 초기화 */
export interface PendingDayEffects {
  /** 서버 전용. 이번 낮 투표 사망자에만 적용하고 투표 종료 시 소모한다. */
  hideVoteDeathTeam: boolean;
  /** DAY 진입 시 생존 여부를 확인할 올가미 예약 대상. 카우보이 사망과 무관하게 유지한다. */
  lassoTargetId: PlayerId | null;
  /** 대상별 선동 표 합계. 밤 사망 대상의 효과는 제거 */
  agitationVotes: Record<PlayerId, number>;
  /** DICTATOR 페이즈에서 사격할 독재자. 게임당 최대 1명 */
  dictatorId: PlayerId | null;
  /** 의사·마녀의 치료 없이 마법사 자기 보호로 공격을 막았으면 전체 공지 */
  wizardShieldNotice: boolean;
  /** 검은 늑대 감염 성공 시 전체 공지 */
  infectionNotice: boolean;
  /** DAY_ANNOUNCE부터 공개. 밤 처리 완료 후 스냅샷 */
  informantReveals: InformantReveal[];
  /** DAY_ANNOUNCE부터 공개. 같은 대상은 중복 제거 */
  engineerDetections: EngineerDetection[];
  /** DAY_ANNOUNCE부터 전체 공개하며 DAY까지 유지 */
  detectiveReveals: DetectiveReveal[];
}

export interface MayorElectionState {
  votes: Record<PlayerId, PlayerId>;
}

export interface MayorSuccessionState {
  previousMayorId: PlayerId;
  /** 비공개. 첫 유효 제출로 확정하며, 미제출 시 종료 시점에 랜덤 선택한다. */
  targetId: PlayerId | null;
  submitted: boolean;
  nextPhase: "DAY" | "WOLF_VOTE";
}

export interface DayState {
  day: number;
  /** 이번 낮 투표 불가 대상. DAY 진입 시 확정한다. */
  lassoedIds: PlayerId[];
  votes: Record<PlayerId, VoteChoice>;
  /** 10초 단축이 이미 적용되었는지 (페이즈당 1회) */
  timerShortened: boolean;
}

export interface VoteTally {
  /** 대상별 득표 합계 (선동 표 + 시장 가중치 반영) */
  byTarget: Record<PlayerId, number>;
  skip: number;
  /** 과반 기준이 된 생존자 수 */
  aliveCount: number;
}

export interface VoteResult {
  day: number;
  killedId: PlayerId | null;
  tally: VoteTally;
  /** 서버 내부 기록. 공개 상태로 전송하지 않는다. */
  votes: Record<PlayerId, VoteChoice>;
}

export interface NightResult {
  day: number;
  deaths: DeathRecord[];
  /** 이번 밤 의사의 치료 대상. */
  protectedId: PlayerId | null;
  /** 마녀 회복의 물약으로 이번 밤 사망을 피한 대상. */
  healedIds: PlayerId[];
}

export interface ShooterPhaseState {
  shooterId: PlayerId;
  targetId: PlayerId | null;
}

export interface HunterPhaseState extends ShooterPhaseState {
  /** 첫 유효 사격 제출 여부. null 제출은 불가하며, 시간 초과 미제출은 사격 포기. */
  submitted: boolean;
}

export interface DictatorPhaseState extends ShooterPhaseState {
  /** 첫 유효 사격 제출 여부. 자기 사격·null 제출은 불가하며, 시간 초과 미제출은 독재자 본인 사망. */
  submitted: boolean;
}

export type InvestigationResult = {
  day: number;
  source: "GUARD" | "GRAVEKEEPER";
  targetId: PlayerId;
  team: Team;
  role: RoleId | null;
};

/** 독립 진영 본인의 능력으로 처치한 대상의 사망 당시 진영·직업. 늑대 투표·자멸 제외. */
export interface IndependentKillResult {
  day: number;
  targetId: PlayerId;
  team: Team;
  role: RoleId | null;
}

/** 밤 능력 제출 ack로 반환하는 즉시 결과. 별도 개인 알림 이벤트는 없다. */
export type NightActionResult = {
  type: "INVESTIGATION";
  result: InvestigationResult;
};

export type Winner =
  | { team: "CITIZEN" }
  | { team: "WEREWOLF" }
  | { team: "INDEPENDENT"; playerId: PlayerId }
  /** 전원 사망으로 승자가 없는 무승부 */
  | { team: "DRAW" };

export interface GameOverInfo {
  winner: Winner;
  winnerIds: PlayerId[];
  endedAt: Timestamp;
}

/** 서버 내부 전체 게임 상태. 이 객체 자체는 절대 클라이언트로 보내지 않는다. */
export interface GameState {
  roomId: RoomId;
  /** 방 코드가 있는 경우 설정한다. */
  roomCode: string;
  hostId: PlayerId;
  settings: GameSettings;

  phase: Phase;
  phaseStartedAt: Timestamp;
  /** 타이머 없는 페이즈는 null */
  phaseEndsAt: Timestamp | null;
  /** 1일차부터 시작. 낮/밤이 같은 day 값을 공유 (N일차 낮 → N일차 밤) */
  day: number;

  players: Record<PlayerId, PlayerState>;
  /** 좌석 순서 */
  seatOrder: PlayerId[];

  /** 사망 시 공석. 승계 또는 독재자 사격 성공 시 교체한다. */
  mayorId: PlayerId | null;
  /** 승계를 기다리는 사망한 이전 시장. 독재자 취임 시 취소한다. */
  pendingMayorId: PlayerId | null;
  mayorSuccession: MayorSuccessionState | null;

  mayorElection: MayorElectionState | null;
  night: NightState | null;
  dayVote: DayState | null;
  hunter: HunterPhaseState | null;
  dictator: DictatorPhaseState | null;

  /** 연쇄 사망 시 사냥꾼 사격 대기열. 현재 사격자는 hunter에 보관 */
  pendingHunterIds: PlayerId[];
  pendingNightEffects: PendingNightEffects | null;
  pendingDayEffects: PendingDayEffects;
  lastNightResult: NightResult | null;
  lastVoteResult: VoteResult | null;

  deaths: DeathRecord[];

  gameOver: GameOverInfo | null;
}

/* =========================================================================
 * 4. 공개 상태 (방 전체 브로드캐스트)
 *    - 비공개 정보는 제외. 밤의 마취 대상 및 밀고자·엔지니어 공개 정보는 예외.
 * ========================================================================= */

export interface PublicPlayer {
  id: PlayerId;
  nickname: string;
  /** 로비에서 고른 색. 게임 중에는 바뀌지 않는다. */
  color: PlayerColor;
  seatIndex: number;
  connected: boolean;
  alive: boolean;
  isMayor: boolean;
  isHost: boolean;
  /**
   * 사망 시 공개 진영.
   * 일반 모드: 사망자는 Team (회색 늑대 효과 시 unknown), 생존자는 null.
   * 블라인드 모드: 회색 늑대 효과보다 우선하여 항상 null.
   */
  revealedTeam: PublicTeam | null;
}

/** 공개용 사망 정보 (사망 원인 및 사냥꾼 여부 포함) */
export interface PublicDeath {
  playerId: PlayerId;
  cause: DeathCause;
  isHunter: boolean;
  /** 회색 늑대 효과 시 unknown. 블라인드 모드면 우선하여 null. */
  team: PublicTeam | null;
  /** 독립 진영은 직업이 곧 진영이므로 함께 공개한다. 독립 진영이 아니거나 진영 숨김·블라인드 적용 시 null */
  independentRole: IndependentRole | null;
}

export interface PublicDayVote {
  /** 투표 완료 여부만 공개. 개별 투표 대상은 비공개 */
  votedIds: PlayerId[];
  /** 실시간 대상별 득표 및 건너뛰기 합계 */
  tally: VoteTally;
  timerShortened: boolean;
}

export interface PublicVoteResult {
  killed: PublicDeath | null;
  /** 최종 득표 합계. 개별 투표 대상은 비공개 */
  tally: VoteTally;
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
  /** 사망자를 포함한 현재 진영별 총인원. 감염 시 변경된 진영으로 집계하며 블라인드 모드에서는 null. */
  aliveTeamCounts: {
    citizen: number;
    werewolf: number;
    whiteWolf: number;
    assassin: number;
    wizard: number;
  } | null;
  players: PublicPlayer[];
  mayorId: PlayerId | null;

  /** WOLF_VOTE / NIGHT_ABILITY 중 이번 밤 마취된 사용자. 그 외에는 빈 배열 */
  sedatedIds: PlayerId[];

  /** 승계 진행·결과 페이즈에서만 공개. 제출 대상은 결과에서만 공개한다. */
  mayorSuccession: {
    previousMayorId: PlayerId;
    successorId: PlayerId | null;
  } | null;

  /** MAYOR_ELECTION 중 투표 완료자 */
  mayorElectionVotedIds: PlayerId[] | null;
  /** DAY 페이즈 중에만 값 존재 */
  dayVote: PublicDayVote | null;
  /** DAY에서만 공개하는 올가미 대상. 그 외에는 빈 배열. */
  lassoedIds: PlayerId[];
  /**
   * 지난밤 마법사가 자기 보호로 공격을 막아냈으면 true.
   * 마법사가 누구인지, 어떤 공격이었는지는 공개하지 않는다. DAY_ANNOUNCE 시작 전에는 false.
   */
  wizardShieldNotice: boolean;
  /** DAY_ANNOUNCE부터 공개. 검은 늑대 감염 성공 시 true */
  infectionNotice: boolean;
  /** DAY_ANNOUNCE 전에는 빈 배열. 블라인드 모드에서도 공개 */
  informantReveals: InformantReveal[];
  /** DAY_ANNOUNCE 전에는 빈 배열. 감지 대상과 사용 여부만 공개 */
  engineerDetections: EngineerDetection[];
  /** DAY_ANNOUNCE 전에는 빈 배열. 탐정 신원과 용의자를 블라인드 모드에서도 공개 */
  detectiveReveals: DetectiveReveal[];

  lastNightResult: {
    lastNightDeaths: PublicDeath[];
    /** 의사가 치료한 대상 */
    protectedId: PlayerId | null;
    /** 마녀의 치료의 물약으로 치료된 대상 목록 */
    healedIds: PlayerId[];
  } | null;
  lastVoteResult: PublicVoteResult | null;
  lastShotResult: PublicShotResult | null;
  /** HUNTER / DICTATOR 페이즈의 사격자 */
  shooterId: PlayerId | null;

  gameOver: PublicGameOver | null;
}

/* =========================================================================
 * 5. 개인 상태 (해당 플레이어 소켓에만 전송)
 * ========================================================================= */

/** 클라이언트 UI용 능력 상태 (남은 횟수, 오늘 밤 사용 가능 여부) */
export interface PrivateAbilityView {
  role: RoleId;
  /** 오늘 밤 사용 가능 여부 (마취, 쿨다운, 2일차 제한, 사용 완료 등 반영) */
  availableTonight: boolean;
  /** 1회성 능력의 남은 횟수. 무제한이면 null */
  remainingUses: number | null;
  /** 마녀 전용 */
  witchPotions?: { heal: boolean; death: boolean };
  /** 의사·마취사: 연속 대상 제한 / 암살자·탐정·카우보이: 자기 자신 선택 불가 */
  blockedTargetIds?: PlayerId[];
}

export interface PrivateNightView {
  /** 능력 입력 확정 여부. true이면 능력 수정 불가 */
  ready: boolean;
  /** 내가 제출한 능력 */
  submittedAction: NightAction | null;
  /** 검은 늑대에게만 확정 대상 통지 [확인 필요]. 그 외에는 null */
  infectionTargetId: PlayerId | null;
  /** 늑대 진영(하얀 늑대 포함)만: 늑대 투표 현황 */
  wolfVotes: Record<PlayerId, PlayerId> | null;
  /** 늑대 진영(하얀 늑대 포함)만: 제안자 → 최신 대상 */
  wolfProposals: Record<PlayerId, PlayerId> | null;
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

  /** WOLF_VOTE / NIGHT_ABILITY 중에만 값 존재 */
  night: PrivateNightView | null;

  /** 현재 낮 투표에서의 내 상태 */
  myDayVote: VoteChoice | null;
  myMayorVote: PlayerId | null;
  /** MAYOR_SUCCESSION 중 지명 권한자에게만 제공한다. */
  mayorNomination: {
    submitted: boolean;
    targetId: PlayerId | null;
  } | null;
  /** 이번 밤 마취 상태. 낮 투표·사냥꾼 사격에는 영향 없음 */
  sedated: boolean;
  /** 이번 낮 내 투표 가중치 (기본 1표, 시장은 1.5표) */
  voteWeight: number;

  /** HUNTER/DICTATOR 페이즈에서 내가 사격자인지 */
  isShooter: boolean;

  /** 경비병/묘지기 조사 결과 누적 */
  investigations: InvestigationResult[];
  /** 독립 진영의 능력 처치 결과 누적. 본인에게만 DAY 진입부터 제공하며, 바로 게임 종료 시에도 제공한다. */
  independentKills: IndependentKillResult[];
}
