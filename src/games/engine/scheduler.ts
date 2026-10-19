import type {
  GameScheduler,
  ScheduledTask,
  SchedulerHandle,
} from "../../types/game-engine.js";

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

/** 서버를 띄우지 않고 도메인 시간을 제어하기 위한 스케줄러. */
export class FakeScheduler implements GameScheduler {
  private currentTime: number;
  private nextId = 0;
  private readonly tasks = new Map<SchedulerHandle, ScheduledTask>();

  constructor(startAt = 0) {
    if (!Number.isFinite(startAt)) throw new Error("Invalid start time");
    this.currentTime = startAt;
  }

  now(): number {
    return this.currentTime;
  }

  setTimeout(callback: () => void, delayMs: number): SchedulerHandle {
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      throw new Error("Invalid timer delay");
    }
    const id = ++this.nextId;
    this.tasks.set(id, { dueAt: this.currentTime + delayMs, callback });
    return id;
  }

  clearTimeout(handle: SchedulerHandle): void {
    this.tasks.delete(handle);
  }

  /** 콜백에서 새로 예약된 타이머도 목표 시간까지 실행한다. 동률은 등록 순서. */
  tick(elapsedMs: number): void {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
      throw new Error("Invalid elapsed time");
    }
    const target = this.currentTime + elapsedMs;
    let executions = 0;
    while (true) {
      let next: [SchedulerHandle, ScheduledTask] | undefined;
      for (const entry of this.tasks) {
        if (
          entry[1].dueAt <= target &&
          (!next || entry[1].dueAt < next[1].dueAt)
        ) {
          next = entry;
        }
      }
      if (!next) break;
      if (++executions > 100_000)
        throw new Error("Possible infinite timer loop");
      this.tasks.delete(next[0]);
      this.currentTime = next[1].dueAt;
      next[1].callback();
    }
    this.currentTime = target;
  }
}
