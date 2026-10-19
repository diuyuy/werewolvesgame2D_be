import type {
  DeathRecord,
  GameState,
  PlayerState,
} from "../../../types/game.js";

function killPlayer(
  state: GameState,
  player: PlayerState,
  cause: "DICTATOR_SHOT" | "DICTATOR_BACKFIRE",
): void {
  const record: DeathRecord = {
    playerId: player.id,
    cause,
    day: state.day,
    phase: "DICTATOR",
    teamAtDeath: player.team,
    roleAtDeath: player.role,
  };
  player.alive = false;
  player.death = record;
  state.deaths.push(record);
  if (state.mayorId === player.id) state.mayorId = null;
  if (player.role === "HUNTER" && !state.pendingHunterIds.includes(player.id)) {
    state.pendingHunterIds.push(player.id);
  }
}

export function onExitDictator(state: GameState): void {
  const dictator = state.dictator;

  if (!dictator) throw new Error("Cannot exit DICTATOR without a shooter");
  if (!dictator.submitted || dictator.targetId === null) return;
  if (
    dictator.targetId === dictator.shooterId ||
    !Object.hasOwn(state.players, dictator.targetId) ||
    !Object.hasOwn(state.players, dictator.shooterId)
  )
    return;

  const shooter = state.players[dictator.shooterId];
  const target = state.players[dictator.targetId];
  // 종료 훅을 다시 호출하더라도 사망 기록과 시장 변경은 한 번만 적용한다.
  if (!shooter.alive || shooter.role !== "DICTATOR" || !target.alive) return;

  killPlayer(state, target, "DICTATOR_SHOT");

  if (target.team === "CITIZEN") {
    killPlayer(state, shooter, "DICTATOR_BACKFIRE");
  } else {
    state.mayorId = shooter.id;
  }
}
