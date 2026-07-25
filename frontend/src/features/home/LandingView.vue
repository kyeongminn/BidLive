<script setup lang="ts">
// MEM-01 랜딩 (FE1) — 비로그인 홈. 와이어프레임 data-screen="landing" 1:1 구현 (S15P11A704-308).
//
// 다크 히어로 → 봉투 개봉(비크리) → 라이브 목업 → 예측 배당 → 테라 드렌치 CTA,
// 5개 섹션이 스크롤 스냅(lg 이상)으로 넘어가는 내러티브다. 연출 구동은 전부 이 컴포넌트 로컬이다.
//
// 정본과 달리 리빌 연출이 콘텐츠 가시성을 인질로 잡지 않는다 — 마크업 기본값은 보이는 상태고,
// 마운트 후 JS가 숨김(pre-*)→관찰→리빌을 얹는다. IO는 observe 직후 초기 교차 상태를 반드시
// 보고하므로 첫 화면 안 요소는 즉시 리빌되고, 만에 하나 IO가 안 돌아도 타임아웃 보험이 되돌린다.
// prefers-reduced-motion이면 연출 전체를 건너뛰고 최종 상태로 둔다.
import { onBeforeUnmount, onMounted, ref, type Directive } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import KakaoAuthButton from '@/features/auth/KakaoAuthButton.vue'
import { formatPoint } from '@/shared/lib/point'
import { useCountUp } from '@/shared/lib/useCountUp'

const router = useRouter()

const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ── 히어로: 타이틀 마스크 슬라이드업 — 마운트 후 두 프레임 뒤 재생 (정본 hplay) ──
const heroPlay = ref(reducedMotion)
let heroFallback = 0
onMounted(() => {
  if (reducedMotion) return
  requestAnimationFrame(() => requestAnimationFrame(() => (heroPlay.value = true)))
  // 백그라운드 탭에선 rAF가 멈춘다 — 리빌 원칙(콘텐츠를 인질로 잡지 않는다)대로 보험을 둔다
  heroFallback = window.setTimeout(() => (heroPlay.value = true), 1500)
})

// ── 히어로: 부유 카드 마우스 패럴랙스 — data-depth 비례, rAF로 묶어 프레임당 1회만 ──
const heroEl = ref<HTMLElement | null>(null)
let fragEls: HTMLElement[] = []
let parallaxRaf = 0
const parallaxOn =
  !reducedMotion && typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches

// 커서가 히어로를 벗어난 뒤에만 transition을 건다 — 추종 중에 걸면 매 프레임이 지연돼 끌린다
const parallaxResting = ref(false)

function onHeroMove(e: MouseEvent) {
  if (!parallaxOn) return
  if (parallaxResting.value) parallaxResting.value = false
  if (parallaxRaf !== 0) return
  parallaxRaf = requestAnimationFrame(() => {
    parallaxRaf = 0
    const host = heroEl.value
    if (!host) return
    const b = host.getBoundingClientRect()
    const dx = (e.clientX - b.left) / b.width - 0.5
    const dy = (e.clientY - b.top) / b.height - 0.5
    for (const f of fragEls) {
      const depth = Number(f.dataset.depth ?? '0')
      f.style.transform = `translate(${(dx * depth).toFixed(1)}px, ${(dy * depth).toFixed(1)}px)`
    }
  })
}

// 커서가 나가면 마지막 오프셋이 그대로 굳는다 — 원위치로 되돌린다
function onHeroLeave() {
  if (!parallaxOn) return
  if (parallaxRaf) {
    cancelAnimationFrame(parallaxRaf)
    parallaxRaf = 0
  }
  parallaxResting.value = true
  for (const f of fragEls) f.style.transform = ''
}

// ── 비크리 봉투 개봉 — 진입 시 4단 시퀀스, 이탈 시 되감기 (재진입하면 다시 재생) ──
// 정본 threshold .55는 섹션이 뷰포트보다 길어지는 모바일에서 영영 못 넘는다 → .35로 완화.
const vickEl = ref<HTMLElement | null>(null)
const vickStage = ref(0)
let vickTimers: number[] = []
let vickIo: IntersectionObserver | null = null

function vickReset() {
  vickTimers.forEach((t) => clearTimeout(t))
  vickTimers = []
  vickStage.value = 0
}
function vickPlay() {
  vickReset()
  if (reducedMotion) {
    vickStage.value = 4
    return
  }
  vickTimers = [250, 1050, 1850, 2600].map((ms, i) =>
    window.setTimeout(() => (vickStage.value = i + 1), ms),
  )
}

// ── 스크롤 리빌 — 요소는 마운트 후에만 숨겨지고, 교차 즉시 제자리로 돌아온다 ──
let revealIo: IntersectionObserver | null = null
const revealTimers = new Map<HTMLElement, number>()

function reveal(el: HTMLElement) {
  el.classList.remove('pre-up', 'pre-mock')
  const t = revealTimers.get(el)
  if (t !== undefined) {
    clearTimeout(t)
    revealTimers.delete(el)
  }
}
function getRevealIo(): IntersectionObserver {
  revealIo ??= new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return
        reveal(e.target as HTMLElement)
        revealIo?.unobserve(e.target)
      }),
    { threshold: 0.25 },
  )
  return revealIo
}

const vReveal: Directive<HTMLElement, { delay?: number; kind?: 'mock' } | undefined> = {
  mounted(el, binding) {
    if (reducedMotion) return
    el.classList.add('rv', binding.value?.kind === 'mock' ? 'pre-mock' : 'pre-up')
    if (binding.value?.delay) el.style.transitionDelay = `${binding.value.delay}ms`
    getRevealIo().observe(el)
    // 보험 — 연출은 잃어도 콘텐츠는 잃지 않는다
    revealTimers.set(
      el,
      window.setTimeout(() => reveal(el), 3000),
    )
  },
  unmounted(el) {
    revealIo?.unobserve(el)
    const t = revealTimers.get(el)
    if (t !== undefined) clearTimeout(t)
    revealTimers.delete(el)
  },
}

// ── 배당 카드 — 교차하면 바가 차오르고 실수령 BP가 0→1,500으로 오른다 (정본 tween 1.1s) ──
const oddsEl = ref<HTMLElement | null>(null)
const oddsOn = ref(false)
let oddsIo: IntersectionObserver | null = null
const payout = useCountUp(() => (oddsOn.value ? 1500 : 0), { durationMs: 1100 })

onMounted(() => {
  fragEls = Array.from(heroEl.value?.querySelectorAll<HTMLElement>('[data-depth]') ?? [])

  if (vickEl.value) {
    vickIo = new IntersectionObserver(
      (entries) => entries.forEach((e) => (e.isIntersecting ? vickPlay() : vickReset())),
      { threshold: 0.35 },
    )
    vickIo.observe(vickEl.value)
  }
  if (oddsEl.value) {
    oddsIo = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          oddsOn.value = true
          oddsIo?.disconnect()
        }),
      { threshold: 0.25 },
    )
    oddsIo.observe(oddsEl.value)
  }
})

onBeforeUnmount(() => {
  if (parallaxRaf) cancelAnimationFrame(parallaxRaf)
  if (heroFallback) clearTimeout(heroFallback)
  vickTimers.forEach((t) => clearTimeout(t))
  vickIo?.disconnect()
  oddsIo?.disconnect()
  revealIo?.disconnect()
  revealTimers.forEach((t) => clearTimeout(t))
  revealTimers.clear()
})

function goSignup() {
  void router.push({ path: '/login', query: { mode: 'signup' } })
}
</script>

<template>
  <!-- 전역 헤더(--header-h) 아래 한 화면을 스크롤러로 쓴다. 스냅은 섹션이 한 화면에 들어가는 lg 이상에서만. -->
  <main
    class="landing bg-cream h-[calc(100dvh-var(--header-h))] overflow-y-auto lg:snap-y lg:snap-mandatory"
  >
    <!-- ① 히어로 — 어두운 무대. 부유하는 라이브 UI 조각 + 마스크 슬라이드업 타이틀 -->
    <section
      ref="heroEl"
      :class="{ hplay: heroPlay, 'parallax-rest': parallaxResting }"
      class="bg-stage relative flex min-h-full flex-col items-center justify-center overflow-hidden px-6 text-center text-white lg:snap-start lg:snap-always"
      @mousemove="onHeroMove"
      @mouseleave="onHeroLeave"
    >
      <div class="hero-glow" aria-hidden="true"></div>

      <!-- 부유 카드 — 라이브 화면의 조각들. 장식이라 모바일에선 숨긴다 -->
      <div
        class="lx-frag hidden md:block"
        data-depth="22"
        style="top: 17%; left: 11%"
        aria-hidden="true"
      >
        <div class="frag-card">
          <div class="text-on-dark-dim text-[11px]">남은 시간</div>
          <div class="mt-0.5 text-[19px] font-bold tabular-nums">04:12</div>
        </div>
      </div>
      <div
        class="lx-frag hidden md:block"
        data-depth="34"
        style="top: 24%; right: 9%"
        aria-hidden="true"
      >
        <div class="frag-card" style="animation-delay: -3.1s">
          <div class="text-on-dark-dim text-[11px]">입찰 현황</div>
          <div class="mt-0.5 text-[19px] font-bold tabular-nums">12건 · 참여 9명</div>
        </div>
      </div>
      <div
        class="lx-frag hidden md:block"
        data-depth="28"
        style="bottom: 27%; left: 13%"
        aria-hidden="true"
      >
        <div class="frag-card" style="animation-delay: -2.1s">
          <div class="text-on-dark-dim text-[11px]">방금</div>
          <div class="mt-0.5 text-[13.5px] font-bold">누군가 베팅을 진행 중입니다! 🔥</div>
        </div>
      </div>
      <div
        class="lx-frag hidden md:block"
        data-depth="16"
        style="bottom: 19%; right: 12%"
        aria-hidden="true"
      >
        <div class="frag-card" style="animation-delay: -1.2s">
          <div class="text-on-dark-dim text-[11px]">내 입찰 — 나만 보여요</div>
          <div class="mt-0.5 text-[19px] font-bold tabular-nums">45,000P</div>
        </div>
      </div>

      <span class="text-on-dark-dim relative z-[2] inline-flex items-center gap-2 text-[13px]">
        <span class="ldot" aria-hidden="true"></span>실시간 비공개 경매 · BidLive
      </span>

      <h1
        class="relative z-[2] mt-5 text-[clamp(38px,6.4vw,84px)] leading-[1.13] font-bold tracking-[-0.03em] [text-wrap:balance]"
      >
        <span class="hero-line block overflow-hidden">
          <span class="block">당신이 얼마를 썼는지,</span>
        </span>
        <span class="hero-line block overflow-hidden">
          <span class="block">아무도 모릅니다</span>
        </span>
      </h1>

      <p class="hero-sub text-on-dark-dim relative z-[2] mt-[22px] text-base leading-[1.75]">
        서로의 입찰가가 보이지 않는 라이브 경매.<br />
        소신껏 지르세요 — 낙찰돼도 <b class="font-semibold text-white">2등 가격만</b> 냅니다.
      </p>

      <div class="hero-cta relative z-[2] mt-8 flex flex-wrap items-center justify-center gap-2.5">
        <RouterLink
          :to="{ path: '/login', query: { mode: 'signup' } }"
          class="bg-terra hover:bg-terra-d rounded-xl px-[30px] py-[15px] text-[15px] font-semibold text-white transition"
        >
          3초 만에 시작하기 →
        </RouterLink>
        <RouterLink
          to="/rooms"
          class="rounded-xl border border-white/30 bg-white/5 px-[26px] py-[15px] text-[15px] font-semibold text-white transition hover:border-white/50 hover:bg-white/15"
        >
          라이브 구경하기
        </RouterLink>
      </div>

      <div
        class="text-on-dark-dim absolute bottom-[22px] left-1/2 z-[2] flex -translate-x-1/2 flex-col items-center gap-[7px] text-[11.5px]"
      >
        스크롤로 더 보기<span class="chev" aria-hidden="true"></span>
      </div>
    </section>

    <!-- ② 비크리 봉투 개봉 — 마감까지 봉인, 마감 후 동시 개봉. 낙찰자는 2등가만 낸다 (규칙 6 문구 유지) -->
    <section
      ref="vickEl"
      :class="{ s1: vickStage >= 1, s2: vickStage >= 2, s3: vickStage >= 3, s4: vickStage >= 4 }"
      class="mx-auto grid min-h-full w-full max-w-[1060px] grid-cols-1 content-center items-center gap-10 px-6 py-14 lg:snap-start lg:snap-always lg:grid-cols-2 lg:gap-16 lg:py-0"
    >
      <div>
        <div class="text-terra text-[12.5px] font-bold tracking-[0.08em]">비공개 비크리 경매</div>
        <h2
          class="text-ink mt-3 text-[clamp(30px,3.4vw,40px)] leading-[1.3] font-bold tracking-[-0.028em] [text-wrap:balance]"
        >
          마감까지 아무도 모르고,<br />마감 후 봉투가 열립니다
        </h2>
        <p class="text-dim mt-3.5 max-w-[46ch] text-[14.5px] leading-[1.8]">
          진행 중엔 입찰 건수만 보입니다. 종료되는 순간 전원의 화면에서 동시에 개봉 — 최고가를 쓴
          사람이 낙찰되고, 내는 돈은 <b class="text-ink">2등 가격</b>입니다.
        </p>
      </div>

      <div class="flex flex-col gap-3.5">
        <div class="lx-env e1">
          <span class="env-tag bg-line/45 text-dim">3위</span>
          <div class="text-dim text-xs">참여자 ●●3</div>
          <div class="mt-1 text-2xl font-bold tabular-nums">61,000P</div>
          <div class="veil" aria-hidden="true"><b>●●,●●●P</b>봉인된 입찰 봉투</div>
        </div>
        <div class="lx-env e2">
          <span class="env-tag bg-slate-tint text-slate-tint-text">2위 — 낙찰자가 내는 금액</span>
          <div class="text-dim text-xs">참여자 ●●7</div>
          <div class="mt-1 text-2xl font-bold tabular-nums">74,000P</div>
          <div class="veil" aria-hidden="true"><b>●●,●●●P</b>봉인된 입찰 봉투</div>
        </div>
        <div class="lx-env e3">
          <span class="env-tag bg-terra-tint text-terra-tint-text">1위 — 낙찰 🏆</span>
          <div class="text-dim text-xs">참여자 ●●1</div>
          <div class="mt-1 text-2xl font-bold tabular-nums">82,000P</div>
          <div class="veil" aria-hidden="true"><b>●●,●●●P</b>봉인된 입찰 봉투</div>
        </div>
        <div
          class="lx-stamp bg-terra self-start rounded-xl px-[18px] py-[13px] text-[15px] font-bold text-white tabular-nums"
        >
          낙찰자 지불액 — 2등가 74,000P
        </div>
      </div>
    </section>

    <!-- ③ 라이브 — 보면서, 물어보면서. 스테이지 목업 위로 Vibe 칩이 떠오른다 -->
    <section
      class="mx-auto flex min-h-full w-full max-w-[1060px] flex-col items-center justify-center px-6 py-14 text-center lg:snap-start lg:snap-always lg:py-5"
    >
      <h2
        v-reveal
        class="text-ink text-[clamp(30px,3.4vw,40px)] leading-[1.3] font-bold tracking-[-0.028em] [text-wrap:balance]"
      >
        보면서, 물어보면서 지릅니다
      </h2>
      <p v-reveal="{ delay: 80 }" class="text-dim mt-3.5 text-[14.5px] leading-[1.8]">
        판매자가 실물을 라이브로 보여주고, 채팅으로 바로 답합니다.<br />
        타이머는 서버 동기화 — 전원이 같은 시간을 봅니다.
      </p>

      <div
        v-reveal="{ kind: 'mock' }"
        class="stagemock"
        role="img"
        aria-label="라이브 경매 방송 화면 목업"
      >
        <span
          class="bg-red absolute top-4 left-4 z-[2] inline-flex items-center gap-[5px] rounded-full px-2.5 py-1 text-[11px] font-bold text-white"
        >
          <span class="dot-blink" aria-hidden="true"></span>LIVE
        </span>
        <span
          class="bg-ink/80 text-on-dark absolute top-4 left-1/2 z-[2] -translate-x-1/2 rounded-full px-[15px] py-[7px] text-[12.5px] whitespace-nowrap tabular-nums"
        >
          남은 시간 <b class="text-white">04:12</b>
        </span>
        <span
          class="text-ink absolute right-4 bottom-4 z-[2] rounded-full bg-white/90 px-3.5 py-[7px] text-[12.5px] font-semibold"
        >
          Q. 뒷면도 보여주세요 — 답변 중
        </span>
        <div aria-hidden="true">
          <span class="vibe" style="--d: 0s">누군가 베팅을 진행 중입니다! 🔥</span>
          <span class="vibe" style="--d: 2s">새 입찰 +1건</span>
          <span class="vibe" style="--d: 4s">낙찰가 예측 +32명</span>
        </div>
      </div>
    </section>

    <!-- ④ 예측 베팅 — 구경만 해도 게임은 계속된다. 오차율 고정 배당 (규칙 7: 금액 입력 + ×5/×3/×1) -->
    <section
      class="mx-auto flex min-h-full w-full max-w-[1060px] flex-col justify-center px-6 py-14 lg:snap-start lg:snap-always lg:py-5"
    >
      <div class="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div v-reveal>
          <h2
            class="text-ink text-[clamp(30px,3.4vw,40px)] leading-[1.3] font-bold tracking-[-0.028em] [text-wrap:balance]"
          >
            구경만 해도,<br />게임은 계속됩니다
          </h2>
          <p class="text-dim mt-3.5 max-w-[46ch] text-[14.5px] leading-[1.8]">
            입찰이 부담스러우면 낙찰가를 예측하세요. 무료 재화
            <b class="text-slate">베팅 포인트</b>를 걸고, 오차가 작을수록 크게 돌려받습니다. 충전도
            환전도 없는 순수한 안목 게임.
          </p>
        </div>

        <div
          ref="oddsEl"
          v-reveal="{ delay: 120 }"
          :class="{ 'odds-in': oddsOn }"
          class="bg-surface border-line rounded-[20px] border p-6 shadow-[0_34px_80px_-34px_rgb(0_0_0/0.3)]"
        >
          <div class="flex items-baseline justify-between">
            <span class="text-dim text-[13px]">예측 47,000P · 스테이크 300BP</span>
            <span class="text-slate text-[40px] font-extrabold tabular-nums">
              +{{ formatPoint(payout, 'BETTING') }}
            </span>
          </div>
          <div class="mt-3.5">
            <div class="odds-row">
              <span class="text-dim">오차 1% 이내</span><b class="text-slate">×5</b>
              <span class="bar"><i style="--w: 88%; --d: 0.1s"></i></span>
              <b class="text-right tabular-nums">1,500BP</b>
            </div>
            <div class="odds-row">
              <span class="text-dim">3% 이내</span><b>×3</b>
              <span class="bar"><i style="--w: 55%; --d: 0.25s"></i></span>
              <span class="text-right tabular-nums">900BP</span>
            </div>
            <div class="odds-row">
              <span class="text-dim">5% 이내</span><b>×1</b>
              <span class="bar"><i style="--w: 22%; --d: 0.4s"></i></span>
              <span class="text-right tabular-nums">300BP</span>
            </div>
          </div>
          <div class="text-dim mt-3 text-[11.5px]">
            베팅 포인트(BP)는 무료 재화 — 충전·환전이 없습니다
          </div>
        </div>
      </div>

      <div
        v-reveal
        class="text-dim mt-[72px] flex flex-wrap justify-center gap-x-13 gap-y-4 text-[13px]"
      >
        <span>입찰 순간 <b class="text-ink">포인트 홀드</b> — 허위 입찰 원천 차단</span>
        <span>낙찰 대금은 <b class="text-ink">수령 확인 후</b> 판매자에게</span>
        <span>모든 증감은 <b class="text-ink">원장에 기록</b></span>
      </div>
    </section>

    <!-- ⑤ 피날레 — 테라 드렌치. 브랜드 색 위 반투명 검정, 워터마크 "2등가" -->
    <section
      class="lx-final relative flex min-h-full flex-col items-center justify-center overflow-hidden px-6 text-center text-white lg:snap-start lg:snap-always"
    >
      <div class="final-water" aria-hidden="true">2등가</div>
      <h2
        v-reveal
        class="relative text-[clamp(38px,4.6vw,60px)] leading-[1.22] font-bold tracking-[-0.028em] [text-wrap:balance]"
      >
        이제, 진짜 가치를<br />알아볼 시간
      </h2>
      <p v-reveal="{ delay: 100 }" class="relative mt-[18px] text-base font-semibold text-white">
        가입 즉시 예측 베팅에 쓸 <b>1,000BP</b>를 드려요
      </p>
      <div v-reveal="{ delay: 200 }" class="relative w-full max-w-[330px]">
        <KakaoAuthButton label="카카오로 3초 만에 시작하기" @click="goSignup" />
      </div>
      <p v-reveal="{ delay: 280 }" class="relative mt-4 text-[13px] font-semibold text-white">
        이미 계정이 있다면
        <RouterLink to="/login" class="cursor-pointer font-bold underline">로그인</RouterLink>
      </p>
    </section>
  </main>
</template>

<style scoped>
/* ───────── 공용 리빌 — 기본은 보이는 상태, JS가 pre-*를 얹었다 떼어낸다 ───────── */
.rv {
  transition:
    opacity 0.8s var(--ease-out-quint),
    transform 0.8s var(--ease-out-quint);
}
.pre-up {
  opacity: 0;
  transform: translateY(30px);
}
.pre-mock {
  opacity: 0;
  transform: scale(0.93) translateY(26px);
}

/* ───────── ① 히어로 ───────── */
.hero-glow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(110% 80% at 50% 14%, rgb(255 255 255 / 0.07), transparent 46%),
    radial-gradient(130% 110% at 50% 60%, transparent 50%, rgb(0 0 0 / 0.55) 100%);
}
.ldot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--color-terra);
  box-shadow: 0 0 12px color-mix(in srgb, var(--color-terra) 90%, transparent);
  animation: lxblink 1.6s infinite;
}
@keyframes lxblink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}

/* 타이틀 마스크 슬라이드업 — hplay가 붙으면 줄 단위로 올라온다. 둘째 줄은 반 박자 늦게 */
.hero-line > span {
  transform: translateY(112%);
  transition: transform 0.95s var(--ease-out-quint);
}
.hero-line:nth-child(2) > span {
  transition-delay: 0.14s;
}
.hplay .hero-line > span {
  transform: none;
}
.hero-sub,
.hero-cta {
  opacity: 0;
  transform: translateY(14px);
  transition:
    opacity 0.7s var(--ease-out-quint) 0.55s,
    transform 0.7s var(--ease-out-quint) 0.55s;
}
.hero-cta {
  transition-delay: 0.72s;
}
.hplay .hero-sub,
.hplay .hero-cta {
  opacity: 1;
  transform: none;
}

/* 부유 카드 — lfloat 부유 + (JS) 패럴랙스. 카드 자체는 반투명 잉크 위 블러 */
.lx-frag {
  position: absolute;
  z-index: 1;
  will-change: transform;
}
/* 커서가 히어로 밖으로 나갔을 때만 — 원위치 복귀를 부드럽게 (추종 중에는 걸지 않는다) */
.parallax-rest .lx-frag {
  transition: transform 520ms var(--ease-out-quint);
}
.frag-card {
  background: color-mix(in srgb, var(--color-ink) 72%, transparent);
  backdrop-filter: blur(12px);
  border: 1px solid rgb(255 255 255 / 0.13);
  border-radius: 14px;
  padding: 12px 16px;
  color: var(--color-on-dark);
  text-align: left;
  box-shadow: 0 18px 44px -14px rgb(0 0 0 / 0.6);
  animation: lfloat 5s ease-in-out infinite alternate;
}
@keyframes lfloat {
  from {
    transform: translateY(-7px);
  }
  to {
    transform: translateY(9px);
  }
}

.chev {
  width: 13px;
  height: 13px;
  border-right: 2px solid rgb(255 255 255 / 0.5);
  border-bottom: 2px solid rgb(255 255 255 / 0.5);
  transform: rotate(45deg);
  animation: chev 1.7s infinite;
}
@keyframes chev {
  0%,
  100% {
    opacity: 0.35;
    translate: 0 0;
  }
  50% {
    opacity: 1;
    translate: 0 5px;
  }
}

/* ───────── ② 봉투 개봉 — s1~s3에 한 장씩 깨어나고 s4에 스탬프가 찍힌다 ───────── */
.lx-env {
  position: relative;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 16px;
  padding: 18px 20px;
  overflow: hidden;
  transform: translateY(18px);
  opacity: 0.5;
  transition:
    transform 0.6s var(--ease-out-quint),
    opacity 0.6s var(--ease-out-quint),
    border-color 0.4s,
    box-shadow 0.4s;
}
.env-tag {
  position: absolute;
  top: 16px;
  right: 16px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 999px;
  padding: 4px 11px;
}
.veil {
  position: absolute;
  inset: 0;
  background: var(--color-stage);
  color: var(--color-on-dark-dim);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 20px;
  font-size: 13px;
  transition: transform 0.7s var(--ease-out-quint);
}
.veil b {
  color: white;
  letter-spacing: 0.14em;
  font-size: 16px;
}
.s1 .e1,
.s2 .e2,
.s3 .e3 {
  transform: none;
  opacity: 1;
}
.s1 .e1 .veil,
.s2 .e2 .veil,
.s3 .e3 .veil {
  transform: translateY(-102%);
}
.s3 .e3 {
  border-color: var(--color-terra);
  box-shadow: 0 18px 44px -18px color-mix(in srgb, var(--color-terra) 35%, transparent);
}
/* 낙찰 도장 — 의미가 "찍힘"이라 정본의 오버슈트 이징을 그대로 둔다 */
.lx-stamp {
  margin-top: 6px;
  transform: scale(0.6) rotate(-6deg);
  opacity: 0;
  transition:
    transform 0.5s cubic-bezier(0.2, 1.4, 0.4, 1),
    opacity 0.3s;
}
.s4 .lx-stamp {
  transform: rotate(-3deg) scale(1);
  opacity: 1;
}

/* ───────── ③ 라이브 목업 ───────── */
.stagemock {
  position: relative;
  margin: 34px auto 0;
  width: 100%;
  max-width: min(820px, calc((100dvh - 340px) * 16 / 9));
  aspect-ratio: 16 / 9;
  border-radius: 22px;
  overflow: hidden;
  /* 마지막 레이어는 폴백 — picsum이 안 뜨면(오프라인·시연 중 네트워크 차단) 깨진 회색 박스 대신
     의도된 다크 스테이지로 읽힌다. 위에 얹은 LIVE 배지·타이머·질문 칩은 그대로 살아 있다. */
  background:
    linear-gradient(180deg, rgb(0 0 0 / 0.2), rgb(0 0 0 / 0.55)),
    url('https://picsum.photos/seed/bidlivestream/1280/760') center / cover,
    var(--color-stage);
  box-shadow: 0 50px 110px -40px rgb(0 0 0 / 0.55);
}
.dot-blink {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: white;
  animation: lxblink 1.4s infinite;
}
.vibe {
  position: absolute;
  left: 20px;
  bottom: -44px;
  background: color-mix(in srgb, var(--color-terra) 92%, transparent);
  color: white;
  font-weight: 600;
  font-size: 12.5px;
  border-radius: 999px;
  padding: 7px 14px;
  opacity: 0;
  animation: lxvibe 6s linear infinite;
  animation-delay: var(--d);
}
@keyframes lxvibe {
  0% {
    transform: translateY(0);
    opacity: 0;
  }
  8% {
    opacity: 1;
  }
  60% {
    opacity: 1;
  }
  78% {
    transform: translateY(-210px);
    opacity: 0;
  }
  100% {
    transform: translateY(-210px);
    opacity: 0;
  }
}

/* ───────── ④ 배당 카드 — odds-in이 붙으면 바가 --w까지 차오른다 ───────── */
.odds-row {
  display: grid;
  grid-template-columns: 86px 34px 1fr 78px;
  gap: 12px;
  align-items: center;
  font-size: 13px;
  padding: 10px 0;
}
.bar {
  height: 7px;
  background: var(--color-line);
  border-radius: 4px;
  overflow: hidden;
}
.bar i {
  display: block;
  height: 100%;
  width: 0;
  background: var(--color-slate);
  border-radius: 4px;
  transition: width 1.1s var(--ease-out-quint) var(--d);
}
.odds-in .bar i {
  width: var(--w);
}

/* ───────── ⑤ 피날레 — 테라 위 반투명 검정 (밝은 빨강의 뜬금없음 없이 브랜드 색 유지) ───────── */
.lx-final {
  background: linear-gradient(rgb(0 0 0 / 0.52), rgb(0 0 0 / 0.52)), var(--color-terra);
}
.lx-final::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(110% 80% at 50% 20%, rgb(255 255 255 / 0.06), transparent 46%),
    radial-gradient(130% 110% at 50% 60%, transparent 50%, rgb(0 0 0 / 0.5) 100%);
}
.final-water {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -52%);
  font-weight: 800;
  font-size: clamp(200px, 30vw, 420px);
  letter-spacing: -0.02em;
  color: rgb(255 255 255 / 0.06);
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
}

/* ───────── reduced motion — 항목별로: 루프는 정지, 전환은 즉시 ───────── */
@media (prefers-reduced-motion: reduce) {
  .ldot,
  .frag-card,
  .chev,
  .dot-blink {
    animation: none;
  }
  .vibe {
    display: none; /* 장식 루프 — 정지 상태로 두면 하단에 겹쳐 쌓여 아예 숨긴다 */
  }
  .hero-line > span,
  .hero-sub,
  .hero-cta,
  .lx-env,
  .veil,
  .lx-stamp,
  .bar i,
  .rv {
    transition: none;
  }
}
</style>
