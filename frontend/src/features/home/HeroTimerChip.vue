<script setup lang="ts">
// 히어로 슬라이드의 남은 시간 칩 (S15P11A704-309).
//
// 슬라이드마다 `endsAt`이 달라 카운트다운이 슬라이드 수만큼 필요한데 `useCountdown`은
// 컴포넌트 스코프에서만 부를 수 있다. 그래서 칩을 작은 컴포넌트로 뺐다 —
// 시계 자체는 모듈 스코프 공유라 슬라이드가 늘어도 인터벌은 하나다.
import { useCountdown } from '@/shared/lib/useCountdown'

const props = defineProps<{ endsAt?: number }>()

const { display } = useCountdown(() => props.endsAt)
</script>

<template>
  <div
    class="bg-ink/70 text-on-dark absolute top-4 right-4 z-[3] rounded-full border border-white/15 px-3.5 py-[7px] text-[12.5px] tabular-nums backdrop-blur-md"
  >
    남은 시간<b class="ml-1.5 text-[15px] font-bold">{{ display }}</b>
  </div>
</template>
