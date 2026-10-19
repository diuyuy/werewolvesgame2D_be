import type { DeathRecord, GameState } from "../../../types/game.js";

export function onExitHunter(state: GameState): void {
  const hunter = state.hunter;
  if (!hunter) throw new Error("Cannot exit HUNTER without a shooter");
  if (!hunter.submitted || hunter.targetId === null) return;
  if (!Object.hasOwn(state.players, hunter.targetId)) return;

  const target = state.players[hunter.targetId];
  // 종료 훅을 다시 호출하더라도 사망 기록은 한 번만 남긴다.
  if (!target.alive) return;

  const record: DeathRecord = {
    playerId: target.id,
    cause: "HUNTER_SHOT",
    day: state.day,
    phase: "HUNTER",
    teamAtDeath: target.team,
    roleAtDeath: target.role,
  };
  target.alive = false;
  target.death = record;
  state.deaths.push(record);
  if (state.mayorId === target.id) state.mayorId = null;
}
