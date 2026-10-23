import type {
  GameState,
  NightAction,
  Phase,
  PlayerId,
  Timestamp,
  VoteChoice,
} from "./game.js";

export type PhaseName = Phase;
export type TransitionReason = "timeout" | "complete" | "manual";

/** 전송 계층과 독립적인 도메인 명령. */
export type GameCmd = { playerId: PlayerId } & (
  | { type: "game:start" }
  | { type: "game:returnToLobby" }
  | { type: "mayor:vote"; targetId: PlayerId }
  | { type: "mayor:nominate"; targetId: PlayerId }
  | { type: "night:wolfVote"; targetId: PlayerId }
  | { type: "night:wolfPropose"; targetId: PlayerId }
  | { type: "night:submitAction"; action: NightAction }
  | { type: "day:vote"; choice: VoteChoice }
  | { type: "hunter:shoot"; targetId: PlayerId | null }
  | { type: "dictator:shoot"; targetId: PlayerId | null }
  | { type: "chat:send"; channel: "DAY" | "WOLF" | "DEAD"; text: string }
);

/** 페이즈별 핸들러 구현 시 반환 타입을 구체화한다. */
export type HandlerResult = unknown;
/** duration과 completionDelay는 milliseconds 단위. */
export type PhaseTiming<TState> = number | ((state: TState) => number);

export interface PhaseDef<TState = GameState, TCmd = GameCmd> {
  name: PhaseName;
  duration?: PhaseTiming<TState>;
  completionDelay?: PhaseTiming<TState>;
  onEnter?: (state: TState) => void;
  onExit?: (state: TState) => void;
  /** 조기 종료로 실제 마감이 앞당겨지거나 새로 설정된 직후 호출한다. */
  onDeadlineShortened?: (state: TState) => void;
  handlers?: Record<string, (state: TState, cmd: TCmd) => HandlerResult>;
  checkComplete?: (state: TState) => boolean;
  next: (state: TState, reason: TransitionReason) => PhaseName;
}

export type SchedulerHandle = ReturnType<typeof setTimeout> | number;

export interface GameScheduler {
  now(): Timestamp;
  setTimeout(callback: () => void, delayMs: number): SchedulerHandle;
  clearTimeout(handle: SchedulerHandle): void;
}

export interface ScheduledTask {
  dueAt: Timestamp;
  callback: () => void;
}

export interface PhaseMachineEvents {
  /** 다음 페이즈 진입 및 마감 설정 완료 후 발행. 최초 start에서는 발행하지 않는다. */
  "phase:changed": [
    event: {
      from: PhaseName;
      to: PhaseName;
      reason: TransitionReason;
    },
  ];
  /** 진입 완료 후 실제 마감이 앞당겨지거나 새로 생긴 경우에만 발행한다. */
  "phase:deadlineChanged": [
    event: {
      phase: PhaseName;
      previousEndsAt: Timestamp | null;
      phaseEndsAt: Timestamp;
      changedAt: Timestamp;
    },
  ];
}
