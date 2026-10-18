import { EventEmitter } from "node:events";
import type {
	GameCmd,
	GameDomainEvents,
	GameEngineOptions,
	HandlerResult,
	PhaseChangedEvent,
} from "../../types/engine.js";
import type { GameState } from "../../types/game.js";
import { PhaseMachine } from "./phase-machine.js";
import { phaseList } from "./phases.js";
import { RealScheduler } from "./real-scheduler.js";

export class GameEngine extends EventEmitter<GameDomainEvents> {
	readonly state: GameState;
	readonly phaseMachine: PhaseMachine;
	private disposed = false;
	private readonly forwardPhaseChanged = (event: PhaseChangedEvent): void => {
		this.emit("phase:changed", event);
	};

	constructor({
		state,
		phases = phaseList,
		scheduler = new RealScheduler(),
	}: GameEngineOptions) {
		super();
		this.state = state;
		this.phaseMachine = new PhaseMachine({ state, phases, scheduler });
		this.phaseMachine.on("phase:changed", this.forwardPhaseChanged);
	}

	start(): void {
		this.assertUsable();
		this.phaseMachine.start();
	}

	handleCommand(cmd: GameCmd): HandlerResult | undefined {
		this.assertUsable();
		const phase = this.phaseMachine.currentPhase;
		if (!phase) throw new Error("Game engine has not started");
		const handler = phase.handlers?.[cmd.type];
		if (!handler) {
			throw new Error(
				`Command ${cmd.type} is not supported in phase ${phase.name}`,
			);
		}

		// Indexing a mapped union loses the relationship between type and payload.
		// The lookup key is cmd.type, so the handler always receives its own command.
		const result = (
			handler as (
				state: GameState,
				command: GameCmd,
			) => HandlerResult | undefined
		)(this.state, cmd);
		this.phaseMachine.checkEarlyExit();
		return result;
	}

	dispose(): void {
		if (this.disposed) return;
		this.disposed = true;
		this.phaseMachine.off("phase:changed", this.forwardPhaseChanged);
		this.phaseMachine.dispose();
		this.removeAllListeners();
	}

	private assertUsable(): void {
		if (this.disposed) throw new Error("Game engine has been disposed");
	}
}
