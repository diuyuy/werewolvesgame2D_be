import type { DeathCause, DeathRecord, GameState } from "../../types/game.js";

// 프런트 연출 설정과 동일한 값(ms). 프런트 타이밍 변경 시 함께 갱신한다.
const DEATH_SCENE = {
  focusMs: 700,
  holdMs: 500,
  returnMs: 600,
  tipMs: 200,
  settleMs: 260,
};
const SHOT_SCENE = {
  aimHoldMs: 700,
  recoilMs: 90,
  recoilReturnMs: 280,
  weaponFadeMs: 200,
  holdMs: 400,
};
// delayMs + durationMs + max(lifespan.max, glowOutMs) + SHOT_SCENE.holdMs
const MAYOR_INAUGURATION_SCENE_MS = 500 + 1500 + 1100 + SHOT_SCENE.holdMs;
const ANNOUNCEMENT_TOTAL_MS = 3000 + 500;
const FOCUS_FRAME_MS =
  DEATH_SCENE.focusMs + DEATH_SCENE.holdMs + DEATH_SCENE.returnMs;
const HEAL_SCENE_MS = FOCUS_FRAME_MS + 1400 + 1100;

/** 사망 원인별 효과가 끝날 때까지 걸리는 시간. 효과가 없는 원인은 0. */
function deathEffectMs(cause: DeathCause): number {
  switch (cause) {
    case "WOLF_ATTACK":
    case "WHITE_WOLF_ATTACK":
    case "ASSASSIN_ATTACK":
      // slashMs + staggerMs * (count - 1) + holdMs + fadeMs
      return 110 + 70 * (3 - 1) + 300 + 300;
    case "DEATH_POTION":
      // durationMs + lifespan.max
      return 1300 + 1000;
    case "WIZARD_GUESS":
    case "WIZARD_BACKFIRE":
      // flickers * (flickerMs + gapMs)
      return 3 * (70 + 50);
    default:
      return 0;
  }
}

/** 사냥꾼은 총을 들며, 사냥꾼·블라인드 모드는 진영 알림을 생략한다. */
function deathSceneMs(death: DeathRecord, blind: boolean): number {
  const isHunter = death.roleAtDeath === "HUNTER";
  const pose = isHunter ? 1000 : DEATH_SCENE.tipMs + DEATH_SCENE.settleMs;
  const announce = !isHunter && !blind ? ANNOUNCEMENT_TOTAL_MS : 0;
  return FOCUS_FRAME_MS + deathEffectMs(death.cause) + pose + announce;
}

/** 프런트 nightResultSceneMs와 동일한 밤 결과 연출 전체 시간(상한). */
export function nightResultSceneMs(state: GameState): number {
  const result = state.lastNightResult;
  if (!result) return 0;

  const { protectedId, healedIds, deaths } = result;
  const savedCount = new Set(
    protectedId ? [protectedId, ...healedIds] : healedIds,
  ).size;

  const deathsMs =
    deaths.length === 0
      ? 1000
      : deaths.reduce(
          (sum, death) => sum + deathSceneMs(death, state.settings.modes.blind),
          0,
        );
  return (
    savedCount * HEAL_SCENE_MS +
    deathsMs +
    (state.settings.modes.blind ? 500 : 0)
  );
}

/** 마법사 보호 → 감염 → 밀고자 순차 공개 → 엔지니어 장비 일괄 연출에 시작·끝 여유를 더한다. */
export function dayAnnounceSceneMs(state: GameState): number {
  const {
    wizardShieldNotice,
    infectionNotice,
    informantReveals,
    engineerDetections,
    detectiveReveals,
  } = state.pendingDayEffects;
  if (
    !wizardShieldNotice &&
    !infectionNotice &&
    informantReveals.length === 0 &&
    engineerDetections.length === 0 &&
    detectiveReveals.length === 0
  ) {
    return 0;
  }

  return (
    1000 +
    (wizardShieldNotice ? 5500 : 0) +
    (infectionNotice ? 5500 : 0) +
    informantReveals.length * 6500 +
    (engineerDetections.length > 0 ? 2000 : 0) +
    detectiveReveals.reduce(
      (sum, reveal) => sum + (reveal.suspectIds.length === 1 ? 4_000 : 5_500),
      0,
    ) +
    (state.settings.modes.blind ? 1000 : 0)
  );
}

/** 처형자가 없으면 미처형 알림만 보여 준다. */
export function voteResultSceneMs(state: GameState): number {
  const killedId = state.lastVoteResult?.killedId;
  const death = killedId ? state.players[killedId]?.death : null;
  const blind = state.settings.modes.blind;
  if (!death) return ANNOUNCEMENT_TOTAL_MS + (blind ? 1000 : 0) + 1000;

  const extraHoldMs = blind ? 3300 : 0;
  return deathSceneMs(death, blind) + extraHoldMs + 1000;
}

/** 프런트 playShotResult와 동일한 사격 결과 연출 전체 시간(상한). */
export function shotResultSceneMs(state: GameState): number {
  const isHunter = state.phase === "HUNTER_RESULT";
  const shot = isHunter ? state.hunter : state.dictator;
  if (!shot) return 0;

  // 공개 lastShotResult와 동일하게 이번 사격 페이즈의 사망만 집계한다.
  const deaths = state.deaths.filter(
    (death) =>
      death.day === state.day &&
      death.phase === (isHunter ? "HUNTER" : "DICTATOR"),
  );
  const backfire = deaths.find((death) => death.playerId === shot.shooterId);
  const hits = deaths.filter((death) => death.playerId !== shot.shooterId);
  const collapseMs = DEATH_SCENE.tipMs + DEATH_SCENE.settleMs;
  const fireMs = shot.targetId
    ? Math.max(
        SHOT_SCENE.recoilMs + SHOT_SCENE.recoilReturnMs,
        ...hits.map((death) => deathEffectMs(death.cause) + collapseMs),
      )
    : 0;
  const shooterMs = backfire
    ? deathEffectMs(backfire.cause) + collapseMs
    : SHOT_SCENE.weaponFadeMs + (isHunter ? collapseMs : 0);
  // 독재자가 시민이 아닌 대상을 쏘면(역효과 없음) 시장 취임 연출이 이어진다.
  const inaugurationMs =
    !isHunter && shot.targetId && !backfire ? MAYOR_INAUGURATION_SCENE_MS : 0;
  const announceMs = state.settings.modes.blind
    ? 0
    : hits.length * ANNOUNCEMENT_TOTAL_MS;

  return (
    SHOT_SCENE.aimHoldMs +
    fireMs +
    SHOT_SCENE.holdMs +
    shooterMs +
    SHOT_SCENE.holdMs +
    inaugurationMs +
    announceMs +
    (isHunter ? 0 : 2000) +
    (state.settings.modes.blind ? 2000 : 0)
  );
}
