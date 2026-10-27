import {
  type GameSettings,
  type GameState,
  PLAYER_COLORS,
  type PlayerState,
} from "../../types/game.js";

/** 로비 기본 설정. 시작 전 방장이 실제 입장 인원에 맞춰 진영 인원을 설정한다. */
export function createDefaultSettings(): GameSettings {
  return {
    maxPlayers: 10,
    teamCounts: { citizen: 7, werewolf: 3 },
    roles: {
      citizen: {
        DOCTOR: false,
        GUARD: false,
        DETECTIVE: false,
        HUNTER: false,
        DICTATOR: false,
        WITCH: false,
      },
      werewolf: { BLACK_WOLF: false, GRAY_WOLF: false },
      shared: {
        ANESTHETIST: false,
        GRAVEKEEPER: false,
        AGITATOR: false,
        INFORMANT: false,
        ENGINEER: false,
        COWBOY: false,
      },
      independent: { WHITE_WOLF: false, WIZARD: false, ASSASSIN: false },
    },
    modes: { blind: false },
    phaseDurations: {
      MAYOR_ELECTION: 120,
      MAYOR_SUCCESSION: 15,
      WOLF_VOTE: 30,
      NIGHT_ABILITY: 30,
      DAY: 180,
    },
  };
}

export function createLobbyPlayer(id: string, nickname: string): PlayerState {
  return {
    id,
    nickname,
    color: PLAYER_COLORS[0],
    ready: false,
    connected: false,
    seatIndex: 0,
    team: "CITIZEN",
    originalTeam: "CITIZEN",
    role: null,
    originalRole: null,
    lastNightInfected: false,
    ability: null,
    investigations: [],
    independentKills: [],
    alive: true,
    death: null,
  };
}

export function createLobbyState(
  roomId: string,
  roomCode: string,
  host: PlayerState,
): GameState {
  return {
    roomId,
    roomCode,
    hostId: host.id,
    settings: createDefaultSettings(),
    phase: "LOBBY",
    phaseStartedAt: Date.now(),
    phaseEndsAt: null,
    day: 1,
    players: { [host.id]: host },
    seatOrder: [host.id],
    mayorId: null,
    pendingMayorId: null,
    mayorSuccession: null,
    mayorElection: null,
    night: null,
    dayVote: null,
    hunter: null,
    dictator: null,
    pendingHunterIds: [],
    pendingNightEffects: null,
    pendingDayEffects: {
      hideVoteDeathTeam: false,
      lassoTargetId: null,
      agitationVotes: {},
      dictatorId: null,
      wizardShieldNotice: false,
      infectionNotice: false,
      informantReveals: [],
      engineerDetections: [],
      detectiveReveals: [],
    },
    lastNightResult: null,
    lastVoteResult: null,
    deaths: [],
    gameOver: null,
  };
}
