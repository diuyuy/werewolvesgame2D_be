# Werewolves Game 2D — Backend

> 웹 브라우저에서 실시간으로 즐기는 늑대인간(마피아) 게임의 게임 서버

![alt text](docs/screenshot.png)

| 항목              | 내용                                                                 |
| ----------------- | -------------------------------------------------------------------- |
| 프론트엔드 저장소 | [werewolvesgame2D_fe](https://github.com/diuyuy/werewolvesgame2D_fe) |
| 개발 기간         | 2026.10~2026.11                                                      |
| 개발 인원         | 1인 개발                                                             |

<br>

## 목차

1. [프로젝트 소개](#프로젝트-소개)
2. [주요 기능](#주요-기능)
3. [기술 스택](#기술-스택)
4. [아키텍처](#아키텍처)
5. [기술적 도전과 해결](#기술적-도전과-해결)
6. [시작하기](#시작하기)

<br>

## 프로젝트 소개

여러 사람이 모여 플레이하는 실시간 멀티플레이 늑대인간 게임입니다.
플레이어는 **시민 / 늑대인간 / 독립** 진영 중 하나에 무작위로 배정되고, 밤에는 능력을 쓰고 낮에는 토론과 투표로 상대 진영을 찾아내 제거합니다.

이 저장소는 게임 서버이며 아래 원칙을 따릅니다.

- 서버가 게임 상태의 단일 진실 공급원입니다. 클라이언트는 입력 전송과 렌더링만 담당합니다.
- 비공개 정보(직업, 진영, 조사 결과)는 권한이 있는 플레이어에게만 전송하고 전체 브로드캐스트하지 않습니다.
- 직업 배정, 동률 처리, 랜덤 지명 같은 모든 난수는 서버에서 추첨합니다.
- 게임 로직(페이즈 전환, 능력 판정, 승패)은 전송 계층과 분리해 서버 없이도 테스트할 수 있게 했습니다.

<br>

## 주요 기능

### 로비 / 방 관리

- 닉네임 입력 후 세션 토큰을 발급받아 접속합니다. 새로고침하거나 연결이 끊겨도 진행 중인 게임에 복귀합니다.
- 방 생성(제목, 최대 인원, 공개/비공개, 비밀번호), 방 목록 조회와 입장, 준비 상태 토글, 강퇴
- **방장 게임 설정**
  - 진영별 인원 수(시민 / 늑대인간 / 독립)
  - 사용할 직업 선택(모든 직업은 게임당 최대 1명)
  - 페이즈별 제한 시간(시장 선거, 늑대 투표, 능력 사용, 낮, 시장 승계)
  - 서버가 설정의 유효성(인원 합계, 진영 제약, 직업 수 상한)을 검증합니다.
- 게임이 끝나면 같은 방의 로비로 돌아갑니다.

### 게임 진행

- **시장 선거**: 게임 시작 시 시장을 선출합니다. 시장은 낮 투표에서 1.5표를 행사합니다.
- **밤**: 늑대인간 투표가 끝나면 모든 직업이 능력을 사용합니다.
- **밤 결과**: 보호, 치료, 감염,암살 등의 상호작용을 정해진 순서대로 판정합니다.
- **낮**: 토론과 투표를 한 페이즈에서 동시에 진행합니다. 낮 투표에서 과반수 이상 득표자는 사망합니다.
- **특수 페이즈**: 사냥꾼과 독재자의 사격, 시장이 죽었을 때 후임을 지명하는 시장 승계
- **사망 정보**: 죽은 플레이어의 진영만 공개하고 직업은 숨깁니다. 게임이 끝나면 모든 플레이어의 직업을 공개합니다.

### 직업 시스템

| 구분                 | 직업                                               |
| -------------------- | -------------------------------------------------- |
| 시민 전용            | 의사, 경비병, 사냥꾼, 독재자, 마녀, 탐정           |
| 늑대인간 전용        | 검은 늑대, 회색 늑대                               |
| 공용 (시민·늑대인간) | 마취사, 묘지기, 선동가, 밀고자, 엔지니어, 카우보이 |
| 독립 진영            | 하얀 늑대, 마법사, 암살자                          |

<details>
<summary>직업별 능력 요약</summary>

| 직업      | 능력                                                             |
| --------- | ---------------------------------------------------------------- |
| 의사      | 밤마다 1명을 치료해 공격으로부터 보호 (같은 대상 연속 불가)      |
| 경비병    | 밤마다 1명의 진영과 직업을 조사                                  |
| 사냥꾼    | 사망 시 1명을 사격                                               |
| 독재자    | 1회, 낮 직전에 1명을 사격하고 성공하면 시장에 취임               |
| 마녀      | 회복의 물약과 죽음의 물약을 각 1회 사용                          |
| 탐정      | 조사 대상이 그 밤 사망하면 다음 낮에 용의자 2명을 공개           |
| 검은 늑대 | 1회, 늑대 투표 대상을 죽이는 대신 늑대인간으로 감염              |
| 회색 늑대 | 이틀에 한 번, 다음 낮 투표 사망자의 진영을 "알 수 없음"으로 숨김 |
| 마취사    | 대상의 다음 날 밤 투표와 능력 사용을 차단                        |
| 묘지기    | 사망자 1명의 진영과 직업을 조사                                  |
| 선동가    | 다음 낮 투표에서 대상에게 1표를 미리 쌓아 둠                     |
| 밀고자    | 1회, 대상의 진영과 직업을 전체에 공개                            |
| 엔지니어  | 대상의 능력 사용 여부를 다음 낮에 전체에 공개                    |
| 카우보이  | 이틀에 한 번, 대상의 다음 낮 투표를 막음                         |
| 하얀 늑대 | 늑대 편으로 위장하며 이틀에 한 번 1명을 제거                     |
| 마법사    | 밤마다 자기 보호, 또는 대상의 진영이나 직업을 추측해 맞히면 처치 |
| 암살자    | 밤마다 1명을 암살                                                |

</details>

> 상세 규칙은 [기능 명세서](./reference/feature.md)를 참고하세요.

<br>

## 기술 스택

| 영역          | 기술                       |
| ------------- | -------------------------- |
| Runtime       | Node.js, TypeScript        |
| HTTP          | Hono, `@hono/node-server`  |
| 실시간 통신   | Socket.io                  |
| 검증          | Zod, `@hono/zod-validator` |
| 빌드          | tsdown, tsx                |
| 테스트        | Vitest                     |
| Lint / Format | Biome                      |
| 패키지 매니저 | pnpm                       |
|               |

<br>

## 아키텍처

### 전체 구조

```mermaid
flowchart LR
    Client["Client<br/>(React + Phaser)"]

    subgraph Server["Game Server"]
        direction LR
        REST["Hono REST<br/>/rooms, /admin"]
        WS["Socket.io<br/>Handlers"]
        App["Application<br/>RoomManager / RoomService<br/>SessionService"]
        GW["SocketGateway"]
        Engine["GameEngine<br/>(PhaseMachine + Scheduler)"]
        Core["Game Core<br/>페이즈별 규칙"]
    end

    Client -- "HTTP (방 목록/생성/입장)" --> REST
    Client -- "Command (ack)" --> WS
    REST --> App
    WS --> App
    App --> Engine
    Engine --> Core
    Engine -- "phase:changed<br/>phase:deadlineChanged" --> GW
    GW -- "game:state (공개)<br/>game:private (개인)" --> Client
```

- **Handlers**는 소켓 이벤트를 받아 검증한 뒤 Application 계층과 `GameEngine`에 명령을 전달합니다.
- **GameEngine**은 방마다 하나씩 생성됩니다. `PhaseMachine`이 페이즈 전환과 타이머를 관리합니다.
- **SocketGateway**는 엔진 이벤트를 구독합니다. 타이머로 일어난 전환까지 포함해 공개 상태와 플레이어별 개인 상태를 나눠 전송합니다.

### 디렉터리 구조

```
src
├── index.ts               # 서버 진입점 (Hono + Socket.io 초기화)
├── http/                  # REST API (방 목록/생성/입장, 관리자)
├── middleware/            # Socket.io 인증 미들웨어 (sessionToken 검증)
├── handlers/              # Socket.io 이벤트 핸들러
│   ├── connection/        #   연결 / 연결 해제
│   ├── room/              #   로비: 설정 변경, 강퇴, 나가기, 로비 복귀 ...
│   └── games/             #   게임: 시작, 투표, 능력 제출, 사격, 동기화 ...
├── application/           # 방·세션 관리, 상태 변환(공개/개인), SocketGateway
├── games/
│   ├── engine/            # GameEngine, PhaseMachine, Scheduler, 페이즈 정의
│   └── core/              # 페이즈별 게임 규칙 (순수 로직)
│       ├── role-reveal/
│       ├── mayor/         #   시장 선거, 시장 승계
│       ├── night/         #   wolf-vote, night-ability (밤 결과 판정)
│       ├── hunter/
│       ├── dictator/
│       ├── day/           #   낮 투표, 탐정 공개
│       └── game-over/
└── types/                 # 게임 상태, 엔진, 소켓 이벤트 타입
```

### 페이즈 상태 머신

각 페이즈는 아래 형태의 선언적 정의(`PhaseDef`)로 구성됩니다. 새 페이즈를 추가할 때는 정의 하나만 등록하면 됩니다.

```ts
interface PhaseDef {
  name: PhaseName;
  duration?: PhaseTiming; // 제한 시간 (고정값 또는 상태 기반 계산)
  completionDelay?: PhaseTiming; // 모든 입력이 끝난 뒤 다음 페이즈까지의 지연
  onEnter?: (state) => void;
  onExit?: (state) => void;
  handlers?: Record<string, (state, cmd) => HandlerResult>; // 페이즈에서 허용하는 명령
  checkComplete?: (state) => boolean; // 조기 종료 조건
  next: (state, reason) => PhaseName; // 다음 페이즈 결정
}
```

### 통신 인터페이스

**REST API (Hono)**

| Method   | Path           | 설명                      |
| -------- | -------------- | ------------------------- |
| `GET`    | `/rooms`       | 방 목록 조회              |
| `POST`   | `/rooms`       | 방 생성 및 세션 토큰 발급 |
| `POST`   | `/rooms/join`  | 방 입장 및 세션 토큰 발급 |
| `DELETE` | `/admin/rooms` | (관리자) 방 정리          |

**주요 Socket.io 이벤트**

| 방향  | 이벤트                                                            | 설명                                          |
| ----- | ----------------------------------------------------------------- | --------------------------------------------- |
| C → S | `room:setReady`, `room:updateSettings`, `room:kick`, `room:leave` | 로비 조작                                     |
| C → S | `game:start`, `game:sync`                                         | 게임 시작, 재접속 시 전체 상태 동기화         |
| C → S | `mayor:vote`, `mayor:nominate`                                    | 시장 선거, 시장 승계 지명                     |
| C → S | `night:wolfVote`, `night:submitAction`                            | 늑대 투표, 밤 능력 사용                       |
| C → S | `day:vote`                                                        | 낮 투표                                       |
| C → S | `hunter:shoot`, `dictator:shoot`                                  | 사격                                          |
| S → C | `room:state`                                                      | 로비 상태 브로드캐스트                        |
| S → C | `game:state`                                                      | **공개** 게임 상태 (방 전체)                  |
| S → C | `game:private`                                                    | **개인** 상태 (직업, 조사 결과 등 본인에게만) |
| S → C | `game:timerShortened`                                             | 투표가 거의 끝나 제한 시간 단축               |

모든 Client → Server 이벤트는 `{ ok: true } | { ok: false, error }` 형태의 ack로 응답합니다.

<br>

## 기술적 도전과 해결

### 게임 로직을 통신·시간에서 분리하는 아키텍처 설계

**문제**

늑대인간 게임은 페이즈가 많습니다(15개). 직업 능력끼리도 서로 영향을 줍니다. 치료가 공격을 막고, 마취가 능력을 사용못하게 하고, 감염이 사망을 대신하는 식입니다. 그래서 규칙을 바꿀 때마다 빠르게 검증할 수 있어야 했습니다.

처음 떠올린 구조는 Socket.io 이벤트 핸들러가 직접 상태를 바꾸고 `setTimeout`으로 다음 페이즈로 넘기는 방식이었습니다. 이렇게 하면 게임 로직이 두 가지에 묶입니다.

- **통신 계층**: 규칙 하나를 확인하려 해도 서버를 띄우고 소켓 클라이언트 여러 개를 연결해야 합니다.
- **실제 시간**: 페이즈 제한 시간(최대 수십 초)이 지나야 다음 단계를 확인할 수 있습니다.

**해결**

책임을 세 계층으로 나눴습니다.

| 계층              | 책임                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **PhaseMachine**  | 페이즈 진입과 종료, 제한 시간, 조기 종료, 다음 페이즈 결정을 관리합니다. 시간은 `GameScheduler` 인터페이스로만 다룹니다. |
| **GameEngine**    | 방마다 하나씩 있습니다. 들어온 명령을 현재 페이즈가 허용하는 핸들러로 보내고, 페이즈 변경을 이벤트로 알립니다.           |
| **SocketGateway** | 엔진 이벤트를 구독해 공개 상태(`game:state`)와 플레이어별 개인 상태(`game:private`)를 나눠 보냅니다.                     |

- 각 페이즈는 `PhaseDef`(제한 시간, `onEnter`/`onExit`, `handlers`, `checkComplete`, `next`)로 선언하고, 실제 규칙은 `games/core`에 `GameState`만 다루는 순수 함수로 작성했습니다.
- 소켓 핸들러는 입력을 검증하고 `engine.handleCommand()`에 명령을 넘기는 일만 합니다.
- 시간은 `GameScheduler` 인터페이스로 추상화했습니다. 운영에서는 `RealScheduler`를, 테스트에서는 시간을 직접 앞당길 수 있는 `FakeScheduler`를 끼울 수 있습니다.
- 사용자 입력이 아니라 타이머 때문에 페이즈가 바뀌는 경우도 있습니다. 이때도 엔진이 이벤트를 발행하고 `SocketGateway`가 전송을 맡기 때문에, 전송 시점이 한 곳에 모입니다.

**결과**

- 밤 결과 판정(`resolveNight`), 시장 승계 같은 핵심 규칙을 서버나 소켓 없이 `GameState`만 만들어 단위 테스트할 수 있게 되었습니다.
- 새 직업을 추가할 때 소켓 핸들러와 `SocketGateway`는 수정할 필요 없이 페이즈 규칙(`games/core`), 타입, 상태 변환 코드만 수정하면 됩니다.

<br>

## 시작하기

### 요구 사항

- Node.js 24+
- pnpm

### 환경 변수

프로젝트 루트에 `.env` 파일을 만듭니다.

```env
# 허용할 클라이언트 Origin (쉼표로 구분)
CORS_ORIGIN=http://localhost:5173
# 관리자 API 인증 키
ADMIN_KEY=your-admin-key
```

### 실행

```bash
# 의존성 설치
pnpm install

# 개발 서버 (watch 모드)
pnpm dev

# 프로덕션 빌드 및 실행
pnpm build
pnpm start
```

서버는 `http://localhost:3000`에서 실행됩니다.

### 검사 및 테스트

```bash
pnpm type   # 타입 검사
pnpm lint   # 린트
pnpm test   # 테스트 (Vitest)
```

<br>
