import type {
  DeathCause,
  GameState,
  NightAction,
  NightResult,
  PlayerId,
  PlayerState,
} from "../../../../types/game.js";
import { requireNight } from "../wolf-vote/voters.js";
import {
  canUseNightAbility,
  nightActionSchema,
  validateAction,
} from "./actions.js";

interface SubmittedAction {
  player: PlayerState;
  action: NonNullable<NightAction>;
}

/** 전송 계층과 무관하게 최종 생존 상태와 다음 낮에 필요한 결과를 확정한다. */
export function onExitNightAbility(state: GameState): void {
  const night = requireNight(state);
  if (state.lastNightResult?.day === state.day) return;
  if (night.day !== state.day || !night.wolfVote.resolved) {
    throw new Error(
      "Cannot resolve abilities without the current night's wolf vote",
    );
  }

  const submitted: SubmittedAction[] = [];

  for (const player of Object.values(state.players)) {
    const parsed = nightActionSchema.safeParse(
      Object.hasOwn(night.ability.actions, player.id)
        ? night.ability.actions[player.id]
        : null,
    );
    if (
      parsed.success &&
      parsed.data !== null &&
      canUseNightAbility(state, player) &&
      validateAction(state, player, parsed.data) === null
    ) {
      submitted.push({ player, action: parsed.data });
    } else if (player.ability && player.role !== "HUNTER") {
      // 미제출과 마취 등으로 무효화된 입력은 횟수·사용 기록을 소모하지 않는다.
      night.ability.actions[player.id] = null;
    }
  }
  const usedIds = new Set(submitted.map(({ player }) => player.id));
  const effects = state.pendingDayEffects;

  for (const id of Object.keys(effects.gamblerResults)) {
    if (
      !submitted.some(
        ({ player, action }) =>
          player.id === id && action.type === "GAMBLER_ROLL",
      )
    ) {
      delete effects.gamblerResults[id];
    }
  }

  const protectedIds = new Set<PlayerId>();
  const deaths = new Map<PlayerId, DeathCause>();
  const sedatedIds = new Set<PlayerId>();
  const informantTargets = new Set<PlayerId>();
  const engineerTargets = new Set<PlayerId>();
  const wizardGuesses: {
    playerId: PlayerId;
    targetId: PlayerId;
    success: boolean;
  }[] = [];

  let protectedId: PlayerId | null = null;
  let infecting = false;
  let healPotion = false;

  // 감염 전 상태로 추측 결과와 보호를 결정하고, 유효한 행동의 사용 기록을 갱신한다.
  for (const { player, action } of submitted) {
    const ability = player.ability;

    switch (action.type) {
      case "ANESTHETIST_SEDATE":
        sedatedIds.add(action.targetId);
        if (ability?.role === "ANESTHETIST") {
          ability.lastSedateTargetId = action.targetId;
          ability.lastSedateDay = state.day;
        }
        break;
      case "AGITATOR_AGITATE":
        effects.agitationVotes[action.targetId] =
          (effects.agitationVotes[action.targetId] ?? 0) + 1;
        break;
      case "DICTATOR_ACTIVATE":
        effects.dictatorIds.push(player.id);
        if (ability?.role === "DICTATOR") ability.used = true;
        break;
      case "INFORMANT_REVEAL":
        informantTargets.add(action.targetId);
        // 공개 시점에만 사용 완료. DAY가 예약된 공개를 처리할 때 used를 갱신한다.
        break;
      case "ENGINEER_INSTALL":
        engineerTargets.add(action.targetId);
        break;
      case "DOCTOR_HEAL":
        protectedId = action.targetId;
        protectedIds.add(action.targetId);
        if (ability?.role === "DOCTOR") {
          ability.lastHealTargetId = action.targetId;
          ability.lastHealDay = state.day;
        }
        break;
      case "WIZARD_PROTECT":
        protectedIds.add(player.id);
        break;
      case "WIZARD_GUESS": {
        const target = state.players[action.targetId];
        const success =
          action.guess.kind === "TEAM"
            ? target.team === action.guess.team
            : target.role === action.guess.role;
        wizardGuesses.push({
          playerId: player.id,
          targetId: target.id,
          success,
        });
        if (success && action.guess.kind === "ROLE")
          protectedIds.add(player.id);
        state.privateNotices[player.id] ??= [];
        state.privateNotices[player.id].push({
          type: "WIZARD_GUESS_RESULT",
          day: state.day,
          targetId: target.id,
          success,
        });
        break;
      }
      case "BLACK_WOLF_INFECT":
        infecting = true;
        if (ability?.role === "BLACK_WOLF") ability.used = true;
        break;
      case "WHITE_WOLF_KILL":
        if (ability?.role === "WHITE_WOLF") ability.lastUsedDay = state.day;
        break;
      case "WITCH_HEAL_POTION":
        healPotion = true;
        if (ability?.role === "WITCH") ability.healPotionUsed = true;
        break;
      case "WITCH_DEATH_POTION":
        if (ability?.role === "WITCH") ability.deathPotionUsed = true;
        break;
      case "GUARD_INVESTIGATE":
      case "GRAVEKEEPER_INVESTIGATE":
      case "GAMBLER_ROLL":
        // 제출 시 확정한 개인 결과를 유지한다.
        break;
    }
  }
  state.pendingNightEffects = {
    day: state.day + 1,
    sedatedIds: [...sedatedIds],
  };

  function attack(
    targetId: PlayerId,
    cause: DeathCause,
    ignoresProtection = false,
  ): void {
    if (
      Object.hasOwn(state.players, targetId) &&
      state.players[targetId].alive &&
      (ignoresProtection || !protectedIds.has(targetId)) &&
      !deaths.has(targetId)
    ) {
      deaths.set(targetId, cause);
    }
  }

  const wolfTargetId = night.wolfVote.resolvedTargetId;
  if (!infecting && wolfTargetId !== null) attack(wolfTargetId, "WOLF_ATTACK");

  for (const { action } of submitted) {
    if (action.type === "WHITE_WOLF_KILL")
      attack(action.targetId, "WHITE_WOLF_ATTACK");
  }

  for (const { action } of submitted) {
    if (action.type === "WITCH_DEATH_POTION")
      attack(action.targetId, "DEATH_POTION");
  }

  for (const guess of wizardGuesses) {
    if (guess.success) attack(guess.targetId, "WIZARD_GUESS");
    else attack(guess.playerId, "WIZARD_BACKFIRE", true);
  }

  // 이번 밤 사망 예정자만 모두 회복한다. 이전 밤의 사망자는 되살리지 않는다.
  const healedIds = healPotion ? [...deaths.keys()] : [];
  if (healPotion) deaths.clear();

  const result: NightResult = {
    day: state.day,
    deaths: [],
    protectedId,
    healedIds,
  };

  for (const [playerId, cause] of deaths) {
    const player = state.players[playerId];
    const record = {
      playerId,
      cause,
      day: state.day,
      phase: "NIGHT_ABILITY" as const,
      teamAtDeath: player.team,
      roleAtDeath: player.role,
    };

    player.alive = false;
    player.death = record;
    state.deaths.push(record);
    result.deaths.push(record);

    if (state.mayorId === playerId) state.mayorId = null;
    if (
      player.role === "HUNTER" &&
      !state.pendingHunterIds.includes(playerId)
    ) {
      state.pendingHunterIds.push(playerId);
    }
  }

  // 감염은 보호를 무시하며, 다른 공격으로 최종 사망한 대상에게는 적용하지 않는다.
  if (
    infecting &&
    wolfTargetId !== null &&
    state.players[wolfTargetId]?.alive
  ) {
    const target = state.players[wolfTargetId];
    target.team = "WEREWOLF";
    target.infectedLastNight = true;

    if (
      target.role === "DOCTOR" ||
      target.role === "GUARD" ||
      target.role === "HUNTER" ||
      target.role === "DICTATOR" ||
      target.role === "WITCH"
    ) {
      target.role = null;
      target.ability = null;
    }

    effects.infectionNotice = true;
    state.privateNotices[target.id] ??= [];
    state.privateNotices[target.id].push({ type: "INFECTED", day: state.day });
  }

  for (const id of Object.keys(effects.agitationVotes)) {
    if (!state.players[id].alive) delete effects.agitationVotes[id];
  }

  effects.informantReveals = [...informantTargets].map((targetId) => {
    const target = state.players[targetId];
    return { targetId, team: target.team, role: target.role };
  });

  effects.engineerDetections = [...engineerTargets].map((targetId) => ({
    targetId,
    usedAbility: usedIds.has(targetId),
  }));

  state.lastNightResult = result;
}
