import { EventEmitter } from "node:events";
import type { GameState } from "../../types/game.js";
import type {
  GameScheduler,
  PhaseDef,
  PhaseMachineEvents,
  PhaseName,
  PhaseTiming,
  SchedulerHandle,
  TransitionReason,
} from "../../types/game-engine.js";

export class PhaseMachine extends EventEmitter<PhaseMachineEvents> {
  private readonly phases = new Map<PhaseName, PhaseDef>();
  private timer: SchedulerHandle | null = null;
  private running = false;
  private completionScheduled = false;
  private generation = 0;
  private entering = false;

  constructor(
    private readonly state: GameState,
    definitions: readonly PhaseDef[],
    private readonly scheduler: GameScheduler,
  ) {
    super();

    for (const phase of definitions) {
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

  get isRunning(): boolean {
    return this.running;
  }

  /** 최초 진입은 구독 등록 후 호출한다. 직접 재진입도 기존 타이머를 취소한다. */
  enterPhase(name: PhaseName = this.state.phase): void {
    const phase = this.getPhase(name);
    this.clearTimer();
    this.running = true;
    this.completionScheduled = false;
    this.state.phase = name;
    this.state.phaseStartedAt = this.scheduler.now();
    this.state.phaseEndsAt = null;

    // 진입 중 마감 단축은 최종 phase:changed 상태에 포함한다.
    this.entering = true;
    try {
      phase.onEnter?.(this.state);

      if (phase.duration !== undefined) {
        const duration = this.resolveTiming(phase.duration);
        this.state.phaseEndsAt = this.scheduler.now() + duration;
        this.setAdvanceTimer(duration, "timeout");
      }
      this.checkEarlyExit();
    } finally {
      this.entering = false;
    }
  }

  advance(reason: TransitionReason = "manual"): void {
    if (!this.running) return;
    const phase = this.currentPhase;
    // next가 미구현이거나 잘못된 이름을 반환하면 현재 페이즈를 유지한다.
    const next = phase.next(this.state, reason);
    this.getPhase(next);
    this.clearTimer();
    phase.onExit?.(this.state);

    this.enterPhase(next);
    // 구독자는 onEnter 및 최종 마감 설정이 끝난 상태를 읽는다.
    this.emit("phase:changed", { from: phase.name, to: next, reason });
  }

  checkEarlyExit(): void {
    if (!this.running || this.completionScheduled) return;

    const phase = this.currentPhase;

    if (phase.checkComplete?.(this.state)) {
      this.scheduleAdvance(this.resolveTiming(phase.completionDelay ?? 0));
    }
  }

  /** 기존 마감보다 늦추지 않는다. 반복 명령으로 조기 종료가 연장되지 않는다. */
  scheduleAdvance(delayMs: number): void {
    if (!this.running || this.completionScheduled) return;

    const delay = this.resolveTiming(delayMs);
    const changedAt = this.scheduler.now();
    const deadline = changedAt + delay;
    const previousEndsAt = this.state.phaseEndsAt;
    this.completionScheduled = true;

    if (this.state.phaseEndsAt !== null && deadline >= this.state.phaseEndsAt) {
      return;
    }

    this.clearTimer();
    this.state.phaseEndsAt = deadline;
    this.setAdvanceTimer(delay, "complete");
    this.currentPhase.onDeadlineShortened?.(this.state);

    if (!this.entering) {
      this.emit("phase:deadlineChanged", {
        phase: this.state.phase,
        previousEndsAt,
        phaseEndsAt: deadline,
        changedAt,
      });
    }
  }

  stop(): void {
    this.clearTimer();
    this.running = false;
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

  private resolveTiming(timing: PhaseTiming<GameState>): number {
    const value = typeof timing === "function" ? timing(this.state) : timing;
    if (!Number.isFinite(value) || value < 0) {
      throw new Error("Phase timing must be a finite non-negative number");
    }
    return value;
  }

  private setAdvanceTimer(delay: number, reason: TransitionReason): void {
    const generation = this.generation;

    this.timer = this.scheduler.setTimeout(() => {
      if (!this.running || generation !== this.generation) return;
      this.timer = null;
      this.advance(reason);
    }, delay);
  }

  private clearTimer(): void {
    this.generation++;
    if (this.timer !== null) this.scheduler.clearTimeout(this.timer);
    this.timer = null;
  }
}
