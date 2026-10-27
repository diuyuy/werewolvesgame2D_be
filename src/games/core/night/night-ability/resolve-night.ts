import type {
  DeathCause,
  DeathRecord,
  GameState,
  NightAction,
  PlayerId,
} from "../../../../types/game.js";
import { vacateMayor } from "../../mayor/office.js";
import { canSubmitNightAction, isNightAction } from "./ability-rules.js";

/** 입력은 동시에 발동한다. 사망·감염으로 다른 플레이어의 입력이 취소되지 않는다. */
export function resolveNight(state: GameState): void {
  const night = state.night;

  if (
    !night ||
    night.day !== state.day ||
    !night.wolfVote.resolved ||
    state.lastNightResult?.day === night.day
  )
    return;

  const actions: Array<[PlayerId, NonNullable<NightAction>]> = [];

  for (const player of Object.values(state.players)) {
    const action: unknown = Object.hasOwn(night.ability.actions, player.id)
      ? night.ability.actions[player.id]
      : null;
    if (
      isNightAction(action) &&
      action !== null &&
      canSubmitNightAction(state, player, action)
    ) {
      actions.push([player.id, action]);
    } else {
      night.ability.actions = { ...night.ability.actions, [player.id]: null };
    }
    player.lastNightInfected = false;
  }

  let protectedId: PlayerId | null = null;
  let healingPotion = false;
  let infectionTargetId: PlayerId | null = null;
  const wizardProtected = new Set<PlayerId>();
  const attacks: Array<{
    targetId: PlayerId;
    cause: DeathCause;
    culpritIds: PlayerId[];
    /** 본인 능력 처치의 정보 수령자. 늑대 투표 및 추측 실패에는 지정하지 않는다. */
    independentKillerId?: PlayerId;
  }> = [];
  const revealTargets = new Set<PlayerId>();
  const engineerTargets = new Set<PlayerId>();
  const sedatedIds = new Set<PlayerId>();
  const effects = state.pendingDayEffects;

  for (const [playerId, action] of actions) {
    const ability = state.players[playerId].ability;

    switch (action.type) {
      case "DOCTOR_HEAL":
        protectedId = action.targetId;

        if (ability?.role === "DOCTOR") {
          ability.lastHealTargetId = action.targetId;
          ability.lastHealDay = state.day;
        }
        break;
      case "ANESTHETIST_SEDATE":
        sedatedIds.add(action.targetId);

        if (ability?.role === "ANESTHETIST") {
          ability.lastSedateTargetId = action.targetId;
          ability.lastSedateDay = state.day;
        }
        break;
      case "DICTATOR_ACTIVATE":
        effects.dictatorId = playerId;
        if (ability?.role === "DICTATOR") ability.used = true;
        break;
      case "WITCH_HEAL_POTION":
        healingPotion = true;
        if (ability?.role === "WITCH") ability.healPotionUsed = true;
        break;
      case "WITCH_DEATH_POTION":
        attacks.push({
          targetId: action.targetId,
          cause: "DEATH_POTION",
          culpritIds: [playerId],
        });
        if (ability?.role === "WITCH") ability.deathPotionUsed = true;
        break;
      case "BLACK_WOLF_INFECT":
        infectionTargetId = night.wolfVote.resolvedTargetId;
        if (ability?.role === "BLACK_WOLF") ability.used = true;
        break;
      case "GRAY_WOLF_HIDE":
        // 사망 확정 전에 예약하므로 같은 밤 사용자가 사망해도 유지한다.
        effects.hideVoteDeathTeam = true;
        if (ability?.role === "GRAY_WOLF") ability.lastUsedDay = state.day;
        break;
      case "AGITATOR_AGITATE":
        effects.agitationVotes = {
          ...effects.agitationVotes,
          [action.targetId]:
            (Object.hasOwn(effects.agitationVotes, action.targetId)
              ? effects.agitationVotes[action.targetId]
              : 0) + 1,
        };
        break;
      case "INFORMANT_REVEAL":
        revealTargets.add(action.targetId);
        if (ability?.role === "INFORMANT") ability.used = true;
        break;
      case "ENGINEER_INSTALL":
        engineerTargets.add(action.targetId);
        break;
      case "COWBOY_LASSO":
        // 사망 처리 전에 예약하며, 사용자가 사망해도 효과와 쿨다운을 유지한다.
        effects.lassoTargetId = action.targetId;
        if (ability?.role === "COWBOY") ability.lastUsedDay = state.day;
        break;
      case "WHITE_WOLF_KILL":
        attacks.push({
          targetId: action.targetId,
          cause: "WHITE_WOLF_ATTACK",
          culpritIds: [playerId],
          independentKillerId: playerId,
        });
        if (ability?.role === "WHITE_WOLF") ability.lastUsedDay = state.day;
        break;
      case "ASSASSIN_KILL":
        attacks.push({
          targetId: action.targetId,
          cause: "ASSASSIN_ATTACK",
          culpritIds: [playerId],
          independentKillerId: playerId,
        });
        break;
      case "WIZARD_PROTECT":
        wizardProtected.add(playerId);
        break;
      case "WIZARD_GUESS": {
        // 사망·감염 확정 전 스냅샷을 사용한다.
        const target = state.players[action.targetId];
        const success =
          action.guess.kind === "TEAM"
            ? target.team === action.guess.team
            : target.role === action.guess.role;
        if (success && action.guess.kind === "ROLE")
          wizardProtected.add(playerId);
        attacks.push({
          targetId: success ? target.id : playerId,
          cause: success ? "WIZARD_GUESS" : "WIZARD_BACKFIRE",
          culpritIds: [playerId],
          independentKillerId: success ? playerId : undefined,
        });
        break;
      }
      // 탐정은 최종 밤 사망 확정 후 판정한다. 조사는 제출 시에만 실행한다.
      case "DETECTIVE_WATCH":
      case "GUARD_INVESTIGATE":
      case "GRAVEKEEPER_INVESTIGATE":
        break;
    }
  }

  if (sedatedIds.size > 0) {
    state.pendingNightEffects = {
      day: state.day + 1,
      sedatedIds: [...sedatedIds],
    };
  }

  const wolfTargetId = night.wolfVote.resolvedTargetId;
  if (
    wolfTargetId !== null &&
    infectionTargetId === null &&
    Object.hasOwn(state.players, wolfTargetId) &&
    state.players[wolfTargetId].alive
  ) {
    attacks.unshift({
      targetId: wolfTargetId,
      cause: "WOLF_ATTACK",
      culpritIds: night.wolfVote.initialWolfIds,
    });
  }

  if (!attacks.some((attack) => attack.targetId === protectedId)) {
    protectedId = null;
  }

  // 중복 피격 시 명세의 공격 순서상 첫 원인을 사망 기록에 남긴다.
  const attackOrder: Partial<Record<DeathCause, number>> = {
    WOLF_ATTACK: 0,
    WHITE_WOLF_ATTACK: 1,
    ASSASSIN_ATTACK: 2,
    DEATH_POTION: 3,
    WIZARD_GUESS: 4,
    WIZARD_BACKFIRE: 4,
  };
  attacks.sort(
    (a, b) => (attackOrder[a.cause] ?? 5) - (attackOrder[b.cause] ?? 5),
  );
  const deaths = new Map<PlayerId, DeathCause>();
  const culpritsByTarget = new Map<PlayerId, Set<PlayerId>>();
  const independentKillCandidates: Array<{
    killerId: PlayerId;
    targetId: PlayerId;
  }> = [];
  const wizardShieldedIds = new Set<PlayerId>();
  effects.wizardShieldNotice = false;

  for (const attack of attacks) {
    if (attack.targetId === protectedId) continue;
    if (
      wizardProtected.has(attack.targetId) &&
      (attack.cause === "WOLF_ATTACK" ||
        attack.cause === "WHITE_WOLF_ATTACK" ||
        attack.cause === "ASSASSIN_ATTACK" ||
        attack.cause === "DEATH_POTION")
    ) {
      wizardShieldedIds.add(attack.targetId);
      // 의사 치료는 위에서 우선 적용한다. 마녀가 치료한 밤도 보호 공지는 숨긴다.
      if (!healingPotion) effects.wizardShieldNotice = true;
      continue;
    }
    if (attack.independentKillerId !== undefined) {
      independentKillCandidates.push({
        killerId: attack.independentKillerId,
        targetId: attack.targetId,
      });
    }
    const culprits =
      culpritsByTarget.get(attack.targetId) ?? new Set<PlayerId>();
    for (const id of attack.culpritIds) culprits.add(id);
    culpritsByTarget.set(attack.targetId, culprits);
    if (!deaths.has(attack.targetId)) deaths.set(attack.targetId, attack.cause);
  }
  // 물약 사용 시 자기 보호로 막은 실제 피격도 치료 연출에 포함한다.
  const healedIds = healingPotion
    ? [...new Set([...deaths.keys(), ...wizardShieldedIds])]
    : [];
  if (healingPotion) deaths.clear();

  const records: DeathRecord[] = [];

  for (const [playerId, cause] of deaths) {
    const player = state.players[playerId];
    if (!player.alive) continue;

    const record = {
      playerId,
      cause,
      day: state.day,
      phase: state.phase,
      teamAtDeath: player.team,
      roleAtDeath: player.role,
    };
    player.alive = false;
    player.death = record;
    records.push(record);

    state.deaths.push(record);

    vacateMayor(state, playerId);
    if (
      player.role === "HUNTER" &&
      !state.pendingHunterIds.includes(playerId)
    ) {
      state.pendingHunterIds.push(playerId);
    }
  }

  // 대표 사망 원인뿐 아니라 보호에 막히지 않은 모든 공격의 범인을 보관한다.
  night.detectiveCases = actions.flatMap(([detectiveId, action]) => {
    if (action.type !== "DETECTIVE_WATCH" || !deaths.has(action.targetId))
      return [];
    const culpritIds = [...(culpritsByTarget.get(action.targetId) ?? [])];
    return culpritIds.length > 0
      ? [{ detectiveId, targetId: action.targetId, culpritIds, result: null }]
      : [];
  });

  // 대표 사망 원인과 무관하게 본인의 공격이 보호를 통과하고 최종 사망한 경우만 기록한다.
  // 능력 사용자가 같은 밤 사망하거나 감염되더라도 결과는 유지한다.
  for (const { killerId, targetId } of independentKillCandidates) {
    const death = records.find((record) => record.playerId === targetId);
    if (death) {
      state.players[killerId].independentKills.push({
        day: state.day,
        targetId: death.playerId,
        team: death.teamAtDeath,
        role: death.roleAtDeath,
      });
    }
  }

  // 감염은 모든 보호·치료를 무시한다. 다른 원인으로 최종 사망한 경우만 실패한다.
  if (infectionTargetId !== null && state.players[infectionTargetId]?.alive) {
    const target = state.players[infectionTargetId];
    target.team = "WEREWOLF";
    target.lastNightInfected = true;

    if (
      target.role === "DOCTOR" ||
      target.role === "GUARD" ||
      target.role === "DETECTIVE" ||
      target.role === "HUNTER" ||
      target.role === "DICTATOR" ||
      target.role === "WITCH" ||
      target.role === "WIZARD" ||
      target.role === "WHITE_WOLF" ||
      target.role === "ASSASSIN"
    ) {
      target.role = null;
      target.ability = null;
    }
    effects.infectionNotice = true;
  }

  effects.agitationVotes = Object.fromEntries(
    Object.entries(effects.agitationVotes).filter(
      ([id]) => state.players[id]?.alive,
    ),
  );
  if (
    effects.dictatorId !== null &&
    (!state.players[effects.dictatorId]?.alive ||
      state.players[effects.dictatorId].role !== "DICTATOR")
  ) {
    effects.dictatorId = null;
  }
  effects.informantReveals = [...revealTargets].map((targetId) => ({
    targetId,
    team: state.players[targetId].team,
    role: state.players[targetId].role,
  }));
  const usedAbilityIds = new Set(actions.map(([id]) => id));
  effects.engineerDetections = [...engineerTargets].map((targetId) => ({
    targetId,
    usedAbility: usedAbilityIds.has(targetId),
  }));
  state.lastNightResult = {
    day: state.day,
    deaths: records,
    protectedId,
    healedIds,
  };
}
