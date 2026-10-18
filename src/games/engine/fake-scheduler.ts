import type {
	GameScheduler,
	ScheduledTask,
	SchedulerHandle,
} from "../../types/engine.js";

/** Deterministic clock; equal deadlines execute in registration order. */
export class FakeScheduler implements GameScheduler {
	private currentTime: number;
	private nextId = 1;
	private readonly tasks = new Map<number, ScheduledTask>();
	private ticking = false;

	constructor(initialTime = 0) {
		if (!Number.isFinite(initialTime)) {
			throw new RangeError("Initial time must be finite");
		}
		this.currentTime = initialTime;
	}

	now(): number {
		return this.currentTime;
	}

	setTimeout(callback: () => void, delay: number): SchedulerHandle {
		const dueAt = this.currentTime + delay;
		if (!Number.isFinite(delay) || delay < 0 || !Number.isFinite(dueAt)) {
			throw new RangeError("Timer delay must be finite and non-negative");
		}
		const id = this.nextId++;
		this.tasks.set(id, { id, dueAt, callback });
		return id;
	}

	clearTimeout(handle: SchedulerHandle): void {
		if (typeof handle === "number") this.tasks.delete(handle);
	}

	tick(ms: number): void {
		const target = this.currentTime + ms;
		if (!Number.isFinite(ms) || ms < 0 || !Number.isFinite(target)) {
			throw new RangeError("Tick must be finite and non-negative");
		}
		if (this.ticking) throw new Error("Cannot call tick recursively");

		this.ticking = true;
		try {
			let executions = 0;
			while (true) {
				let next: ScheduledTask | undefined;
				for (const task of this.tasks.values()) {
					if (
						task.dueAt <= target &&
						(!next ||
							task.dueAt < next.dueAt ||
							(task.dueAt === next.dueAt && task.id < next.id))
					)
						next = task;
				}
				if (!next) break;
				if (++executions > 100_000) {
					throw new Error(
						"Timer execution limit exceeded; possible zero-delay loop",
					);
				}
				this.currentTime = next.dueAt;
				this.tasks.delete(next.id);
				next.callback();
			}
			this.currentTime = target;
		} finally {
			this.ticking = false;
		}
	}
}
