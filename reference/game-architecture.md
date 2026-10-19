# Game Architecture

## Domain 계층 (socket.io 비의존)

**1. `PhaseMachine`**

- 역할: 현재 phase 인덱스 관리, phase 전환, `onEnter`/`onExit` 호출, duration 타이머 등록
- 상속: `EventEmitter`
- 발행 이벤트: `phase:entered`, `phase:deadlineShortened` (`PhaseMachineEvents`)
- 의존성: `phases` 배열 기반으로 생성한 `Map<PhaseName, PhaseDef>`, `GameScheduler`
- 핵심 메서드:
  - `enterPhase`: `onEnter`, 타이머 설정 및 최초 조기 종료 검사를 마친 뒤 `phase:entered` 발행. 이벤트에는 phase, day, 시작·마감 시각과 서버 현재 시각 포함
  - `advance`:
    - 실행중인 타이머 clear, `phase.onExit?.()` 호출
    - `phase.next()`를 통해 다음 phase 이름 획득, `this.enterPhase(nextPhase)` 호출
  - `checkEarlyExit`: GameEngine.handleCommand가 핸들러 실행 후 호출.
  - `scheduleAdvance`: 페이즈 조기 종료 시 `completionDelay` 후 전환을 예약. 진행 중 마감이 실제로 앞당겨진 경우에만 `phase:deadlineShortened` 발행. 진입 중 단축은 `phase:entered`에 포함

**2. `Scheduler` (인터페이스 역할, 실제로는 두 구현체)**

- `RealScheduler`: `setTimeout`/`clearTimeout` 래핑
- `FakeScheduler`: 테스트용, 시간을 강제로 흘려보내는 `tick()` 메서드 제공
- 역할: duration 제어를 `PhaseMachine`에서 분리해서 테스트 가능하게 만듦

**3. `GameEngine`**

- 역할: 게임 하나의 상태(`state`)와 `PhaseMachine`을 소유. 들어온 명령을 현재 phase의 `handlers`로 라우팅
- 상속: `EventEmitter`
- 발행 이벤트: 페이즈 이벤트 재발행, `day:voteUpdated`, `wolf:voteUpdated`, `player:privateChanged`, `game:ended` (`GameDomainEvents`)
- 메서드: `handleCommand(cmd)` (`handleCommand`는 특정 데이터를 반환할 수 있음)
- 핸들러에 선택적 `HandlerContext`를 전달. 핸들러는 성공한 변경만 `context.record(event)`로 기록하며 기존 Ack 반환값 유지
- 명령 실행과 조기 종료 검사 완료 후 이벤트 발행. 검사 중 마감 변경도 보류하며, 같은 플레이어의 개인 변경은 명령당 한 번만 발행
- 확정된 `gameOver`를 페이즈 진입 또는 명령 완료 시 처음 관측하면 `game:ended` 발행. 승패 판정 자체는 도메인 규칙의 책임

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
  handlers?: Record<string, (state: TState, cmd: TCmd, context?: HandlerContext) => HandlerResult>;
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

- 역할: `roomId -> Room`(= `{ roomId, gameEngine }`) 맵 관리. 플레이어는 엔진 상태에서 조회
- 메서드: `create(roomId, initialState)`, `get(roomId)`, `remove(roomId)`
- 생성은 엔진을 자동 시작하지 않음. Gateway 연결 후 호출부에서 `gameEngine.start()` 실행
- `remove` 시 `room:removed`로 Gateway 구독을 해제하고 `gameEngine.dispose()`로 타이머·리스너 정리

**6. `CommandDispatcher`**

- 역할: `roomId`로 room을 찾아 `room.gameEngine.handleCommand(cmd)` 호출
- 필요시 로깅/유효성 검사/rate limit 같은 미들웨어 체인 삽입 지점
- 게임 규칙은 전혀 모름 — 순수 라우팅

**7. `SocketGateway`**

- 역할: room 생성 시 `gameEngine`의 도메인 이벤트를 구독해서 `io.to(roomId).emit(...)`으로 변환
- 소켓 → 도메인 방향은 `gameHandlers`가, 도메인 → 소켓 방향은 이쪽이 담당 (양방향 번역이 한곳에 모임)
- `attachRoom`은 중복 구독을 방지하고 `detachRoom` 및 `dispose`는 등록한 이벤트 리스너만 해제
- 공개·개인 상태 변환은 내부 상태와 참조를 공유하지 않으며, 개인 전송은 현재 세션 소켓의 플레이어·방 소속을 확인

| 도메인 이벤트 | 소켓 전송 |
| --- | --- |
| `phase:entered` | 방 전체에 `game:state`, 각 플레이어에 `game:private`와 미전송 개인 알림 |
| `phase:deadlineShortened` | 방 전체에 `game:timerShortened` (낮·늑대 투표·능력·사격 등 모든 페이즈) |
| `day:voteUpdated` | 방 전체에 `day:voteProgress`. 개별 투표 대상은 비공개 |
| `wolf:voteUpdated` | 늑대 진영 및 하얀 늑대에게만 `game:private` |
| `player:privateChanged` | 지정된 플레이어에만 `game:private`와 미전송 개인 알림 |
| `game:ended` | 확정된 종료에 대해 `game:over` 한 번 전송 |

- 낮 투표는 진행 현황과 투표자 개인 변경을 기록. 밤 능력 제출은 사용자 개인 변경만 기록. 실패 입력 및 동일한 늑대 투표 재제출은 변경 이벤트 없음
- 사격 확인은 Ack 사용. 사망·사격 결과는 결과 페이즈 진입 시 공개
- 명령 이벤트 처리에서는 전체 공개 상태를 변환하지 않음. JSON 비교로 변경을 추론하지 않고 이벤트에 따라 필요한 데이터만 생성
- `publish(roomId)`는 명시적인 전체 재전송용. 자동 이벤트 처리는 `publish`를 호출하지 않음
- `syncPlayer`는 대상 소켓에 전체 공개·개인 상태 전송. 오프라인 동안의 개인 알림은 상태에 보존하며, 전송 커서로 알림 이벤트 중복 방지
- `game:started`·`game:sync`의 방 메타데이터 조립 및 미완성 시장 선거·채팅·승패 판정 구현은 후속 작업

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
