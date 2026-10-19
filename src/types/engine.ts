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

/** 전송 계층의 payload와 분리된 도메인 명령. */
export type GameCmd = { playerId: PlayerId } & (
	| { type: "game:start" }
	| { type: "game:returnToLobby" }
	| { type: "mayor:vote"; targetId: PlayerId }
	| { type: "night:wolfVote"; targetId: PlayerId }
	| { type: "night:submitAction"; action: NightAction }
	| { type: "day:vote"; choice: VoteChoice }
	| { type: "hunter:shoot"; targetId: PlayerId | null }
	| { type: "dictator:shoot"; targetId: PlayerId | null }
	| { type: "chat:send"; channel: "DAY" | "WOLF" | "DEAD"; text: string }
);

/** 실제 핸들러 구현 시 반환 데이터의 구체적인 타입을 정의한다. */
export type HandlerResult = unknown;
export type PhaseTiming<TState> = number | ((state: TState) => number);

/** 핸들러는 실제 변경이 확정된 경우에만 이벤트를 기록한다. */
export type HandlerEvent =
	| { type: "day:voteUpdated"; day: number }
	| { type: "wolf:voteUpdated"; day: number }
	| { type: "player:privateChanged"; playerId: PlayerId };

export interface HandlerContext {
	record(event: HandlerEvent): void;
}

export interface PhaseDef<TState = GameState, TCmd = GameCmd> {
	name: PhaseName;
	/** 스케줄러에 전달하는 시간은 milliseconds 단위. */
	duration?: PhaseTiming<TState>;
	completionDelay?: PhaseTiming<TState>;
	onEnter?: (state: TState) => void;
	onExit?: (state: TState) => void;
	/** 조기 종료 예약으로 실제 마감이 앞당겨진 경우에만 호출한다. */
	onDeadlineShortened?: (state: TState) => void;
	handlers?: Record<
		string,
		(state: TState, cmd: TCmd, context?: HandlerContext) => HandlerResult
	>;
	checkComplete?: (state: TState) => boolean;
	next: (state: TState, reason: TransitionReason) => PhaseName;
}

export type SchedulerHandle = ReturnType<typeof setTimeout> | number;

export interface GameScheduler {
	now(): number;
	setTimeout(callback: () => void, delayMs: number): SchedulerHandle;
	clearTimeout(handle: SchedulerHandle): void;
}

export interface PhaseEnteredEvent {
	phase: PhaseName;
	day: number;
	phaseStartedAt: Timestamp;
	phaseEndsAt: Timestamp | null;
	serverNow: Timestamp;
}

export interface PhaseDeadlineShortenedEvent extends PhaseEnteredEvent {
	phaseEndsAt: Timestamp;
}

export interface PhaseMachineEvents {
	/** onEnter, 타이머 설정 및 최초 조기 종료 검사가 모두 끝난 뒤 발행한다. */
	"phase:entered": [event: PhaseEnteredEvent];
	"phase:deadlineShortened": [event: PhaseDeadlineShortenedEvent];
}

export interface GameDomainEvents extends PhaseMachineEvents {
	"day:voteUpdated": [event: { day: number }];
	"wolf:voteUpdated": [event: { day: number }];
	"player:privateChanged": [event: { playerId: PlayerId }];
	"game:ended": [event: { endedAt: Timestamp }];
}

export interface ScheduledTask {
	dueAt: number;
	callback: () => void;
}
