import { EventEmitter } from "node:events";
import type {
	GameDomainEvents,
	GameScheduler,
	PhaseDef,
	PhaseName,
	SchedulerHandle,
	TransitionReason,
} from "../../types/engine.js";
import type { GameState } from "../../types/game.js";
import { RealScheduler } from "./scheduler.js";

export class PhaseMachine extends EventEmitter<GameDomainEvents> {
	private readonly phases: Map<PhaseName, PhaseDef>;
	private timer: SchedulerHandle | undefined;
	private active = false;
	private completionScheduled = false;
	private timerVersion = 0;
	private transitioning = false;

	constructor(
		private readonly state: GameState,
		phaseList: readonly PhaseDef[],
		private readonly scheduler: GameScheduler = new RealScheduler(),
	) {
		super();
		this.phases = new Map();
		for (const phase of phaseList) {
			if (this.phases.has(phase.name)) {
				throw new Error(`Duplicate phase: ${phase.name}`);
			}
			this.phases.set(phase.name, phase);
		}
		this.getPhase(state.phase);
	}

	get currentPhase(): PhaseDef {
		return this.getPhase(this.state.phase);
	}

	get running(): boolean {
		return this.active;
	}

	enterPhase(name: PhaseName): void {
		const phase = this.getPhase(name);
		const duration = this.resolveTiming(phase.duration);
		this.clearTimer();
		this.active = true;
		this.completionScheduled = false;
		this.state.phase = name;
		this.state.phaseStartedAt = this.scheduler.now();
		this.state.phaseEndsAt =
			duration === undefined ? null : this.state.phaseStartedAt + duration;

		try {
			phase.onEnter?.(this.state);
			if (duration !== undefined) this.setAdvanceTimer(duration, "timeout");
			this.checkEarlyExit();
		} catch (error) {
			this.stop();
			throw error;
		}
	}

	advance(reason: TransitionReason = "manual"): void {
		if (!this.active || this.transitioning) return;
		this.transitioning = true;
		try {
			const phase = this.currentPhase;
			this.clearTimer();
			phase.onExit?.(this.state);
			const next = phase.next(this.state, reason);
			this.getPhase(next);
			this.emit("phase:changed", { from: phase.name, to: next, reason });
			this.enterPhase(next);
		} catch (error) {
			this.stop();
			throw error;
		} finally {
			this.transitioning = false;
		}
	}

	checkEarlyExit(): void {
		if (!this.active || this.completionScheduled) return;
		const phase = this.currentPhase;
		if (phase.checkComplete?.(this.state)) {
			this.scheduleAdvance(this.resolveTiming(phase.completionDelay) ?? 0);
		}
	}

	/** 이미 더 이른 마감이 있다면 늘리지 않는다. 조기 종료 예약은 1회만 적용. */
	scheduleAdvance(delayMs: number): void {
		this.resolveTiming(delayMs);
		if (!this.active || this.completionScheduled) return;
		this.completionScheduled = true;
		const deadline = this.scheduler.now() + delayMs;
		if (this.state.phaseEndsAt !== null && this.state.phaseEndsAt <= deadline) {
			return;
		}
		this.clearTimer();
		this.state.phaseEndsAt = deadline;
		this.setAdvanceTimer(delayMs, "complete");
		this.currentPhase.onDeadlineShortened?.(this.state);
	}

	stop(): void {
		this.clearTimer();
		this.active = false;
		this.completionScheduled = false;
		this.state.phaseEndsAt = null;
	}

	dispose(): void {
		this.stop();
		this.removeAllListeners();
	}

	private getPhase(name: PhaseName): PhaseDef {
		const phase = this.phases.get(name);
		if (!phase) throw new Error(`Unknown phase: ${name}`);
		return phase;
	}

	private resolveTiming(value: PhaseDef["duration"]): number | undefined {
		const duration = typeof value === "function" ? value(this.state) : value;
		if (
			duration !== undefined &&
			(!Number.isFinite(duration) || duration < 0)
		) {
			throw new Error("Phase timing must be a non-negative finite number");
		}
		return duration;
	}

	private setAdvanceTimer(delayMs: number, reason: TransitionReason): void {
		const version = this.timerVersion;
		this.timer = this.scheduler.setTimeout(() => {
			if (this.active && version === this.timerVersion) this.advance(reason);
		}, delayMs);
	}

	private clearTimer(): void {
		this.timerVersion++;
		if (this.timer !== undefined) {
			this.scheduler.clearTimeout(this.timer);
			this.timer = undefined;
		}
	}
}
