<script setup lang="ts">
// 송출 미리보기 서브컴포넌트 (S15P11A704-211) — 진행 콘솔 ④ (docs/03 §2-1).
//
// 콘솔 화면은 FE1이 만들고, 이 송출 프리뷰 블록만 FE2가 제공해 FE1이 꽂는다(#video 슬롯과 같은 패턴).
// 프리뷰는 **로컬 카메라**(OpenVidu initPublisher = getUserMedia)라 미디어 서버 없이도 동작한다.
//
// 실제 송출 (LIVE-01/02, S15P11A704-363): 방이 라이브로 전환(auctionStatus='LIVE')되고 프리뷰가 준비되면
// publisher 토큰(209)을 발급받아 세션에 connect 후 이 publisher를 publish한다 — 그때부터 시청자(LiveStage, 210)가 받는다.
// 목 모드는 OpenVidu 서버가 없어 송출하지 않고 프리뷰만 보여준다(실 연결은 210·211처럼 서버 준비 후 검증).
//
// ⚠️ SDK(값)는 동적 import(목 모드/초기 번들에서 제외, 210·208 패턴). 카메라 권한 거부·부재 시 플레이스홀더로 폴백.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { OpenVidu, Publisher, Session } from 'openvidu-browser'
import { isMockApi } from '@/shared/api/mock'
import { useLiveStore } from '@/stores/live'
import { issuePublisherToken } from './api'
import { useAuctionSnapshot } from './snapshot'

type PreviewStatus = 'starting' | 'ready' | 'denied'
const status = ref<PreviewStatus>('starting')
const cameraOn = ref(true)
const micOn = ref(true)
// 실 송출 시작 실패 표시 — 프리뷰는 멀쩡해 조용히 실패하면 판매자가 방송이 나가는 줄 안다(리뷰 1·2).
const broadcastError = ref(false)

const live = useLiveStore()

const videoRef = ref<HTMLVideoElement | null>(null)
let ov: OpenVidu | null = null
let publisher: Publisher | null = null
// 실제 송출 세션(라이브 전환 시 connect+publish) — 로컬 프리뷰용 publisher와 구분한다.
let session: Session | null = null
let broadcasting = false // 송출 시작 1회 가드(재전이·재시도 중복 방지)
let disposed = false

const overlayText = computed(() => {
  if (status.value === 'starting') return '카메라 준비 중…'
  if (status.value === 'denied') return '카메라를 사용할 수 없어요 — 권한을 허용해 주세요'
  return '' // ready
})

async function startPreview(): Promise<void> {
  status.value = 'starting'
  try {
    const { OpenVidu } = await import('openvidu-browser')
    if (disposed) return
    ov = new OpenVidu()
    // targetElement 없이 로컬 publisher 생성 → 세션 연결 없이 카메라 프리뷰만(getUserMedia)
    publisher = await ov.initPublisherAsync(undefined, {
      publishAudio: micOn.value,
      publishVideo: cameraOn.value,
      resolution: '640x480',
      mirror: true,
    })
    if (disposed) {
      stopTracks()
      return
    }
    if (videoRef.value) publisher.addVideoElement(videoRef.value)
    status.value = 'ready'
  } catch (error) {
    // 권한 거부·카메라 부재 등 — 콘솔이 죽지 않도록 플레이스홀더로 떨어진다
    console.warn('[live/media] 송출 프리뷰 시작 실패:', error)
    if (!disposed) status.value = 'denied'
  }
}

function toggleCamera(): void {
  cameraOn.value = !cameraOn.value
  publisher?.publishVideo(cameraOn.value)
}

function toggleMic(): void {
  micOn.value = !micOn.value
  publisher?.publishAudio(micOn.value)
}

/** 권한 거부 후 사용자가 브라우저 설정에서 허용했을 때 재마운트 없이 복구하는 경로(리뷰 1) */
function retry(): void {
  stopTracks()
  publisher = null
  void startPreview()
}

/** 로컬 카메라·마이크 트랙 해제 — 세션이 없으므로 트랙을 직접 멈춰야 장치가 풀린다 */
function stopTracks(): void {
  publisher?.stream
    ?.getMediaStream?.()
    ?.getTracks()
    .forEach((track) => track.stop())
}

/**
 * 실제 송출 시작 (LIVE-01, S15P11A704-363). 프리뷰용 publisher를 실 세션에 publish한다.
 * 목 모드는 OpenVidu 서버가 없어 건너뛴다(프리뷰만). 방 라이브 전환 + 프리뷰 준비 후 1회 실행.
 */
async function startBroadcast(): Promise<void> {
  if (isMockApi() || broadcasting) return
  if (!ov || !publisher) return
  const roomId = live.roomId
  if (roomId === null) return
  broadcasting = true
  try {
    const { token } = await issuePublisherToken(roomId)
    if (disposed) return
    session = ov.initSession()
    await session.connect(token)
    if (disposed) {
      session.disconnect()
      session = null
      return
    }
    await session.publish(publisher)
    broadcastError.value = false
  } catch (error) {
    console.warn('[live/media] 송출 시작 실패:', error)
    session?.disconnect()
    session = null
    broadcasting = false
    // 실패를 판매자에게 드러낸다 — watch는 상태가 안 변해 재발화하지 않으므로, 재시도는 retryBroadcast가 직접 부른다.
    if (!disposed) broadcastError.value = true
  }
}

/** 송출 실패 후 판매자 수동 재시도 — auctionStatus·status가 그대로라 watch가 다시 안 도니 직접 호출한다(리뷰 1). */
function retryBroadcast(): void {
  broadcastError.value = false
  void startBroadcast()
}

onMounted(startPreview)

// 방이 라이브로 전환(auctionStatus='LIVE')되고 프리뷰가 준비되면 실제 송출을 시작한다(실 모드).
// 둘 중 나중에 충족되는 시점에 걸리도록 두 값을 함께 본다. 목 모드는 startBroadcast가 자체 스킵.
watch(
  () => [live.auctionStatus, status.value] as const,
  ([auctionStatus, previewStatus]) => {
    if (auctionStatus === 'LIVE' && previewStatus === 'ready') void startBroadcast()
  },
)

// LIVE-06 낙찰 스냅샷 — 낙찰 확정(auctionStatus → 'SETTLED') 시 이 로컬 송출 프레임을 방당 1회 캡처해 올린다.
// 판매자 측 단일 권위 프레임이라 여기(송출 컴포넌트)에만 배선한다(트리거만 담당, snapshot.ts 참조).
// 캡처 가능 조건: 프리뷰 준비됨 + 카메라 ON — OFF면 검은 프레임이라 캡처를 건너뛴다(snapshot.ts 리뷰 2).
useAuctionSnapshot(
  () => videoRef.value,
  () => status.value === 'ready' && cameraOn.value,
)

onUnmounted(() => {
  disposed = true
  session?.disconnect() // 송출 세션 종료(연결됐던 경우)
  session = null
  stopTracks() // 로컬 트랙 해제 — 세션이 없던(프리뷰만) 경우에도 장치를 푼다
  publisher = null
  ov = null
})
</script>

<template>
  <div class="flex flex-col gap-2">
    <!-- 프리뷰 박스 (다크 스테이지) -->
    <div class="bg-stage relative aspect-video w-full overflow-hidden rounded-xl">
      <!-- 로컬 프리뷰는 반드시 muted (자기 마이크 하울링 방지) -->
      <video
        v-show="status === 'ready' && cameraOn"
        ref="videoRef"
        class="h-full w-full object-cover"
        autoplay
        playsinline
        muted
      ></video>
      <div
        v-if="status !== 'ready' || !cameraOn"
        class="text-on-dark-dim absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center"
        role="status"
      >
        <svg
          class="h-8 w-8 opacity-70"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M23 7l-6 4 6 4V7Z" />
          <rect x="1" y="5.5" width="15" height="13" rx="2.5" />
        </svg>
        <p class="text-[12.5px]">
          {{ !cameraOn && status === 'ready' ? '카메라 꺼짐' : overlayText }}
        </p>
        <button
          v-if="status === 'denied'"
          type="button"
          class="text-on-dark rounded-full border border-white/20 px-4 py-1.5 text-[12px] font-medium transition-colors hover:bg-white/10 motion-reduce:transition-none"
          @click="retry"
        >
          다시 시도
        </button>
      </div>

      <!-- 실 송출 실패 — 프리뷰(카메라)는 정상이라 이 배너가 없으면 조용히 실패한다. 명시 + 직접 재시도(리뷰 1·2) -->
      <div
        v-if="broadcastError"
        class="text-on-dark bg-ink/85 absolute inset-x-0 bottom-0 flex items-center gap-2 px-3 py-2 text-[11.5px] backdrop-blur-sm"
        role="alert"
      >
        <svg
          class="h-3.5 w-3.5 flex-none"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            d="M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20.3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"
          />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>
        <span class="flex-1">송출 연결에 실패해 시청자에게 방송이 나가지 않고 있어요.</span>
        <button
          type="button"
          class="text-on-dark flex-none rounded-full border border-white/25 px-2.5 py-1 text-[11px] font-medium transition-colors hover:bg-white/10 motion-reduce:transition-none"
          @click="retryBroadcast"
        >
          다시 시도
        </button>
      </div>
    </div>

    <!-- 카메라·마이크 토글 -->
    <div class="flex gap-2">
      <button
        type="button"
        class="border-line flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border px-3 py-2 text-[13px] font-medium transition-colors disabled:opacity-50 motion-reduce:transition-none"
        :class="cameraOn ? 'text-ink bg-surface' : 'text-faint bg-line/40'"
        :aria-pressed="cameraOn"
        :disabled="status !== 'ready'"
        @click="toggleCamera"
      >
        <svg
          class="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M23 7l-6 4 6 4V7Z" />
          <rect x="1" y="5.5" width="15" height="13" rx="2.5" />
        </svg>
        카메라 {{ cameraOn ? '켜짐' : '꺼짐' }}
      </button>
      <button
        type="button"
        class="border-line flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border px-3 py-2 text-[13px] font-medium transition-colors disabled:opacity-50 motion-reduce:transition-none"
        :class="micOn ? 'text-ink bg-surface' : 'text-faint bg-line/40'"
        :aria-pressed="micOn"
        :disabled="status !== 'ready'"
        @click="toggleMic"
      >
        <svg
          class="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect x="9" y="2.5" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
        마이크 {{ micOn ? '켜짐' : '꺼짐' }}
      </button>
    </div>
  </div>
</template>
