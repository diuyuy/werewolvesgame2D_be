import type {
  AbilityState,
  GameState,
  PlayerId,
  PrivateAbilityView,
  PrivatePlayerState,
} from "../../../types/game.js";

function buildAbilityView(
  ability: AbilityState | null,
  day: number,
): PrivateAbilityView | null {
  if (ability === null) return null;
  const { role } = ability;

  switch (ability.role) {
    case "DOCTOR":
      return {
        role,
        availableTonight: true,
        remainingUses: null,
        blockedTargetIds:
          ability.lastHealDay === day - 1 && ability.lastHealTargetId !== null
            ? [ability.lastHealTargetId]
            : [],
      };
    case "WITCH": {
      const heal = !ability.healPotionUsed;
      const death = !ability.deathPotionUsed;
      return {
        role,
        availableTonight: heal || death,
        remainingUses: Number(heal) + Number(death),
        witchPotions: { heal, death },
      };
    }
    case "WHITE_WOLF":
      return {
        role,
        availableTonight:
          day >= 2 &&
          (ability.lastUsedDay === null || day >= ability.lastUsedDay + 2),
        remainingUses: null,
      };
    case "HUNTER":
      return { role, availableTonight: false, remainingUses: 1 };
    case "FOG_WOLF":
    case "GRAY_WOLF":
      return {
        role,
        availableTonight: !ability.used && day >= 2,
        remainingUses: ability.used ? 0 : 1,
      };
    case "DICTATOR":
    case "BLACK_WOLF":
    case "CLONER":
    case "ANESTHETIST":
      return {
        role,
        availableTonight: !ability.used,
        remainingUses: ability.used ? 0 : 1,
      };
    case "GUARD":
    case "GRAVEKEEPER":
    case "WIZARD":
      return { role, availableTonight: true, remainingUses: null };
  }
}

/** Role-reveal snapshot only; the transport must send it to this player alone. */
export function buildRoleRevealPrivateState(
  state: GameState,
  playerId: PlayerId,
): PrivatePlayerState {
  if (state.phase !== "ROLE_REVEAL")
    throw new Error("Role reveal is not active");
  if (!Object.hasOwn(state.players, playerId))
    throw new Error(`Unknown player: ${playerId}`);

  const player = state.players[playerId];
  const isWolf = player.team === "WEREWOLF" || player.role === "WHITE_WOLF";

  return {
    playerId,
    team: player.team,
    role: player.role,
    lastNightInfected: false,
    knownWolfIds: isWolf
      ? Object.values(state.players)
          .filter(
            (other) => other.team === "WEREWOLF" || other.role === "WHITE_WOLF",
          )
          .map((other) => other.id)
      : null,
    ability: buildAbilityView(player.ability, state.day),
    canAccuse:
      state.settings.modes.accusation &&
      (player.team === "CITIZEN" || player.role === "WIZARD"),
    night: null,
    myDayVote: null,
    myMayorVote: null,
    sedated: false,
    voteWeight: 1,
    isShooter: false,
    investigations: [],
    notices: [],
  };
}
