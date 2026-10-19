import { EventEmitter } from "node:events";
import type {
	GameCmd,
	GameDomainEvents,
	GameScheduler,
	HandlerResult,
	PhaseChangedEvent,
	PhaseDef,
} from "../../types/engine.js";
import type { GameState } from "../../types/game.js";
import { PhaseMachine } from "./phase-machine.js";
import { phaseList } from "./phases.js";
import { RealScheduler } from "./scheduler.js";

export class GameEngine extends EventEmitter<GameDomainEvents> {
	readonly phaseMachine: PhaseMachine;
	private readonly forwardPhaseChanged = (event: PhaseChangedEvent): void => {
		this.emit("phase:changed", event);
	};

	constructor(
		private readonly gameState: GameState,
		phases: readonly PhaseDef[] = phaseList,
		scheduler: GameScheduler = new RealScheduler(),
	) {
		super();
		this.phaseMachine = new PhaseMachine(gameState, phases, scheduler);
		this.phaseMachine.on("phase:changed", this.forwardPhaseChanged);
	}

	/** 서버 내부 상태. 전송 계층에서 그대로 클라이언트에 보내지 않는다. */
	get state(): GameState {
		return this.gameState;
	}

	/** 구독 등록이 끝난 뒤 명시적으로 현재 페이즈를 시작한다. */
	start(): void {
		if (this.phaseMachine.running)
			throw new Error("Game engine already started");
		this.phaseMachine.enterPhase(this.gameState.phase);
	}

	handleCommand(cmd: GameCmd): HandlerResult {
		if (!this.phaseMachine.running)
			throw new Error("Game engine is not running");
		const handler = this.phaseMachine.currentPhase.handlers?.[cmd.type];
		if (!handler) {
			throw new Error(
				`Command ${cmd.type} is not allowed in phase ${this.gameState.phase}`,
			);
		}
		const result = handler(this.gameState, cmd);
		this.phaseMachine.checkEarlyExit();
		return result;
	}

	dispose(): void {
		this.phaseMachine.off("phase:changed", this.forwardPhaseChanged);
		this.phaseMachine.dispose();
		this.removeAllListeners();
	}
}
