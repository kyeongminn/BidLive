<script setup lang="ts">
// ROOM-02·ROOM-08 홈(main) — 로그인 사용자의 `/`. 와이어프레임 `data-screen="main"` 1:1 구현
// (S15P11A704-309, 화면 틀 슬라이스 2).
//
// 3블록이다: 예측 수익률 티커 → "지금 열려 있는 라이브" 히어로 캐러셀 → 마감 임박 컬럼.
// 데이터는 전부 목이고 API 연동은 범위 밖이다 — `mocks/homeFeed.ts` 참조.
//
// 정본 대비 이탈은 `docs/superpowers/specs/2026-07-25-main-화면-design.md`에 근거를 남겼다.
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useRoomStore, type AuctionRoomSummary } from '@/stores/room'
import { mockEndingSoon, mockHeroSlides } from '@/mocks/homeFeed'
import HomeTicker from './HomeTicker.vue'
import LiveHeroCarousel from './LiveHeroCarousel.vue'
import EndingSoonCard from './EndingSoonCard.vue'

const router = useRouter()
const room = useRoomStore()

// 두 블록 모두 **`room` 스토어를 단일 소스로** 파생한다. 목을 직접 읽으면 화면이 스토어와
// 목 두 곳에서 데이터를 가져오게 되고, 실 API 전환 때 갈라진 경로를 둘 다 고쳐야 한다.
// 히어로의 태그·판매자명만 목의 편집 데이터다.
const heroSlides = computed(() => mockHeroSlides(room.rooms))
const endingSoon = computed(() => mockEndingSoon(room.rooms, 4))

/**
 * 아직 진행 중 방을 못 받은 상태. 목록 화면과 스토어를 공유하므로
 * `/rooms?state=ended`에서 넘어오면 **비어 있는 채로 잠깐 그려진다** — 그때 두 블록이
 * 통째로 사라져 레이아웃이 튄다. 빈 목록과 "아직 안 왔다"를 구분해서 안내한다.
 */
const pending = computed(() => room.loading && room.rooms.length === 0)

onMounted(() => {
  // 홈이 쓰는 건 **진행 중 방뿐**이다(히어로·마감 임박 둘 다). 서버에 그렇게 묻는다 —
  // 예전엔 전체를 받아 화면에서 걸렀는데, 목록이 커서 페이지가 되면서 그 방식이 깨졌다.
  // `/rooms`와 같은 스토어라 목록 화면을 다녀오면 조건이 바뀌어 있다 → 매번 다시 건다.
  void room.loadRooms({ status: 'LIVE' })
})

function openRoom(target: AuctionRoomSummary) {
  void router.push({ name: 'live', params: { id: String(target.auctionId) } })
}
</script>

<template>
  <main class="mx-auto w-full max-w-[1180px] px-6 pt-6 pb-14">
    <HomeTicker />

    <div class="mt-6 mb-4 flex items-end justify-between gap-4">
      <div>
        <p class="text-dim text-[13px]">합리적 가치 탐색을 위한 실시간 비공개 경매</p>
        <!-- 원본 `.serif`는 서체가 아니라 굵기 700 + 자간 -.028em이다 (S15P11A704-305에서 확인) -->
        <h1 class="text-ink mt-1.5 text-[34px] leading-tight font-bold tracking-[-0.028em]">
          지금 열려 있는 라이브
        </h1>
      </div>
      <RouterLink
        :to="{ name: 'room-create' }"
        class="bg-terra hover:bg-terra-d shrink-0 rounded-xl px-[22px] py-3 text-[14px] font-semibold text-white transition"
      >
        ＋ 경매 방 개설
      </RouterLink>
    </div>

    <!--
      heroRow — 원본은 `1fr 332px` 2열. `lg` 미만에서는 1열로 쌓는다.
      "전체 보기"는 원본이 배너 우상단 바깥에 absolute로 두는데 그 좌표(`right:362px`)가
      332px 컬럼을 전제하므로, 1열에서는 흐름 배치로 되돌린다.
    -->
    <div class="relative lg:grid lg:grid-cols-[1fr_332px] lg:gap-4">
      <div
        class="mb-2 flex justify-end lg:absolute lg:-top-[21px] lg:right-[362px] lg:z-[2] lg:mb-0"
      >
        <RouterLink
          :to="{ name: 'room-list' }"
          class="text-dim hover:text-ink text-[12px] transition"
        >
          전체 보기 →
        </RouterLink>
      </div>

      <div
        v-if="pending"
        class="border-line bg-surface text-faint flex min-h-75 items-center justify-center rounded-2xl border text-[13px]"
      >
        라이브를 불러오는 중이에요
      </div>
      <LiveHeroCarousel v-else :slides="heroSlides" />

      <section class="mt-4 flex min-h-0 flex-col gap-2.5 lg:mt-0" aria-label="마감 임박">
        <h2 class="text-ink flex items-center gap-2 text-[14px] font-bold tracking-[-0.01em]">
          <span class="bg-red h-1.5 w-1.5 rounded-full" aria-hidden="true" />
          마감 임박
        </h2>
        <p v-if="pending" class="text-faint text-[12.5px]">불러오는 중이에요</p>
        <template v-else>
          <EndingSoonCard
            v-for="target in endingSoon"
            :key="target.auctionId"
            :room="target"
            @select="openRoom"
          />
        </template>
      </section>
    </div>
  </main>
</template>
