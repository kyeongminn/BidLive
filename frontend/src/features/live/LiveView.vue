<script setup lang="ts">
// LIVE 라이브 화면 — 라우트 진입 + 프레임 조립 (FE1, docs/03-역할-경계-합의.md §1)
// #video·#chat은 FE2 컴포넌트가, #action은 FE1 입찰·예측 dock이 채운다.
//
// 이 파일이 지는 책임은 셋이다.
//   ① 모드 토글 — 보는 건 언제나 자유다. 역할이 확정돼도 전환 버튼은 계속 동작한다.
//   ② 배타 잠금 상태(`myParticipationType`) 보유 + 재접속 복원 (WS-03)
//   ③ BID_ACCEPTED 수신 → 집계값·Vibe 갱신 (지금은 목 드라이버)
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useLiveStore } from '@/stores/live'
import { useWalletStore } from '@/stores/wallet'
import { useRoomStore } from '@/stores/room'
import { usePredictionStore } from '@/stores/prediction'
import type { ParticipationType } from '@/shared/lib/participation'
import { formatAmount } from '@/shared/lib/point'
import BidDock from '@/features/bid/BidDock.vue'
import PredictionDock from '@/features/prediction/PredictionDock.vue'
import LockNote from '@/shared/ui/LockNote.vue'
import RevealOverlay from '@/features/result/RevealOverlay.vue'
import { useRevealState } from '@/features/result/revealState'
import type { BidResult } from '@/features/bid/api'
import { mockRealtimeState } from '@/mocks/liveActions'
import { makeBidAcceptedEvent, startMockBidFeed, type BidAcceptedEvent } from '@/mocks/bidFeed'
import { asRevealScenario, startMockRevealFeed } from '@/mocks/resultReveal'
import { isMockApi } from '@/shared/api/mock'
import LiveLayout from './LiveLayout.vue'

const route = useRoute()
const router = useRouter()
const live = useLiveStore()
const wallet = useWalletStore()
const room = useRoomStore()
const prediction = usePredictionStore()

const auctionId = computed(() => Number(route.params.id) || 0)

/** 레일 상단 토글 — **역할 확정 여부와 무관하게** 항상 동작한다 (docs/03 §4-1) */
const mode = ref<'bid' | 'bet'>('bid')

/**
 * 확정된 참여 역할. 첫 액션 시점에 정해지고 이후 되돌릴 수 없다.
 *
 * ⚠️ `stores/live.ts`(FE2 소유)에는 아직 이 값이 없어 화면 로컬로 들고 있다.
 * 실소켓·스냅샷이 붙으면 스토어로 올리는 것이 맞다 — 최종 보고 참조.
 */
const participationType = ref<ParticipationType>('NONE')

// BID_ACCEPTED가 실어 오는 집계값. 이것도 live 스토어에 자리가 없어 화면 로컬이다.
// 비크리에서 공개 가능한 값은 이 둘뿐이다 — 금액·최고가·순위는 애초에 오지 않는다(규칙 6).
const bidCount = ref(0)
const participantCount = ref(0)
const vibeMessage = ref('')

const bidLocked = computed(() => participationType.value === 'PREDICTION')
const predictionLocked = computed(() => participationType.value === 'BID')

/**
 * BID-10 마감·집계·공개 오버레이 (S15P11A704-66).
 *
 * ⚠️ `stores/live.ts`(FE2 소유)에 `auctionStatus`가 없어 여기서도 화면 로컬이다.
 * 마감 신호는 **서버 이벤트뿐**이다 — 남은 시간으로 클라이언트가 마감을 판정하지 않는다(규칙 5).
 */
const reveal = useRevealState()
// 템플릿에서 자동 언랩되도록 top-level ref로 꺼내 둔다
const revealPhase = reveal.phase
const revealWinnerLabel = reveal.winnerLabel
const revealFinalPrice = reveal.finalPrice
const revealHighestBid = reveal.highestBidAmount
const revealReasonText = reveal.reasonText
/** 마감 이후에는 입찰·예측 제출을 받지 않는다 (AUCTION_ENDED, BID-10) */
const auctionEnded = reveal.isEnded
let stopRevealFeed: (() => void) | null = null

function goResultDetail() {
  reveal.dismiss()
  router.push({ name: reveal.detailRouteName.value, params: { id: String(auctionId.value) } })
}

/** 강제 종료 — 방송이 사라졌으므로 이 방에 남는 선택지 자체가 없다 */
function goRoomList() {
  reveal.dismiss()
  router.push({ name: 'room-list' })
}

// 방 정보 — 하한가(`auction_room.reserve_price`)는 입찰 검증의 1단계 기준값이다.
const currentRoom = computed(() => room.rooms.find((r) => r.id === auctionId.value))
const reservePrice = computed(() => currentRoom.value?.startPrice ?? 30_000)
const roomTitle = computed(
  () => currentRoom.value?.title ?? '기계식 키보드 커스텀 풀빌드 (게이트론 저소음 적축)',
)

let stopFeed: (() => void) | null = null

function applyBidAccepted(event: BidAcceptedEvent) {
  bidCount.value = event.data.bidCount
  participantCount.value = event.data.participantCount
  vibeMessage.value = event.data.vibeMessage
  // vibeFeed는 live 스토어에 이미 있는 필드다 (BID-04). 화면이 길게 붙들지 않도록 최근 것만 남긴다.
  live.vibeFeed = [...live.vibeFeed, event.data.vibeMessage].slice(-8)
}

/**
 * 마감되면 목 입찰 피드를 멈춘다.
 * 도메인상 마감 뒤 입찰이 들어올 수 없을뿐더러, `bidCount`가 계속 갱신되면
 * 오버레이의 집계 카운트업이 갱신될 때마다 0부터 다시 올라가 연출 내내 숫자가 튄다.
 */
watch(auctionEnded, (ended) => {
  if (!ended) return
  stopFeed?.()
  stopFeed = null
})

onMounted(async () => {
  if (!wallet.loaded) wallet.loadWallet()
  if (!room.loaded) room.loadRooms()

  // WS-03 재접속 스냅샷 — 잠금 상태·내 입찰가·집계값을 서버 권위로 복원한다.
  // TODO: FE2 실소켓 연결 시 SUBSCRIBE(receipt) → 스냅샷 → 버퍼 재생 절차 안으로 옮긴다.
  const snapshot = await mockRealtimeState()
  participationType.value = snapshot.myParticipationType
  bidCount.value = snapshot.bidCount
  participantCount.value = snapshot.bidParticipantCount
  if (snapshot.myParticipationType === 'PREDICTION') prediction.restoreSubmitted()

  // endsAt은 서버 권위 마감 시각이다 — 클라이언트가 남은 시간을 자체 계산하지 않는다 (규칙 5).
  live.$patch({
    roomId: auctionId.value || null,
    endsAt: new Date(snapshot.endAt).getTime(),
    serverOffset: 0,
    extensionCount: snapshot.extendCount,
    myBid: snapshot.myBidAmount,
  })

  // TODO: FE2 실소켓 연결 시 제거 — 목 BID_ACCEPTED 드라이버
  stopFeed = startMockBidFeed(
    { bidCount: bidCount.value, participantCount: participantCount.value },
    applyBidAccepted,
  )

  // TODO: FE2 실소켓 연결 시 제거 — `/topic/auctions/{id}` 구독으로 대체한다.
  // 실서버에서는 마감이 오면 이벤트가 저절로 오지만, 목에는 마감을 발행할 주체가 없어서
  // `?reveal=sold|nosale|canceled`로만 연출을 재생한다(목 모드 한정).
  const scenario = asRevealScenario(route.query.reveal)
  if (isMockApi() && scenario !== null) {
    stopRevealFeed = startMockRevealFeed(auctionId.value, scenario, reveal.apply)
  }
})

onUnmounted(() => {
  stopFeed?.()
  stopFeed = null
  stopRevealFeed?.()
  stopRevealFeed = null
  live.$reset()
  prediction.$reset()
})

/** BID-06 접수 성공 — 개인 결과는 REST 응답이 단일 소스다(소켓엔 집계값만 온다) */
function onBidSubmitted(result: BidResult) {
  live.$patch({ myBid: result.myBidAmount })
  participationType.value = 'BID'

  const tradeWallet = wallet.wallets.find((w) => w.walletType === 'TRADE')
  if (tradeWallet) {
    tradeWallet.availableBalance = result.availableBalance
    tradeWallet.heldBalance += result.additionalHoldAmount
  }

  // 서버는 내 입찰에 대해서도 BID_ACCEPTED를 방 전체에 브로드캐스트한다 — 같은 경로로 흘린다.
  applyBidAccepted(makeBidAcceptedEvent(bidCount.value + 1, participantCount.value))
}

/** PRED-01 접수 성공 — 스테이크만큼 베팅 지갑이 홀드로 넘어간다 */
function onPredictionSubmitted() {
  participationType.value = 'PREDICTION'

  const bettingWallet = wallet.wallets.find((w) => w.walletType === 'BETTING')
  if (bettingWallet) {
    bettingWallet.availableBalance -= prediction.myStake
    bettingWallet.heldBalance += prediction.myStake
  }
}

function onBack() {
  router.push({ name: 'room-list' })
}
</script>

<template>
  <LiveLayout :title="roomTitle" seller-name="지훈" :viewer-count="24" @back="onBack">
    <!-- FE2 — WebRTC 스테이지 (features/live/media/) 자리 -->
    <template #video>
      <div class="flex h-full w-full items-center justify-center">
        <p
          class="border-on-dark-dim/40 text-on-dark-dim rounded-[10px] border border-dashed px-[18px] py-3 font-mono text-[13px]"
        >
          FE2 — WebRTC 스트림 영역
        </p>
      </div>
    </template>

    <!-- FE1 — 입찰↔예측 토글 + dock -->
    <template #action>
      <div class="flex flex-col gap-3">
        <!-- 모드 토글: 보는 건 자유. 잠기는 것은 제출뿐이라 여기엔 disabled가 없다. -->
        <div class="bg-line/50 flex flex-none gap-1 rounded-xl p-1">
          <button
            type="button"
            class="flex-1 rounded-[9px] py-2 text-[13px] font-semibold transition motion-reduce:transition-none"
            :class="mode === 'bid' ? 'bg-surface text-ink shadow-sm' : 'text-dim hover:text-ink'"
            :aria-pressed="mode === 'bid'"
            @click="mode = 'bid'"
          >
            상향 입찰
          </button>
          <button
            type="button"
            class="flex-1 rounded-[9px] py-2 text-[13px] font-semibold transition motion-reduce:transition-none"
            :class="mode === 'bet' ? 'bg-surface text-ink shadow-sm' : 'text-dim hover:text-ink'"
            :aria-pressed="mode === 'bet'"
            @click="mode = 'bet'"
          >
            예측 베팅
          </button>
        </div>

        <!-- BID_ACCEPTED 집계 + Vibe. 공개 가능한 값은 건수·참여자 수뿐이다 (규칙 6). -->
        <div
          class="text-dim flex flex-none items-center justify-between gap-2 px-1 text-[11.5px]"
          aria-live="polite"
        >
          <span class="tabular-nums">
            입찰 <b class="text-ink">{{ formatAmount(bidCount) }}</b
            >건 · 참여 <b class="text-ink">{{ formatAmount(participantCount) }}</b
            >명
          </span>
          <span v-if="vibeMessage" class="text-terra truncate text-[11px]">{{ vibeMessage }}</span>
        </div>

        <!-- 마감되면 제출 경로를 통째로 막는다.
             `pointer-events-none`만으로는 키보드로 우회되므로 `inert`를 함께 건다. -->
        <div :class="auctionEnded && 'opacity-45 grayscale'" :inert="auctionEnded">
          <BidDock
            v-show="mode === 'bid'"
            :auction-id="auctionId"
            :reserve-price="reservePrice"
            :my-bid="live.myBid"
            :available-balance="wallet.tradeWallet.availableBalance"
            :locked="bidLocked"
            :role-confirmed="participationType === 'BID'"
            @submitted="onBidSubmitted"
            @locked-by-server="participationType = 'PREDICTION'"
          />

          <PredictionDock
            v-show="mode === 'bet'"
            :auction-id="auctionId"
            :available-betting-point="wallet.bettingWallet.availableBalance"
            :locked="predictionLocked"
            :role-confirmed="participationType === 'PREDICTION'"
            @submitted="onPredictionSubmitted"
            @locked-by-server="participationType = 'BID'"
          />
        </div>

        <!-- 잠긴 쪽은 숨기지 말고 안내 문구로 덮는다 (docs/03 §4-1과 같은 원칙) -->
        <LockNote
          v-if="auctionEnded"
          text="🔒 경매가 마감돼 더 이상 입찰·예측을 받지 않아요. 결과가 정산되면 공개됩니다."
        />
      </div>
    </template>

    <!-- FE2 — ChatPanel (features/chat/) 자리 -->
    <template #chat>
      <div
        class="border-faint/60 bg-line/40 text-dim flex h-full items-center justify-center rounded-[20px] border border-dashed text-[13px]"
      >
        FE2 — 채팅 패널 영역
      </div>
    </template>
  </LiveLayout>

  <!-- BID-10 집계 → 낙찰 공개 오버레이. 스테이지가 아니라 화면 전체 위에 얹는다
       (LiveLayout 확장은 별도 이슈다). -->
  <RevealOverlay
    v-if="revealPhase !== 'hidden'"
    :phase="revealPhase"
    :bid-count="bidCount"
    :winner-label="revealWinnerLabel"
    :final-price="revealFinalPrice"
    :highest-bid-amount="revealHighestBid"
    :reason-text="revealReasonText"
    :reserve-price="reservePrice"
    :my-hold-amount="live.myBid"
    @close="reveal.dismiss()"
    @leave="goRoomList"
    @detail="goResultDetail"
  />
</template>
