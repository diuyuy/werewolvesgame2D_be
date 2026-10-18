import type {
	GameState,
	NightAction,
	Phase,
	PlayerId,
	VoteChoice,
} from "./game.js";

export type SchedulerHandle = ReturnType<typeof setTimeout> | number;

/** All scheduler times and delays are milliseconds. */
export interface GameScheduler {
	now(): number;
	setTimeout(callback: () => void, delay: number): SchedulerHandle;
	clearTimeout(handle: SchedulerHandle): void;
}

export type PhaseName = Phase;
export type TransitionReason = "TIMEOUT" | "COMPLETE" | "MANUAL";

/** Transport-independent commands. The authenticated caller supplies playerId. */
export type GameCmd = { playerId: PlayerId } & (
	| { type: "MAYOR_VOTE"; targetId: PlayerId }
	| { type: "NIGHT_ACTION"; action: NightAction }
	| { type: "WOLF_VOTE"; targetId: PlayerId }
	| { type: "ACCUSE"; targetId: PlayerId | null }
	| { type: "DAY_VOTE"; choice: VoteChoice }
	| { type: "HUNTER_SHOOT"; targetId: PlayerId | null }
	| { type: "DICTATOR_SHOOT"; targetId: PlayerId | null }
	| { type: "CHAT_SEND"; channel: "DAY" | "WOLF" | "DEAD"; text: string }
);

/** Optional domain data, not a Socket.io acknowledgement. */
export interface HandlerResult {
	data?: unknown;
}

export type PhaseHandlers<TState, TCmd extends { type: string }> = {
	[K in TCmd["type"]]?: (
		state: TState,
		cmd: Extract<TCmd, { type: K }>,
	) => HandlerResult | undefined;
};

export interface PhaseDef<
	TState = GameState,
	TCmd extends { type: string } = GameCmd,
> {
	name: PhaseName;
	duration?: number | ((state: TState) => number);
	completionDelay?: number | ((state: TState) => number);
	onEnter?: (state: TState) => void;
	onExit?: (state: TState) => void;
	handlers?: PhaseHandlers<TState, TCmd>;
	checkComplete?: (state: TState) => boolean;
	next: (state: TState, reason: TransitionReason) => PhaseName;
}

export interface PhaseChangedEvent {
	previousPhase: PhaseName | null;
	phase: PhaseName;
	reason: TransitionReason | null;
	phaseStartedAt: number;
	phaseEndsAt: number | null;
}

export interface GameDomainEvents {
	"phase:changed": [event: PhaseChangedEvent];
}

export interface PhaseMachineOptions {
	state: GameState;
	phases: readonly PhaseDef[];
	scheduler: GameScheduler;
}

export interface GameEngineOptions {
	state: GameState;
	phases?: readonly PhaseDef[];
	scheduler?: GameScheduler;
}

export interface ScheduledTask {
	id: number;
	dueAt: number;
	callback: () => void;
}
