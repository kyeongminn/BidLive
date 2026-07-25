# BidLive Frontend — 작업 규칙

라이브 비크리 경매 + 낙찰가 예측 베팅 플랫폼의 프론트엔드 (Vue 3 + TS + Tailwind v4 + Pinia).
사람과 AI 에이전트 공통 규칙. 배경 설명은 `docs/01-스택-결정-기록.md`, `docs/02-협업-가이드.md` 참조.

## 절대 규칙 (위반 금지)

1. **색·폰트 하드코딩 금지.** 반드시 토큰 클래스만 사용 (`bg-cream`, `bg-surface`, `text-terra`, `text-on-dark-dim` 등).
   토큰 정의는 `src/app/styles/main.css`의 `@theme` 블록이 유일한 위치다.
   **디자인 단일 소스는 기획 레포의 `비드라이브 인터랙티브.html` `:root` 블록이고,
   같은 팔레트가 `DESIGN.md`(v0.5) 머리말에 표로도 정리되어 있다.** 새 색이 필요하면 임의로 추가하지 말고
   먼저 그 표에 있는지 확인한다 — 없는 색만 합의 대상이다.
   컨셉은 "밝은 장터(중성 `#FAFAFA` 위 흰 카드), 어두운 무대(스테이지만 다크)"이며 따뜻한 색조를 섞지 않는다.
   기능색은 둘뿐이다: **레드**(지금 벌어지는 일 — 라이브·입찰·마감 임박), **슬레이트**(예정된 일과 베팅).
2. **`tailwind.config.js`를 만들지 말 것.** Tailwind v4는 CSS-first(`@theme`) 방식이다. v3 문서 기준으로 작업하지 않는다.
3. **`package-lock.json` 삭제·재생성 금지. TypeScript 버전(`~6.0.x`) 업그레이드 금지** (vue-tsc 호환 제약).
4. **FE2 소유 영역을 합의 없이 수정하지 말 것**: `features/live/media/`·`features/live/socket/`, `features/chat/`, `stores/live.ts`.
   단 `features/live/LiveView.vue`·`LiveLayout.vue`는 FE1 소유(프레임)다. 입찰·예측 패널은 `features/bid/`·`features/prediction/`(FE1).
   상대 소유 컴포넌트는 import는 자유, 내부 수정만 사전 합의 대상.
   `stores/live.ts`의 state·action 시그니처는 FE1·FE2 합의 사항(`docs/03-역할-경계-합의.md` §3)이다 — 변경은 제안만 하고 임의 커밋하지 않는다.
5. **타이머를 클라이언트에서 자체 계산하지 말 것.** 남은 시간은 항상 `live` 스토어의 `endsAt` + `serverOffset`(서버 권위, BID-05) 기준으로 표시만 한다. `Date.now()` 단독 계산 금지.
6. **비크리 비공개 원칙**: 진행 중 화면에 타인의 입찰 금액·순위·최고가를 표시하는 UI를 만들지 않는다.
   공개 가능한 것은 입찰 건수·참여자 수·**본인** 입찰가뿐. 전체 입찰 내역은 종료 후 결과 화면에서만(마스킹).
7. **예측 베팅은 신 설계 기준**: 금액 직접 입력 + 스테이크, 오차율 고정 배당(×5/×3/×1, 미적중 ×0).
   "구간(bucket) 선택"·"실시간 분포 그래프"가 나오는 문서·명세는 폐기된 구 설계다 — 따라 만들지 않는다.
   베팅 분포는 라이브 중 노출 금지, 종료 후 오차 밴드별 결과로만 공개.
   **입찰과 예측은 배타적이다** — 한 방에서 한 사람은 둘 중 하나로만 참여한다(`auction_participant` UNIQUE 제약).
   입장 시 강제 선택은 없고(구경만 해도 된다), **첫 액션 시점에 역할이 확정**되며 이후 다른 쪽은 잠긴다.
   `#action`의 모드 전환 버튼 자체는 있다(보는 건 자유) — 잠기는 것은 **참여(제출)뿐**이고,
   잠긴 쪽은 숨기지 말고 안내 문구로 덮는다. 상세는 `docs/03-역할-경계-합의.md` §4-1.
8. **HTTP 호출은 `shared/api/http.ts`의 axios 인스턴스만 사용.** 컴포넌트에서 `fetch`·개별 `axios` 직접 호출 금지.
9. **WebSocket 이벤트는 `{ type: string, data: object }` 래핑 포맷** (백엔드 공통 규격). 목 소켓 이벤트도 같은 모양으로 만든다.

## 컨벤션

- **화면을 만들기 전에 `docs/02-협업-가이드.md`의 라우트 표와 와이어프레임(`비드라이브 인터랙티브.html`)을 대조한다.**
  둘이 다르면 **와이어프레임이 기준이고 표가 틀린 것**이다 — 표를 먼저 고치고 나서 화면을 만든다.
- 컴포넌트: PascalCase `.vue`, 라우트 화면은 `*View.vue`로 끝나며 `features/<도메인>/`에 둔다.
- `<script setup lang="ts">` 사용. props/emits는 타입 기반 선언.
- composable은 `use*` 접두사, 공용 유틸은 `shared/lib/`.
- 공통 컴포넌트는 미리 만들지 않는다 — 같은 UI가 **두 번째로 등장할 때** `shared/ui/`로 추출.
- 금액·타이머 등 숫자는 tabular numbers 유틸로 자릿수 흔들림을 방지.
- 환경변수는 `VITE_` 접두사, API 베이스는 `VITE_API_BASE_URL`.

## 커밋

- Conventional Commits 한국어: `feat:` `fix:` `chore:` `docs:` `refactor:` `style:` + 명사형 요약 한 줄.
  - **브랜치·커밋에 Jira 이슈 키(`S15P11A704-<번호>`)를 넣는다.** GitLab에 "GitLab for Jira Cloud app" 연동이
    켜져 있어서, 키가 있는 브랜치·커밋·MR만 해당 이슈의 Development 패널에 붙는다. 키가 없으면 연동이 무의미해진다.
    - 브랜치: `<타입>/S15P11A704-<번호>` — 예 `feat/S15P11A704-152`. 뒤에 영문 요약을 덧붙여도 된다.
    - 커밋: 제목 **끝**에 괄호로 — 예 `feat: 입찰 패널 구현 (S15P11A704-152)`.
      앞에 붙이면 `feat:` 프리픽스가 깨지므로 끝에 둔다 (Jira는 메시지 어디에 있든 인식한다).
    - 이슈가 없는 잡일(오타 수정, 설정 정리)은 키 없이 커밋한다.
- 커밋 전 `npm run format:check`·`npm run lint`·`npm run build`(vue-tsc 타입체크 포함)를
  **직접 돌려서** 통과시킨다. 서식이 틀어졌으면 `npm run format`으로 맞춘다.
  **이걸 검사하는 CI는 없다** — 레포에 `.gitlab-ci.yml`이 없어서 안 돌리고 올리면 아무도 안 잡아준다.
- 커밋 메시지에 AI co-author 트레일러를 넣지 않는다. **PR 본문에도 AI 생성 표기를 넣지 않는다.**
- 기능 브랜치는 `dev`를 base로 MR을 만든다. `master`는 데모 가능한 안정 상태로 두고 `dev`에서 주기적으로 머지한다.
  모노레포지만 통합 브랜치는 **`dev` 하나뿐이다** — 영역별(`dev/frontend` 등)로 쪼개지 않는다.
  git 브랜치는 레포 전체 단위라 쪼개면 각 브랜치가 상대 영역의 낡은 사본을 안고 가게 된다.

## 도메인 용어 (기능 ID)

기획서 기능 ID를 주석·커밋에 그대로 쓴다: MEM(회원) · PNT(포인트/지갑) · ROOM(방) · LIVE(방송) ·
BID(입찰/경매) · CHAT(채팅) · PRED(예측 베팅) · DEAL(거래/결과). 예: `// BID-05 서버 권위 타이머`.
