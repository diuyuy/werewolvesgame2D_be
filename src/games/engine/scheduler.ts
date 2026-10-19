import type {
	GameScheduler,
	ScheduledTask,
	SchedulerHandle,
} from "../../types/engine.js";

export class RealScheduler implements GameScheduler {
	now(): number {
		return Date.now();
	}

	setTimeout(callback: () => void, delayMs: number): SchedulerHandle {
		return setTimeout(callback, delayMs);
	}

	clearTimeout(handle: SchedulerHandle): void {
		clearTimeout(handle);
	}
}

/** 서버나 실제 시간에 의존하지 않는 수동 스케줄러. */
export class FakeScheduler implements GameScheduler {
	private currentTime: number;
	private nextId = 1;
	private readonly tasks = new Map<number, ScheduledTask>();

	constructor(startTime = 0) {
		if (!Number.isFinite(startTime)) {
			throw new Error("Start time must be finite");
		}
		this.currentTime = startTime;
	}

	now(): number {
		return this.currentTime;
	}

	setTimeout(callback: () => void, delayMs: number): SchedulerHandle {
		if (!Number.isFinite(delayMs) || delayMs < 0) {
			throw new Error("Delay must be a non-negative finite number");
		}
		const id = this.nextId++;
		this.tasks.set(id, { dueAt: this.currentTime + delayMs, callback });
		return id;
	}

	clearTimeout(handle: SchedulerHandle): void {
		if (typeof handle === "number") this.tasks.delete(handle);
	}

	/** tick 중 새로 등록된 타이머도 목표 시각 이내라면 실행한다. */
	tick(milliseconds: number): void {
		if (!Number.isFinite(milliseconds) || milliseconds < 0) {
			throw new Error("Tick must be a non-negative finite number");
		}
		const targetTime = this.currentTime + milliseconds;
		let executions = 0;

		while (true) {
			let next: [number, ScheduledTask] | undefined;
			for (const entry of this.tasks) {
				if (
					entry[1].dueAt <= targetTime &&
					(!next || entry[1].dueAt < next[1].dueAt)
				) {
					next = entry;
				}
			}
			if (!next) break;
			// 무한한 0ms 재예약으로 tick이 멈추지 않는 상황을 방지한다.
			if (++executions > 100_000) {
				throw new Error("Too many scheduled callbacks in one tick");
			}
			this.currentTime = next[1].dueAt;
			this.tasks.delete(next[0]);
			next[1].callback();
		}

		this.currentTime = targetTime;
	}
}
