# Game Architecture

## Domain 계층 (socket.io 비의존)

**1. `PhaseMachine`**

- 역할: 현재 phase 인덱스 관리, phase 전환, `onEnter`/`onExit` 호출, duration 타이머 등록
- 상속: `EventEmitter`
- 발행 이벤트: 도메인 이벤트
- 의존성: `phases` 배열 기반으로 생성한 `Map<PhaseName, PhaseDef>` , `Scheduler`(실제 코드에서 GameScheduler 등 이름을 수정해야 함)
- 핵심 메서드:
  - `enterPhase`: `phase.onEnter?.()` 호출 및 scheduler를 통해 duration 후 `advance` 호출하는 setTimeout 호출
  - `advance`:
    - 실행중인 타이머 clear, `phase.onExit?.()` 호출
    - `phase.next()`를 통해 다음 phase 이름 획득 및 "phase:changed" 이벤트 emit, `this.enterPhase(nextPhase)` 호출
  - `checkEarlyExit`: GameEngine.handleCommand가 핸들러 실행 후 호출.
  - `scheduleAdvance`: `checkEarlyExit` 내에서 호출. 페이즈 조기 종료 시 `completionDelay` 후 다음 페이즈로 이동

**2. `Scheduler` (인터페이스 역할, 실제로는 두 구현체)**

- `RealScheduler`: `setTimeout`/`clearTimeout` 래핑
- `FakeScheduler`: 테스트용, 시간을 강제로 흘려보내는 `tick()` 메서드 제공
- 역할: duration 제어를 `PhaseMachine`에서 분리해서 테스트 가능하게 만듦

**3. `GameEngine`**

- 역할: 게임 하나의 상태(`state`)와 `PhaseMachine`을 소유. 들어온 명령을 현재 phase의 `handlers`로 라우팅
- 상속: `EventEmitter`
- 발행 이벤트: `phaseMachine`의 이벤트를 그대로 재발행
- 메서드: `handleCommand(cmd)` (`handleCommand`는 특정 데이터를 반환할 수 있음)

**4. `phases.ts` (클래스가 아닌 데이터 정의)**

- 역할: 각 phase의 `name`, `duration`, `onEnter`, `onExit`, `handlers`, `next`, `checkComplete`를 배열로 정의
- 여기가 실제 게임 규칙이 모이는 곳

```ts
type PhaseName = string;

interface PhaseDef<TState, TCmd> {
  name: PhaseName;
  duration?: number | ((state: TState) => number); // 라운드마다 duration이 달라질 수도 있음
  completionDelay?: number | ((state: TState) => number); // checkComplete true 이후 대기 시간
  onEnter?: (state: TState) => void;
  onExit?: (state: TState) => void;
  handlers?: Record<string, (state: TState, cmd: TCmd) => HandlerResult | void>;
  checkComplete?: (state: TState) => boolean;
  next: (state: TState, reason: TransitionReason) => PhaseName;
}

// phases.ts는 여전히 배열로 "정의"하되, 조회는 Map으로
export const phaseList: PhaseDef<GameState, GameCmd>[] = [
  /* ... */
];
```

## Application 계층 (도메인 ↔ 소켓 번역)

**5. `RoomManager`**

- 역할: `roomId -> Room`(= `{ gameEngine, players }`) 맵 관리
- 메서드: `create(roomId)`, `get(roomId)`, `remove(roomId)`
- `remove` 시 `gameEngine.phaseMachine.removeAllListeners()` 등 정리 필요 (메모리 누수 방지)

**6. `CommandDispatcher`**

- 역할: `roomId`로 room을 찾아 `room.gameEngine.handleCommand(cmd)` 호출
- 필요시 로깅/유효성 검사/rate limit 같은 미들웨어 체인 삽입 지점
- 게임 규칙은 전혀 모름 — 순수 라우팅

**7. `SocketGateway`**

- 역할: room 생성 시 `gameEngine`의 도메인 이벤트를 구독해서 `io.to(roomId).emit(...)`으로 변환
- 소켓 → 도메인 방향은 `gameHandlers`가, 도메인 → 소켓 방향은 이쪽이 담당 (양방향 번역이 한곳에 모임)

## Transport 계층 (Socket.io)

**8. `gameHandlers` (클래스가 아닌 등록 함수)**

- 역할: `socket.on('action:xxx', ...)`을 받아서 `CommandDispatcher.dispatch(roomId, cmd)` 호출만 함
  - 이때 ack로 전송할 데이터가 있을 시 `dispatch` 반환 값으로 데이터 전송 가능
- 에러는 `try/catch`로 잡아서 `socket.emit('error', ...)`로 변환

**9. `socketServer` (엔트리포인트)**

- 역할: `io` 인스턴스 생성, 연결 시 `roomManager`, `dispatcher` 주입, `attachRoom`(Gateway)과 `gameHandlers` 등록

## 구현 순서 추천

1. `Scheduler` (Real/Fake) — 가장 먼저, 이게 있어야 `PhaseMachine` 테스트 가능
2. `PhaseMachine` + `phases.ts` — 유닛테스트로 phase 전환/duration 검증
3. `GameEngine` — `handleCommand`가 phase의 `handlers`를 잘 호출하는지 테스트
4. `RoomManager`, `CommandDispatcher` — 여러 room 관리, 아직 소켓 없이 테스트 가능
5. `SocketGateway`, `gameHandlers`, `socketServer` — 마지막에 실제 소켓 연결

1~4번은 서버를 띄우지 않고도 전부 Vitest 등으로 테스트할 수 있고, 5번만 실제 socket.io/실제 클라이언트가 필요한 부분입니다.
