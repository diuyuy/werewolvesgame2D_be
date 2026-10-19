import type { GameState } from "../../../../types/game.js";
import { requireNight } from "../wolf-vote/voters.js";

export function onEnterNightAbility(state: GameState): void {
  const night = requireNight(state);
  if (night.day !== state.day || !night.wolfVote.resolved) {
    throw new Error(
      "NIGHT_ABILITY requires the current night's resolved wolf vote",
    );
  }
  if (state.lastNightResult?.day === state.day) {
    throw new Error("Night abilities have already been resolved");
  }
  night.ability.actions = {};
  state.pendingDayEffects = {
    agitationVotes: {},
    gamblerResults: {},
    dictatorId: null,
    infectionNotice: false,
    informantReveals: [],
    engineerDetections: [],
  };

  for (const player of Object.values(state.players))
    player.infectedLastNight = false;
}
