import type { GameScheduler, SchedulerHandle } from "../../types/engine.js";

export class RealScheduler implements GameScheduler {
	now(): number {
		return Date.now();
	}

	setTimeout(callback: () => void, delay: number): SchedulerHandle {
		if (!Number.isFinite(delay) || delay < 0) {
			throw new RangeError("Timer delay must be a finite non-negative number");
		}
		return setTimeout(callback, delay);
	}

	clearTimeout(handle: SchedulerHandle): void {
		clearTimeout(handle);
	}
}
