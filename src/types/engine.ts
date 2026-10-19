import type {
	GameState,
	NightAction,
	Phase,
	PlayerId,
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

export interface PhaseDef<TState = GameState, TCmd = GameCmd> {
	name: PhaseName;
	/** 스케줄러에 전달하는 시간은 milliseconds 단위. */
	duration?: PhaseTiming<TState>;
	completionDelay?: PhaseTiming<TState>;
	onEnter?: (state: TState) => void;
	onExit?: (state: TState) => void;
	/** 조기 종료 예약으로 실제 마감이 앞당겨진 경우에만 호출한다. */
	onDeadlineShortened?: (state: TState) => void;
	handlers?: Record<string, (state: TState, cmd: TCmd) => HandlerResult>;
	checkComplete?: (state: TState) => boolean;
	next: (state: TState, reason: TransitionReason) => PhaseName;
}

export type SchedulerHandle = ReturnType<typeof setTimeout> | number;

export interface GameScheduler {
	now(): number;
	setTimeout(callback: () => void, delayMs: number): SchedulerHandle;
	clearTimeout(handle: SchedulerHandle): void;
}

export interface PhaseChangedEvent {
	from: PhaseName;
	to: PhaseName;
	reason: TransitionReason;
}

export interface GameDomainEvents {
	"phase:changed": [event: PhaseChangedEvent];
}

export interface ScheduledTask {
	dueAt: number;
	callback: () => void;
}
