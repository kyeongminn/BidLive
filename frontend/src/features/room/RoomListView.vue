<script setup lang="ts">
// ROOM-02 홈 · 방 목록 (FE1) — 상태 탭·카테고리 필터·카드 그리드
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { endAtMs, roomStateOf, useRoomStore, type AuctionRoomSummary } from '@/stores/room'
import type { RoomState } from '@/mocks/rooms'
import { useCategoryStore } from '@/stores/category'
import RoomCard from './RoomCard.vue'

const route = useRoute()
const router = useRouter()
const roomStore = useRoomStore()

const categoryStore = useCategoryStore()

onMounted(() => {
  roomStore.loadRooms()
  // 칩과 카드 배지가 같은 목록을 쓴다. 겹쳐 불러도 스토어가 한 번만 조회한다
  void categoryStore.loadCategories()
})

// 상태 탭: 진행중 / 대기 / 종료 (디자인 livelist 화면 기준)
const STATE_TABS: { state: RoomState; label: string }[] = [
  { state: 'live', label: '진행중' },
  { state: 'waiting', label: '대기' },
  { state: 'ended', label: '종료' },
]
// 카테고리 칩은 서버 목록이다 ('' = 전체). 하드코딩 배열은 S15P11A704-397에서 걷어냈다

// ── `?state=`·`?cat=` 딥링크 (S15P11A704-361) ──
// 필터를 걸어둔 목록을 링크로 공유할 수 있어야 한다.
// (docs/02 「화면 내 상태」 표가 이 화면의 분기 소스를 `?state=`·`?cat=`으로 못 박고 있다 —
//  표에 없는 요구사항 문장을 인용하고 있어 출처를 바로잡았다.)
// **쿼리가 정본이고 화면 상태는 그 사본이다** — MyPageView의 `?tab=`과 같은 규약.
// 필터 조작은 `replace`다. 칩을 몇 번 누를 때마다 뒤로가기 이력이 쌓이면 화면을 벗어나기 어려워진다.
// (개설 화면의 `?step=`만 `push`인데, 거기선 이력 자체가 "← 이전" UI이기 때문이다.)
const STATE_KEYS = STATE_TABS.map((tab) => tab.state)

function isRoomState(value: unknown): value is RoomState {
  return typeof value === 'string' && (STATE_KEYS as string[]).includes(value)
}

function readStateFromQuery(): RoomState {
  return isRoomState(route.query.state) ? route.query.state : 'live'
}

/**
 * `?cat=`은 **카테고리 코드**를 담는다(`?cat=ELECTRONICS`).
 * 표시명을 담던 것을 397에서 코드로 바꿨다 — URL-safe하고, 표시명이 바뀌어도 링크가 산다.
 *
 * ⚠️ 카테고리 목록이 오기 전에는 **유효성을 판정하지 않는다.** 아직 못 받은 상태에서
 * "모르는 값"으로 처리하면 정상 링크(`?cat=ELECTRONICS`)를 열자마자 쿼리를 지워 버린다.
 *
 * 옛 표시명 링크(`?cat=취미·수집`)는 코드로 옮겨 준다. 안 그러면 **오류 없이 필터만 풀려서**
 * 사용자는 링크가 깨진 걸 모르고 전체 목록을 본다. `syncQuery`가 주소도 새 형식으로 고쳐 쓴다.
 */
function readCategoryFromQuery(): string {
  const raw = route.query.cat
  if (typeof raw !== 'string') return ''
  if (!categoryStore.loaded) return raw
  const matched = categoryStore.categories.find((c) => c.code === raw || c.name === raw)
  return matched?.code ?? ''
}

const activeState = ref<RoomState>(readStateFromQuery())
const activeCategory = ref(readCategoryFromQuery())

/**
 * 알아볼 수 없는 값은 URL에서도 정리한다. 화면만 기본값으로 떨어뜨리고 주소를 두면
 * 공유·새로고침 때마다 같은 어긋남이 반복된다.
 * 기본값(`state=live`·카테고리 전체)은 쿼리에서 아예 뺀다 — 주소가 짧을수록 공유하기 좋다.
 */
function syncQuery() {
  const next: Record<string, string> = { ...(route.query as Record<string, string>) }
  if (activeState.value === 'live') delete next.state
  else next.state = activeState.value
  if (activeCategory.value === '') delete next.cat
  else next.cat = activeCategory.value

  const same =
    next.state === (route.query.state as string | undefined) &&
    next.cat === (route.query.cat as string | undefined)
  if (same) return
  void router.replace({ query: next })
}

function selectState(state: RoomState) {
  activeState.value = state
  syncQuery()
}

function selectCategory(code: string) {
  activeCategory.value = code
  syncQuery()
}

// 쿼리 → 화면. 뒤로가기·직접 진입이 여기로 들어온다. 진입 시점의 정규화도 겸한다.
watch(
  () => [route.query.state, route.query.cat],
  () => {
    activeState.value = readStateFromQuery()
    activeCategory.value = readCategoryFromQuery()
    syncQuery()
  },
  { immediate: true },
)

// 목록이 늦게 도착하면 그때 `?cat=`을 다시 판정한다 (진입 시점에는 판정을 미뤄 뒀다)
watch(
  () => categoryStore.loaded,
  (loaded) => {
    if (!loaded) return
    activeCategory.value = readCategoryFromQuery()
    syncQuery()
  },
)

const countByState = (state: RoomState) =>
  roomStore.rooms.filter((r) => roomStateOf(r) === state).length

const filteredRooms = computed(() => {
  // 칩·응답 모두 표준 코드라 그대로 비교한다 (397 전까지는 표시명↔코드 표를 거쳤다)
  const activeCode = activeCategory.value
  const rooms = roomStore.rooms.filter(
    (r) =>
      roomStateOf(r) === activeState.value && (activeCode === '' || r.categoryCode === activeCode),
  )
  // 진행중 목록은 마감 시각 오름차순 — 마감 임박이 먼저 (디자인 정렬 기준)
  // endAt이 없는 방(마감 시각 미확정)은 뒤로 보낸다
  if (activeState.value === 'live') {
    return [...rooms].sort(
      (a, b) => (endAtMs(a) ?? Number.POSITIVE_INFINITY) - (endAtMs(b) ?? Number.POSITIVE_INFINITY),
    )
  }
  return rooms
})

// 카드 클릭 → 상태별 라우팅: live→라이브 뷰, waiting→대기방, ended→결과(관전자)
function openRoom(room: AuctionRoomSummary) {
  const id = room.auctionId
  const state = roomStateOf(room)
  if (state === 'live') router.push(`/rooms/${id}/live`)
  else if (state === 'waiting') router.push(`/rooms/${id}/waiting`)
  else router.push(`/rooms/${id}/result`)
}
</script>

<template>
  <!-- F2: 전역 헤더(--header-h)만큼 뷰포트 기준 높이를 보정한다 -->
  <main class="bg-cream min-h-[calc(100dvh-var(--header-h))]">
    <div class="mx-auto max-w-7xl px-6 py-10">
      <!-- 헤더 + 검색바 (검색은 UI만, 동작 미구현) -->
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div class="text-dim flex items-center gap-2 text-[13px]">
            <span class="bg-red h-1.5 w-1.5 animate-pulse rounded-full" aria-hidden="true" />
            지금 방송 중
          </div>
          <h1 class="text-ink mt-1.5 text-[34px] font-bold tracking-tight">전체 라이브 방송</h1>
        </div>
        <div
          class="border-line text-faint focus-within:border-terra bg-surface flex h-10.5 w-75 items-center gap-2 rounded-full border px-4 transition"
        >
          <svg
            class="h-4 w-4 flex-none"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.5-4.5" />
          </svg>
          <input
            class="text-ink placeholder:text-faint w-full min-w-0 bg-transparent text-[13.5px] outline-none"
            placeholder="상품·카테고리 검색"
            aria-label="방송 검색"
          />
        </div>
      </div>

      <!-- 상태 탭 -->
      <div class="bg-line mt-5 inline-flex gap-1 rounded-xl p-1">
        <button
          v-for="tab in STATE_TABS"
          :key="tab.state"
          type="button"
          class="rounded-lg px-4 py-2 text-[13px] transition"
          :class="
            activeState === tab.state
              ? 'text-ink bg-surface font-semibold shadow-sm'
              : 'text-dim hover:text-ink'
          "
          @click="selectState(tab.state)"
        >
          {{ tab.label }}
          <span class="tabular-nums">{{ countByState(tab.state) }}</span>
        </button>
      </div>

      <!-- 카테고리 칩 -->
      <div class="mt-3.5 mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          class="rounded-full px-4 py-2 text-[13px] font-medium transition"
          :class="
            activeCategory === ''
              ? 'bg-ink text-cream'
              : 'border-line text-dim hover:bg-cream bg-surface border'
          "
          @click="selectCategory('')"
        >
          전체
        </button>
        <button
          v-for="cat in categoryStore.categories"
          :key="cat.code"
          type="button"
          class="rounded-full px-4 py-2 text-[13px] font-medium transition"
          :class="
            activeCategory === cat.code
              ? 'bg-ink text-cream'
              : 'border-line text-dim hover:bg-cream bg-surface border'
          "
          @click="selectCategory(cat.code)"
        >
          {{ cat.name }}
        </button>
        <p v-if="categoryStore.loadError" class="text-red self-center text-[12px]" role="alert">
          {{ categoryStore.loadError }}
        </p>
      </div>

      <!-- 카드 그리드 -->
      <div
        v-if="filteredRooms.length > 0"
        class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        <RoomCard
          v-for="room in filteredRooms"
          :key="room.auctionId"
          :room="room"
          @select="openRoom"
        />
      </div>

      <!-- 빈 상태 + 방 만들기 CTA -->
      <div v-else class="py-18 text-center">
        <div class="text-dim text-[15px] font-semibold">조건에 맞는 방송이 없어요</div>
        <div class="text-faint mt-1.5 text-[12.5px]">검색어를 바꾸거나 카테고리를 넓혀 보세요</div>
        <RouterLink
          to="/rooms/new"
          class="bg-terra text-on-dark hover:bg-terra-d mt-6 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold transition"
        >
          + 방 만들기
        </RouterLink>
      </div>
    </div>
  </main>
</template>
