import type { GameSettings, GameState, PlayerState } from "../../types/game.js";

/** 로비 기본 설정. 시작 전 방장이 실제 입장 인원에 맞춰 진영 인원을 설정한다. */
export function createDefaultSettings(): GameSettings {
  return {
    maxPlayers: 10,
    teamCounts: { citizen: 7, werewolf: 3 },
    roles: {
      citizen: {
        DOCTOR: false,
        GUARD: false,
        HUNTER: false,
        DICTATOR: false,
        WITCH: false,
      },
      werewolf: { BLACK_WOLF: false },
      shared: {
        ANESTHETIST: false,
        GRAVEKEEPER: false,
        AGITATOR: false,
        INFORMANT: false,
        ENGINEER: false,
        GAMBLER: false,
      },
      independent: { WHITE_WOLF: false, WIZARD: false },
    },
    modes: { blind: false },
    phaseDurations: {
      MAYOR_ELECTION: 120,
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
    // MVP에서는 방 생성자와 입장자 모두 자동으로 준비한다.
    ready: true,
    connected: false,
    seatIndex: 0,
    team: "CITIZEN",
    originalTeam: "CITIZEN",
    role: null,
    originalRole: null,
    lastNightInfected: false,
    ability: null,
    investigations: [],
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
    mayorElection: null,
    night: null,
    dayVote: null,
    hunter: null,
    dictator: null,
    pendingHunterIds: [],
    pendingNightEffects: null,
    pendingDayEffects: {
      agitationVotes: {},
      gamblerResults: {},
      dictatorId: null,
      infectionNotice: false,
      informantReveals: [],
      engineerDetections: [],
    },
    lastNightResult: null,
    lastVoteResult: null,
    deaths: [],
    gameOver: null,
  };
}
