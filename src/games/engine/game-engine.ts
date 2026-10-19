import { EventEmitter } from "node:events";
import type { GameState } from "../../types/game.js";
import type {
  GameCmd,
  GameScheduler,
  HandlerResult,
  PhaseDef,
  PhaseMachineEvents,
} from "../../types/game-engine.js";
import { PhaseMachine } from "./phase-machine.js";
import { phaseList } from "./phases.js";
import { RealScheduler } from "./scheduler.js";

export class GameEngine extends EventEmitter<PhaseMachineEvents> {
  readonly phaseMachine: PhaseMachine;
  private disposed = false;

  constructor(
    readonly state: GameState,
    definitions: readonly PhaseDef[] = phaseList,
    scheduler: GameScheduler = new RealScheduler(),
  ) {
    super();
    this.phaseMachine = new PhaseMachine(state, definitions, scheduler);
    this.phaseMachine.on("phase:changed", (event) => {
      this.emit("phase:changed", event);
    });
  }

  /** 이벤트 구독 후 명시적으로 시작한다. */
  start(): void {
    if (this.disposed) throw new Error("Game engine is disposed");
    if (!this.phaseMachine.isRunning) this.phaseMachine.enterPhase();
  }

  handleCommand(cmd: GameCmd): HandlerResult {
    if (this.disposed || !this.phaseMachine.isRunning) {
      throw new Error("Game engine is not running");
    }
    const handlers = this.phaseMachine.currentPhase.handlers;
    const handler =
      handlers && Object.hasOwn(handlers, cmd.type)
        ? handlers[cmd.type]
        : undefined;
    if (!handler) {
      throw new Error(
        `Command ${cmd.type} is not allowed in phase ${this.state.phase}`,
      );
    }
    const result = handler(this.state, cmd);
    this.phaseMachine.checkEarlyExit();
    return result;
  }

  dispose(): void {
    this.disposed = true;
    this.phaseMachine.dispose();
    this.removeAllListeners();
  }
}
