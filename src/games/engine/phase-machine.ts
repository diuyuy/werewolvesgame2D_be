import { EventEmitter } from "node:events";
import type {
  GameDomainEvents,
  PhaseDef,
  PhaseMachineOptions,
  PhaseName,
  SchedulerHandle,
  TransitionReason,
} from "../../types/engine.js";

export class PhaseMachine extends EventEmitter<GameDomainEvents> {
  private readonly state: PhaseMachineOptions["state"];
  private readonly scheduler: PhaseMachineOptions["scheduler"];
  private readonly phases = new Map<PhaseName, PhaseDef>();
  private current: PhaseDef | undefined;
  private timer: SchedulerHandle | undefined;
  private completionScheduled = false;
  private transitioning = false;
  private disposed = false;

  constructor({ state, phases, scheduler }: PhaseMachineOptions) {
    super();
    this.state = state;
    this.scheduler = scheduler;

    for (const phase of phases) {
      if (this.phases.has(phase.name)) {
        throw new Error(`Duplicate phase: ${phase.name}`);
      }
      this.phases.set(phase.name, phase);
    }
    this.getPhase(state.phase);
  }

  get currentPhase(): PhaseDef | undefined {
    return this.current;
  }

  /** Starts explicitly so consumers can subscribe before the first event. */
  start(): void {
    this.assertUsable();
    if (this.current) throw new Error("Phase machine has already started");
    this.enterPhase(this.state.phase);
  }

  /** Direct entry is only for initial startup; later entries go through advance. */
  enterPhase(name: PhaseName): void {
    this.assertUsable();
    if (this.current || this.transitioning) {
      throw new Error("Use advance to transition an active phase");
    }
    const phase = this.getPhase(name);
    this.transitioning = true;
    try {
      this.activate(phase, null, null);
    } catch (error) {
      this.stop();
      throw error;
    } finally {
      this.transitioning = false;
    }
  }

  advance(reason: TransitionReason = "MANUAL"): void {
    this.assertUsable();
    if (!this.current) throw new Error("Phase machine has not started");
    if (this.transitioning) return;

    this.transitioning = true;
    const previous = this.current;

    try {
      this.clearTimer();
      previous.onExit?.(this.state);

      if (this.disposed) return;

      const next = this.getPhase(previous.next(this.state, reason));
      this.activate(next, previous.name, reason);
    } catch (error) {
      this.stop();
      throw error;
    } finally {
      this.transitioning = false;
    }
  }

  checkEarlyExit(): void {
    this.assertUsable();
    if (!this.current || this.transitioning || this.completionScheduled) return;
    if (this.current.checkComplete?.(this.state)) this.scheduleAdvance();
  }

  /** Never extends an existing deadline; completion can only shorten a phase. */
  scheduleAdvance(): void {
    this.assertUsable();
    if (!this.current || this.transitioning || this.completionScheduled) return;
    const delay = this.resolveDelay(this.current.completionDelay ?? 0);
    const deadline = this.scheduler.now() + delay;
    if (this.state.phaseEndsAt !== null && deadline >= this.state.phaseEndsAt) {
      return;
    }
    this.clearTimer();
    this.completionScheduled = true;
    this.state.phaseEndsAt = deadline;
    this.timer = this.scheduler.setTimeout(
      () => this.advance("COMPLETE"),
      delay,
    );
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.removeAllListeners();
  }

  private activate(
    phase: PhaseDef,
    previousPhase: PhaseName | null,
    reason: TransitionReason | null,
  ): void {
    this.current = phase;
    this.completionScheduled = false;
    this.state.phase = phase.name;
    this.state.phaseStartedAt = this.scheduler.now();
    this.state.phaseEndsAt = null;

    phase.onEnter?.(this.state);

    if (this.disposed) return;

    // Evaluate dynamic duration after entry hooks have updated the state.
    if (phase.duration !== undefined) {
      const delay = this.resolveDelay(phase.duration);
      this.state.phaseEndsAt = this.scheduler.now() + delay;

      this.timer = this.scheduler.setTimeout(
        () => this.advance("TIMEOUT"),
        delay,
      );
    }
    this.emit("phase:changed", {
      previousPhase,
      phase: phase.name,
      reason,
      phaseStartedAt: this.state.phaseStartedAt,
      phaseEndsAt: this.state.phaseEndsAt,
    });
  }

  private resolveDelay(
    value: number | ((state: PhaseMachineOptions["state"]) => number),
  ): number {
    const delay = typeof value === "function" ? value(this.state) : value;

    if (
      !Number.isFinite(delay) ||
      delay < 0 ||
      !Number.isFinite(this.scheduler.now() + delay)
    ) {
      throw new RangeError("Phase delay must be finite and non-negative");
    }

    return delay;
  }

  private getPhase(name: PhaseName): PhaseDef {
    const phase = this.phases.get(name);
    if (!phase) throw new Error(`Unknown phase: ${name}`);
    return phase;
  }

  private clearTimer(): void {
    if (this.timer !== undefined) {
      this.scheduler.clearTimeout(this.timer);
      this.timer = undefined;
    }
    this.completionScheduled = false;
  }

  private stop(): void {
    this.clearTimer();
    this.current = undefined;
    this.state.phaseEndsAt = null;
  }

  private assertUsable(): void {
    if (this.disposed) throw new Error("Phase machine has been disposed");
  }
}
