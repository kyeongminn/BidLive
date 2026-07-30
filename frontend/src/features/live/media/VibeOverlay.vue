<script setup lang="ts">
// BID-04 Vibe 오버레이 (S15P11A704-357) — 라이브 스테이지 위로 "지금 벌어지는 일"(누군가 베팅 중 등) 칩이
// 떠올랐다 사라진다. 랜딩이 예고한 연출을 라이브에서 재현한다.
//
// 데이터는 live 스토어의 vibeFeed(핸들러가 BID_ACCEPTED로 갱신, BID-04). 이 컴포넌트는 #video 슬롯에서
// LiveStage와 형제로 얹혀 스테이지 컨테이너(LiveLayout, relative·overflow-hidden)에 클리핑된다.
//
// 레드는 규칙 1의 "지금 벌어지는 일 — 라이브·입찰" 기능색이라 Vibe에 맞다(랜딩도 빨강 칩). 색·폰트는 토큰만.
// 클릭을 막지 않도록 pointer-events-none, 스크린리더 스팸 방지로 aria-hidden(집계·상태는 #action이 announce).
import { onUnmounted, ref, watch } from 'vue'
import { useLiveStore } from '@/stores/live'

const live = useLiveStore()

// 화면엔 최근 몇 개만 겹쳐 띄운다. 각 칩은 애니메이션이 끝나면 스스로 사라진다.
const MAX_CHIPS = 4
const CHIP_LIFE_MS = 4200 // .vibe-chip 애니메이션 길이와 맞춘다
const chips = ref<{ id: number; text: string }[]>([])
let seq = 0
const timers = new Set<ReturnType<typeof setTimeout>>()

// vibeFeed는 새 Vibe마다 **새 배열로 교체**된다(handlers.handleBidAccepted). 길이는 상한(VIBE_KEEP=8)에서 고정되므로
// 길이 증가만 보면 9번째부터 칩이 안 뜬다 — **참조 변화**를 봐야 한다(리뷰 1). 같은 문구 연속도 참조가 바뀌어 정상 동작.
watch(
  () => live.vibeFeed,
  (next, prev) => {
    if (next === prev || next.length === 0) return // $reset의 빈 배열도 여기서 걸린다
    const text = next[next.length - 1]
    if (!text) return
    const id = ++seq
    chips.value = [...chips.value, { id, text }].slice(-MAX_CHIPS)
    const timer = setTimeout(() => {
      chips.value = chips.value.filter((c) => c.id !== id)
      timers.delete(timer)
    }, CHIP_LIFE_MS)
    timers.add(timer)
  },
)

onUnmounted(() => {
  // 예약된 제거 타이머까지 정리한다(리뷰 3) — 언마운트 뒤 fire되어도 무해하지만 누수 없이 깔끔하게.
  timers.forEach(clearTimeout)
  timers.clear()
  chips.value = []
})
</script>

<template>
  <div class="pointer-events-none absolute inset-0 z-[5] overflow-hidden" aria-hidden="true">
    <!-- LiveLayout 하단 타이틀 바(bottom-0, z-[6], 약 90px·모바일 상시 노출)에 가리지 않게 그 위로 올린다(리뷰 2).
         슬롯 래퍼가 z-auto라 z로는 z-[6]을 못 이겨 위치로 피한다(!46 배지와 같은 처리).

         **좁은 화면에서는 최근 2개만 보인다**(S15P11A704-478). 스테이지가 `aspect-video`라 세로가 폭에
         묶여 있어서, 칩 앵커(bottom-24 = 96px) 위로 남는 높이가 모바일에서 100px 정도뿐이다.
         칩 하나가 30px + gap 6px이고, **거기에 vibe-rise의 -26px을 더해야 한다** — 칩은 수명 끝에 26px
         위로 올라가므로 시각적 최상단이 layout보다 그만큼 높다(!228 리뷰 1이 잡았다. 처음 표는 이걸
         빼먹어서 여유를 과대평가했다). 실측 기준(481) + rise 포함 계산:

           칩 수   layout   +rise    360px(93)   375px(101)   390px(110)
           2개     66px     92px     여유 1px     여유 9px      여유 18px
           3개     102px    128px    35px 초과    27px 초과     18px 초과
           4개     138px    164px    71px 초과    63px 초과     54px 초과

         *3개를 골랐다면 390px에서 뒤집혔다* — rise를 빼면 「여유 8px」로 보이지만 실제로는 18px 초과다.

         *2개는 360px에서 여유가 1px뿐이고, 그게 유예 없는 1px이다*(S15P11A704-510). 「그 순간 칩은
         사라지는 중이라 안 보인다」고 적었던 것은 틀렸다 — easing이 front-loaded
         (cubic-bezier(0.23,1,0.32,1))라 이동이 앞쪽에 몰리는데 opacity는 72%까지 1로 유지된다:

           수명 40% → -22.8px (opacity 1)
           수명 72% → -25.9px (opacity 1)   ← 보이는 최악은 사실상 전체 26px이다
           수명 100% → -26.0px (opacity 0)

         즉 위 표의 「+rise 26px」이 곧 *보이는* 크기이고, 360px에서 시각 최상단 188px vs 스테이지 189px다.
         더 줄이면(1개) 연출이 사라지므로 2개에서 멈추지만, *칩 높이 30px은 실측 추정값이라 폰트·패딩이
         커지면 이 1px이 먼저 뒤집힌다.* 그때는 좁은 화면의 rise를 줄이는 쪽(-26px → -12px)이 개수를
         더 줄이는 것보다 싸다 — 연출은 남고 여유는 14px 늘어난다.

         그대로 두면 위쪽 칩이 통째로 잘려 「왜 두 개만 보이지」가 된다 — 잘림을 방치하는 대신
         **의도적으로 최근 2개만 남긴다.** 오래된 것이 위에 쌓이므로 감출 대상은 앞쪽 자식이고,
         그래서 `nth-child`가 아니라 `nth-last-child(n+3)`(마지막 2개를 뺀 전부)이다.
         JS 상한(MAX_CHIPS)을 건드리지 않는 이유: resize 리스너 없이 CSS로 끝나고, 데스크톱은 4개가
         그대로 보인다. -->
    <div
      class="absolute bottom-24 left-4 flex flex-col items-start gap-1.5 max-sm:[&>*:nth-last-child(n+3)]:hidden"
    >
      <span
        v-for="c in chips"
        :key="c.id"
        class="vibe-chip bg-red/90 text-on-dark max-w-[80%] truncate rounded-full px-3 py-1.5 text-[12px] font-semibold shadow-lg backdrop-blur-sm"
        >{{ c.text }}</span
      >
    </div>
  </div>
</template>

<style scoped>
.vibe-chip {
  animation: vibe-rise 4.2s cubic-bezier(0.23, 1, 0.32, 1) forwards;
}
@keyframes vibe-rise {
  0% {
    transform: translateY(10px);
    opacity: 0;
  }
  10% {
    transform: translateY(0);
    opacity: 1;
  }
  72% {
    opacity: 1;
  }
  100% {
    transform: translateY(-26px);
    opacity: 0;
  }
}
/* 모션 최소화 선호 시 이동 없이 페이드만 (규칙: reduced-motion 대안) */
@media (prefers-reduced-motion: reduce) {
  .vibe-chip {
    animation: vibe-fade 4.2s ease forwards;
  }
  @keyframes vibe-fade {
    0%,
    85% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
}
</style>
