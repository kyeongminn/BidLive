<script setup lang="ts">
// ROOM-08 "지금 열려 있는 라이브" 히어로 캐러셀 (S15P11A704-309). 디자인 원본 `main`의 `.heroCar`.
//
// 원본과 다른 점 둘 (설계 문서 §정본 위에 얹는 마감):
//  ① 슬라이드 남은 시간을 `data-left` 초 감소가 아니라 `endsAt` 절대 시각 기준으로 표시한다 (규칙 5)
//  ② 자동 전환이 hover·포커스에서 멈춘다 — 슬라이드 안에 "지금 입장" 버튼이 있어서
//     자동으로 넘어가면 클릭 목표가 도망간다. 원본도 티커에는 같은 이유로 hover 정지를 걸어 뒀다.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { HeroSlide } from './homeFeed'
import { endAtMs } from '@/stores/room'
import { formatPoint } from '@/shared/lib/point'
import HeroTimerChip from './HeroTimerChip.vue'

const props = defineProps<{ slides: HeroSlide[] }>()

const router = useRouter()

const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const index = ref(0)
const trackStyle = computed(() => ({ transform: `translateX(-${index.value * 100}%)` }))

function goTo(next: number) {
  const count = props.slides.length
  if (count === 0) return
  index.value = (next + count) % count
}

// ── 자동 전환 (3초) ──
// hover·포커스 중에는 멈춘다. reduced-motion이면 아예 시작하지 않는다 — 수동 조작은 그대로 산다.
let autoId: number | undefined

function startAuto() {
  if (reducedMotion || autoId !== undefined || props.slides.length < 2) return
  autoId = window.setInterval(() => goTo(index.value + 1), 3000)
}
function stopAuto() {
  if (autoId === undefined) return
  clearInterval(autoId)
  autoId = undefined
}

// 슬라이드는 부모가 스토어에서 파생하므로 **setup 시점에는 비어 있을 수 있다**
// (첫 방문: `room.rooms`가 `[]`이고 `loadRooms()`는 부모 onMounted에서 돈다).
// 그때 `startAuto()`는 `length < 2`로 그냥 빠져나가므로, 슬라이드가 채워지는 시점을 잡아 다시 건다.
// `immediate`로 최초 1회도 겸한다 — 이미 차 있으면 그 자리에서 시작한다.
watch(() => props.slides.length, startAuto, { immediate: true })

// ── 입찰 틱 (3.2초) ──
// 현재 슬라이드의 입찰 건수만 올린다. 목 연출이고, 공개하는 값은 **건수뿐**이라
// 비크리 비공개(규칙 6)에 걸리지 않는다 — 금액·순위는 다루지 않는다.
const bidBump = ref<Record<number, number>>({})
const flashing = ref(false)

/** 플래시 해제 타이머 — 인터벌과 함께 회수해야 언마운트 뒤에 남지 않는다 */
let flashId: number | undefined

const tickId = window.setInterval(() => {
  const current = props.slides[index.value]
  if (current === undefined) return
  bidBump.value = {
    ...bidBump.value,
    [current.room.auctionId]: (bidBump.value[current.room.auctionId] ?? 0) + 1,
  }
  if (reducedMotion) return
  flashing.value = true
  // 틱 간격(3.2s)이 플래시(0.6s)보다 길어 겹칠 일은 없지만, 겹쳐도 앞 타이머가 살아남지 않게 지운다
  clearTimeout(flashId)
  flashId = window.setTimeout(() => (flashing.value = false), 600)
}, 3200)

onBeforeUnmount(() => {
  stopAuto()
  clearInterval(tickId)
  clearTimeout(flashId)
})

function bidCountOf(slide: HeroSlide): number {
  return slide.room.bidCount + (bidBump.value[slide.room.auctionId] ?? 0)
}

function enter(slide: HeroSlide) {
  void router.push({ name: 'live', params: { id: String(slide.room.auctionId) } })
}
</script>

<template>
  <div
    class="heroCar bg-stage relative overflow-hidden rounded-[20px] shadow-[0_24px_54px_-20px_rgb(30_30_30/0.45)]"
    @mouseenter="stopAuto"
    @mouseleave="startAuto"
    @focusin="stopAuto"
    @focusout="startAuto"
  >
    <div class="heroTrack flex h-full" :style="trackStyle">
      <article
        v-for="slide in slides"
        :key="slide.room.auctionId"
        class="relative flex h-full w-full flex-none cursor-pointer flex-col justify-end overflow-hidden"
        :style="{
          backgroundImage: `linear-gradient(180deg, rgb(14 14 14 / 0.08) 34%, rgb(14 14 14 / 0.82)), url('https://picsum.photos/seed/bidlive${slide.room.auctionId}/1280/700'), linear-gradient(var(--color-stage), var(--color-stage))`,
        }"
        @click="enter(slide)"
      >
        <div class="absolute top-4 left-4 z-[3] flex gap-2">
          <span
            class="bg-red inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-white"
          >
            <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden="true" />
            LIVE
          </span>
          <span
            class="bg-ink/70 text-on-dark rounded-full px-2.5 py-1 text-[11px] tabular-nums backdrop-blur-md"
          >
            시청 {{ slide.room.viewerCount }}
          </span>
        </div>

        <HeroTimerChip :ends-at="endAtMs(slide.room)" />

        <div class="relative z-[2] max-w-[74%] px-6 pb-10 text-white">
          <span
            class="bg-red/95 inline-flex items-center gap-1.5 rounded-full px-3 py-[5px] text-[11.5px] font-semibold"
          >
            {{ slide.tag }}
          </span>
          <h3
            class="mt-3 text-[30px] leading-[1.25] font-bold tracking-[-0.02em] [text-wrap:balance]"
          >
            {{ slide.room.title }}
          </h3>
          <p class="mt-2 text-[13px] text-white/80 tabular-nums">
            입찰
            <b class="font-bold text-white" :class="flashing && 'bid-flash'">
              {{ bidCountOf(slide) }}건 </b
            >&nbsp;· 예측 {{ slide.room.predictionParticipantCount }}명 · 하한가
            {{ formatPoint(slide.room.reservePrice) }} · 판매자 {{ slide.room.sellerNickname }}
          </p>
        </div>

        <!--
          주 CTA는 실제 링크여야 한다 — `<span>`이면 마우스로만 입장할 수 있다.
          바깥 `<article>`도 클릭을 받으므로 `.stop`으로 중복 내비게이션을 막는다.
        -->
        <RouterLink
          :to="{ name: 'live', params: { id: String(slide.room.auctionId) } }"
          class="bg-terra hover:bg-terra-d absolute right-5 bottom-5 z-[3] rounded-[12px] px-5 py-3 text-[14px] font-semibold text-white transition"
          @click.stop
        >
          지금 입장 →
        </RouterLink>
      </article>
    </div>

    <button
      v-if="slides.length > 1"
      type="button"
      class="carbtn left-2.5 text-white"
      aria-label="이전 라이브"
      @click="goTo(index - 1)"
    >
      ‹
    </button>
    <button
      v-if="slides.length > 1"
      type="button"
      class="carbtn right-2.5 text-white"
      aria-label="다음 라이브"
      @click="goTo(index + 1)"
    >
      ›
    </button>

    <div class="absolute bottom-[18px] left-6 z-[5] flex gap-1.5">
      <button
        v-for="(slide, i) in slides"
        :key="slide.room.auctionId"
        type="button"
        class="h-[3px] rounded-sm transition-all duration-200"
        :class="i === index ? 'w-[34px] bg-white' : 'w-[22px] bg-white/35'"
        :aria-label="`${i + 1}번째 라이브 보기`"
        :aria-current="i === index || undefined"
        @click="goTo(i)"
      />
    </div>
  </div>
</template>

<style scoped>
.heroCar {
  height: 470px;
}
.heroTrack {
  transition: transform 0.52s var(--ease-out-quint);
}

/* 화살표 — 원본은 hover 시에만 노출. 키보드 포커스로도 나와야 도달 가능하다 */
.carbtn {
  position: absolute;
  top: 50%;
  z-index: 5;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: none;
  font-size: 40px;
  line-height: 1;
  cursor: pointer;
  filter: drop-shadow(0 2px 8px rgb(0 0 0 / 0.55));
  opacity: 0;
  pointer-events: none;
  transform: translateY(-50%) scale(0.86);
  transition:
    opacity 0.2s,
    transform 0.22s var(--ease-out-quint);
}
.heroCar:hover .carbtn,
.carbtn:focus-visible {
  opacity: 0.85;
  pointer-events: auto;
  transform: translateY(-50%) scale(1);
}
.heroCar:hover .carbtn:hover {
  opacity: 1;
}
.carbtn:active {
  transform: translateY(-50%) scale(0.9);
}

/*
  입찰 틱 강조. 원본은 흰 글자를 `#FF9B9B`로 잠깐 물들이는데 그 색은 `@theme`에 없다.
  가장 가까운 `--color-terra-tint`(#fdecec)는 흰 글자 위에서 사실상 안 보여서,
  **색 대신 크기로** 강조한다 — 새 색을 만들지 않으면서(규칙 1) 틱은 오히려 더 잘 읽힌다.
*/
.bid-flash {
  display: inline-block;
  animation: bidflash 0.6s ease-out;
}
@keyframes bidflash {
  40% {
    transform: scale(1.18);
  }
}

@media (prefers-reduced-motion: reduce) {
  .heroTrack {
    transition: none;
  }
  .bid-flash {
    animation: none;
  }
}
</style>
