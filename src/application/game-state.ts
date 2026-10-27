import { tallyVotes, voteWeight } from "../games/core/day/voting.js";
import { getAvailableNightActions } from "../games/core/night/night-ability/ability-rules.js";
import type {
  DeathRecord,
  GameState,
  PrivatePlayerState,
  PublicDeath,
  PublicGameOver,
  PublicGameState,
} from "../types/game.js";

export function toPublicDeath(
  state: GameState,
  death: DeathRecord,
): PublicDeath {
  const { blind } = state.settings.modes;
  const { roleAtDeath } = death;
  return {
    playerId: death.playerId,
    cause: death.cause,
    isHunter: roleAtDeath === "HUNTER",
    team: blind ? null : death.hideTeam ? "unknown" : death.teamAtDeath,
    independentRole:
      !blind &&
      !death.hideTeam &&
      (roleAtDeath === "WHITE_WOLF" ||
        roleAtDeath === "WIZARD" ||
        roleAtDeath === "ASSASSIN")
        ? roleAtDeath
        : null,
  };
}

export function toGameOver(state: GameState): PublicGameOver | null {
  if (!state.gameOver) return null;
  return {
    winner: state.gameOver.winner,
    winnerIds: [...state.gameOver.winnerIds],
    reveals: Object.values(state.players).map((p) => ({
      playerId: p.id,
      team: p.team,
      originalTeam: p.originalTeam,
      role: p.role,
      originalRole: p.originalRole,
    })),
  };
}

export function toPublicGameState(state: GameState): PublicGameState {
  const aliveTeamCounts: PublicGameState["aliveTeamCounts"] = state.settings.modes.blind
    ? null
    : { citizen: 0, werewolf: 0, whiteWolf: 0, assassin: 0, wizard: 0 };
  if (aliveTeamCounts) {
    for (const player of Object.values(state.players)) {
      switch (player.team) {
        case "CITIZEN":
          aliveTeamCounts.citizen++;
          break;
        case "WEREWOLF":
          aliveTeamCounts.werewolf++;
          break;
        case "INDEPENDENT":
          switch (player.role) {
            case "WHITE_WOLF":
              aliveTeamCounts.whiteWolf++;
              break;
            case "ASSASSIN":
              aliveTeamCounts.assassin++;
              break;
            case "WIZARD":
              aliveTeamCounts.wizard++;
              break;
          }
          break;
      }
    }
  }
  const night = state.phase === "WOLF_VOTE" || state.phase === "NIGHT_ABILITY";
  const successionVisible =
    state.phase === "MAYOR_SUCCESSION" ||
    state.phase === "MAYOR_SUCCESSION_RESULT";
  const dayVisible =
    (successionVisible && state.mayorSuccession?.nextPhase === "DAY") ||
    state.phase === "DAY_ANNOUNCE" ||
    state.phase === "DAY" ||
    state.phase === "VOTE_RESULT" ||
    state.phase === "GAME_OVER" ||
    ((state.phase === "HUNTER" || state.phase === "HUNTER_RESULT") &&
      state.lastVoteResult?.day === state.day);
  const shot =
    state.phase === "HUNTER_RESULT"
      ? state.hunter
      : state.phase === "DICTATOR_RESULT"
        ? state.dictator
        : null;
  return structuredClone({
    roomId: state.roomId,
    phase: state.phase,
    day: state.day,
    phaseStartedAt: state.phaseStartedAt,
    phaseEndsAt: state.phaseEndsAt,
    serverNow: Date.now(),
    modes: state.settings.modes,
    aliveTeamCounts,
    players: state.seatOrder.map((id) => {
      const p = state.players[id];
      return {
        id,
        nickname: p.nickname,
        color: p.color,
        seatIndex: p.seatIndex,
        connected: p.connected,
        alive: p.alive,
        isMayor: id === state.mayorId,
        isHost: id === state.hostId,
        revealedTeam:
          !p.alive && !state.settings.modes.blind
            ? (p.death ? toPublicDeath(state, p.death).team : p.team)
            : null,
      };
    }),
    mayorId: state.mayorId,
    mayorSuccession:
      successionVisible && state.mayorSuccession
        ? {
            previousMayorId: state.mayorSuccession.previousMayorId,
            successorId:
              state.phase === "MAYOR_SUCCESSION_RESULT" ? state.mayorId : null,
          }
        : null,
    sedatedIds: night ? (state.night?.sedatedIds ?? []) : [],
    lassoedIds: state.phase === "DAY" ? (state.dayVote?.lassoedIds ?? []) : [],
    mayorElectionVotedIds:
      state.phase === "MAYOR_ELECTION"
        ? Object.keys(state.mayorElection?.votes ?? {})
        : null,
    dayVote:
      state.phase === "DAY" && state.dayVote
        ? {
            votedIds: Object.keys(state.dayVote.votes),
            tally: tallyVotes(state),
            timerShortened: state.dayVote.timerShortened,
          }
        : null,
    wizardShieldNotice:
      dayVisible && state.pendingDayEffects.wizardShieldNotice,
    infectionNotice: dayVisible && state.pendingDayEffects.infectionNotice,
    informantReveals: dayVisible
      ? state.pendingDayEffects.informantReveals
      : [],
    engineerDetections: dayVisible
      ? state.pendingDayEffects.engineerDetections
      : [],
    detectiveReveals: dayVisible
      ? state.pendingDayEffects.detectiveReveals
      : [],
    lastNightResult: state.lastNightResult
      ? {
          lastNightDeaths: state.lastNightResult.deaths.map((d) =>
            toPublicDeath(state, d),
          ),
          protectedId: state.lastNightResult.protectedId,
          healedIds: state.lastNightResult.healedIds,
        }
      : null,
    lastVoteResult: state.lastVoteResult
      ? {
          killed: state.lastVoteResult.killedId
            ? toPublicDeath(
                state,
                state.players[state.lastVoteResult.killedId]
                  .death as DeathRecord,
              )
            : null,
          tally: state.lastVoteResult.tally,
        }
      : null,
    lastShotResult: shot
      ? {
          shooterId: shot.shooterId,
          targetId: shot.targetId,
          deaths: state.deaths
            .filter(
              (d) =>
                d.day === state.day &&
                d.phase ===
                  (state.phase === "HUNTER_RESULT" ? "HUNTER" : "DICTATOR"),
            )
            .map((d) => toPublicDeath(state, d)),
        }
      : null,
    shooterId:
      state.phase === "HUNTER"
        ? (state.hunter?.shooterId ?? null)
        : state.phase === "DICTATOR"
          ? (state.dictator?.shooterId ?? null)
          : null,
    gameOver: toGameOver(state),
  });
}

export function toPrivatePlayerState(
  state: GameState,
  id: string,
): PrivatePlayerState {
  const p = state.players[id];
  const wolf = p.team === "WEREWOLF" || p.role === "WHITE_WOLF";
  const night =
    state.phase === "WOLF_VOTE" || state.phase === "NIGHT_ABILITY"
      ? state.night
      : null;
  const a = p.ability;
  const remainingUses =
    a && "used" in a
      ? Number(!a.used)
      : a?.role === "WITCH"
        ? Number(!a.healPotionUsed) + Number(!a.deathPotionUsed)
        : null;
  const blockedTargetIds =
    a?.role === "DOCTOR" &&
    a.lastHealDay === state.day - 1 &&
    a.lastHealTargetId
      ? [a.lastHealTargetId]
      : a?.role === "ANESTHETIST" &&
          a.lastSedateDay === state.day - 1 &&
          a.lastSedateTargetId
        ? [a.lastSedateTargetId]
        : a?.role === "ASSASSIN" || a?.role === "DETECTIVE" || a?.role === "COWBOY"
          ? [p.id]
          : [];
  return structuredClone({
    playerId: id,
    team: p.team,
    role: p.role,
    lastNightInfected: p.lastNightInfected,
    knownWolfIds: wolf
      ? Object.values(state.players)
          .filter(
            (other) => other.team === "WEREWOLF" || other.role === "WHITE_WOLF",
          )
          .map((other) => other.id)
      : null,
    ability: a
      ? {
          role: a.role,
          availableTonight: getAvailableNightActions(state, p).length > 0,
          remainingUses,
          blockedTargetIds,
          ...(a.role === "WITCH"
            ? {
                witchPotions: {
                  heal: !a.healPotionUsed,
                  death: !a.deathPotionUsed,
                },
              }
            : {}),
        }
      : null,
    night: night
      ? {
          ready: Object.hasOwn(night.ability.actions, id),
          submittedAction: night.ability.actions[id] ?? null,
          infectionTargetId:
            p.role === "BLACK_WOLF" && night.wolfVote.resolved
              ? night.wolfVote.resolvedTargetId
              : null,
          wolfVotes: wolf ? night.wolfVote.votes : null,
          wolfProposals: wolf ? night.wolfVote.proposals : null,
          wolfChat: wolf ? night.wolfVote.chat : null,
        }
      : null,
    myDayVote:
      state.phase === "DAY" ? (state.dayVote?.votes[id] ?? null) : null,
    myMayorVote: state.mayorElection?.votes[id] ?? null,
    mayorNomination:
      state.phase === "MAYOR_SUCCESSION" &&
      state.mayorSuccession?.previousMayorId === id
        ? {
            submitted: state.mayorSuccession.submitted,
            targetId: state.mayorSuccession.targetId,
          }
        : null,
    sedated: night?.sedatedIds.includes(id) ?? false,
    voteWeight: voteWeight(state, id),
    isShooter:
      (state.phase === "HUNTER" && state.hunter?.shooterId === id) ||
      (state.phase === "DICTATOR" && state.dictator?.shooterId === id),
    investigations: p.investigations,
    // 밤 결과·사냥꾼·독재자·시장 승계 중에는 당일 능력 처치 결과를 숨긴다.
    // DAY에 진입한 결과는 이후 밤과 재접속 시에도 계속 제공한다.
    independentKills: p.independentKills.filter(
      (result) =>
        state.phase === "GAME_OVER" || result.day <= (state.dayVote?.day ?? 0),
    ),
  });
}
