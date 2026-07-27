<script setup lang="ts">
// WebRTC 라이브 스테이지 (S15P11A704-210) — LiveLayout #video 슬롯을 채우는 시청자 수신 뷰 (LIVE-01).
//
// 실 모드: 209의 subscriber 토큰으로 OpenVidu 세션에 연결해 판매자(1:N) 스트림을 <video>에 바인딩한다.
// 목 모드: OpenVidu 서버가 없으므로 연결하지 않고 플레이스홀더만 보여준다(현재 데모 경로).
// 슬롯 부모(스테이지)를 100% 채우고 자체 크기·위치는 잡지 않는다(docs/03 §4, docs/02). 스테이지는 다크라 on-dark 토큰만.
//
// 네트워크 대응 (LIVE-04, S15P11A704-213): 자동 재연결(reconnecting/reconnected/sessionDisconnected) 상태 처리 +
// 네트워크 품질(networkQualityLevelChanged) 배지. 시청자 측 해상도는 WebRTC/SFU가 대역폭에 맞춰 자동 조절한다.
//
// ⚠️ OpenVidu 서버가 아직 없어 실 연결은 미검증이다 — 실 모드 경로는 BE·미디어 서버 준비 후 검증한다.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
// 값(OpenVidu)은 connect()에서 동적 import한다 — SDK가 ~200KB라 목 모드 번들에 딸려 들어가지 않게(208과 같은 패턴).
// 타입만 정적 import(런타임 코드 아님).
import type {
  OpenVidu,
  Session,
  StreamEvent,
  SessionDisconnectedEvent,
  NetworkQualityLevelChangedEvent,
} from 'openvidu-browser'
import { isMockApi } from '@/shared/api/mock'
import { issueSubscriberToken } from './api'

const props = defineProps<{ roomId: number }>()

type StageStatus = 'connecting' | 'live' | 'reconnecting' | 'no-publisher' | 'error' | 'mock'
const status = ref<StageStatus>('connecting')
// 네트워크 품질 저하(LIVE-04) — networkQualityLevelChanged로 갱신, 라이브 중 배지로 표시
const networkUnstable = ref(false)

const videoRef = ref<HTMLVideoElement | null>(null)
// SDK 객체는 반응형이 아니다(스트림 핸들·소켓을 품고 있어 reactive로 감싸면 안 된다)
let ov: OpenVidu | null = null
let session: Session | null = null
// 스트림 수신 여부 — 재연결 복귀 지점 판정 + 남길 프레임 유무로 오버레이/배지를 가른다(반응형, 리뷰 5)
const hasStream = ref(false)
// 언마운트 여부 — await 사이 화면을 나가면 이후 만들어진 세션을 정리 못 하는 누수를 막는다(리뷰 1)
let disposed = false

const overlayText = computed(() => {
  switch (status.value) {
    case 'connecting':
      return '영상에 연결 중…'
    case 'no-publisher':
      return '판매자가 아직 송출을 시작하지 않았어요'
    case 'error':
      return '영상 연결에 실패했어요'
    case 'reconnecting':
      // 남길 프레임이 없을 때만 이 오버레이가 뜬다 — 프레임 유지 시엔 상단 배지로 처리(리뷰 5)
      return '네트워크가 불안정해요 — 재연결 중…'
    case 'mock':
      return '목 모드 — 실 미디어 서버 연결 시 영상이 표시돼요'
    default:
      return ''
  }
})

async function connect(): Promise<void> {
  session?.disconnect() // 재시도 시 직전 세션(실패 세션의 핸들러 포함)을 정리한다(리뷰 1)
  session = null
  hasStream.value = false
  networkUnstable.value = false
  status.value = 'connecting'
  try {
    const { token } = await issueSubscriberToken(props.roomId)
    if (disposed) return
    const { OpenVidu } = await import('openvidu-browser')
    if (disposed) return
    ov = new OpenVidu()
    session = ov.initSession()

    session.on('streamCreated', (event) => {
      // 판매자 스트림 수신 → 내가 제어하는 <video>에 붙인다(스타일·object-fit 통제 위해 addVideoElement 방식)
      const subscriber = session!.subscribe((event as StreamEvent).stream, undefined)
      if (videoRef.value) subscriber.addVideoElement(videoRef.value)
      hasStream.value = true
      status.value = 'live'
    })
    session.on('streamDestroyed', (event) => {
      // 내 회선 끊김으로 인한 소멸은 재연결 경로다 — 상태·hasStream을 유지한다(reconnecting을 덮지 않게, 리뷰 4)
      if ((event as StreamEvent).reason === 'networkDisconnect') return
      hasStream.value = false
      status.value = 'no-publisher'
    })

    // ── 네트워크 대응 (LIVE-04) ──
    // 일시 끊김: SDK가 자동 재연결한다. 마지막 프레임을 남긴 채 '재연결 중' 배지만 띄운다.
    session.on('reconnecting', () => {
      status.value = 'reconnecting'
    })
    session.on('reconnected', () => {
      networkUnstable.value = false
      status.value = hasStream.value ? 'live' : 'no-publisher'
    })
    // 자동 재연결이 최종 실패(networkDisconnect)하면 에러로. 우리가 끊은 정상 종료는 무시한다.
    session.on('sessionDisconnected', (event) => {
      if (!disposed && (event as SessionDisconnectedEvent).reason === 'networkDisconnect') {
        status.value = 'error'
      }
    })
    // 네트워크 품질 저하 표시(해상도는 WebRTC/SFU가 자동 조절). 레벨 1~4 중 2 이하를 불안정으로 본다.
    // 이벤트는 커넥션별로 발화한다 — 내 커넥션만 본다(판매자/타 커넥션 품질이 내 배지로 뜨지 않게, 리뷰 2).
    // ⚠️ networkQualityLevelChanged는 OpenVidu PRO·ENTERPRISE 전용이다(설정 토글 아님). CE 서버면 영원히 발화하지
    //    않아 이 배지 경로는 no-op이 된다(리스너만 등록, 무해). 에디션 확정 후 CE면 배지를 접거나 getStats() 대안을
    //    별도 티켓으로 잡는다 — 레포에 에디션 근거가 아직 없다(리뷰 3).
    session.on('networkQualityLevelChanged', (event) => {
      const e = event as NetworkQualityLevelChangedEvent
      if (e.connection.connectionId !== session?.connection?.connectionId) return
      networkUnstable.value = e.newValue <= 2
    })

    session.on('exception', (exception) => {
      console.warn('[live/media] OpenVidu 예외:', exception)
    })

    await session.connect(token)
    // await 사이 언마운트됐으면 방금 연결된 세션을 끊는다 — 아무도 안 끊는 누수 경로 차단(리뷰 1)
    if (disposed) {
      session.disconnect()
      session = null
      return
    }
    // 연결됐지만 아직 스트림이 없으면 판매자가 송출 전이다
    if (status.value === 'connecting') status.value = 'no-publisher'
  } catch (error) {
    console.warn('[live/media] 영상 연결 실패:', error)
    if (!disposed) status.value = 'error'
  }
}

function start(): void {
  if (isMockApi()) {
    status.value = 'mock' // 미디어 서버 없음 — 플레이스홀더만
    return
  }
  void connect()
}

onMounted(start)

// 방이 바뀌면(vue-router가 컴포넌트 재사용) 이전 세션을 끊고 새 방으로 재연결한다(리뷰 2)
watch(
  () => props.roomId,
  () => start(),
)

onUnmounted(() => {
  disposed = true
  session?.disconnect()
  session = null
  ov = null
})
</script>

<template>
  <div class="relative h-full w-full overflow-hidden">
    <!-- 실 스트림 — 재연결 중이라도 남길 프레임이 있을 때만 유지한다(없으면 오버레이로, 리뷰 5) -->
    <video
      v-show="status === 'live' || (status === 'reconnecting' && hasStream)"
      ref="videoRef"
      class="h-full w-full object-cover"
      autoplay
      playsinline
    ></video>

    <!-- 재연결 중(프레임 유지 시)·네트워크 불안정 배지 -->
    <!-- 타이머 칩(LiveLayout top-4, z-[6], FE1 소유)과 겹치지 않게 그 아래로 내린다(리뷰 1) -->
    <!-- 빨강은 팔레트상 '라이브·입찰' 기능색이라 경고엔 안 쓴다 — 중립 경고 아이콘 사용(리뷰 6) -->
    <div
      v-if="(status === 'reconnecting' && hasStream) || (networkUnstable && status === 'live')"
      class="text-on-dark bg-ink/80 absolute top-16 left-1/2 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] backdrop-blur-md"
      role="status"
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
      <span class="truncate">
        {{
          status === 'reconnecting' ? '네트워크가 불안정해요 — 재연결 중…' : '네트워크가 불안정해요'
        }}
      </span>
    </div>

    <!-- 비-라이브 상태 오버레이 (스테이지 다크 위). 재연결이라도 남길 프레임이 없으면 여기서 안내한다(리뷰 5) -->
    <div
      v-if="status !== 'live' && !(status === 'reconnecting' && hasStream)"
      class="text-on-dark-dim absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center"
      role="status"
    >
      <svg
        class="h-9 w-9 opacity-70"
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
      <p class="text-[13px]">{{ overlayText }}</p>
      <button
        v-if="status === 'error'"
        type="button"
        class="text-on-dark rounded-full border border-white/20 px-4 py-1.5 text-[12px] font-medium transition-colors hover:bg-white/10 motion-reduce:transition-none"
        @click="connect"
      >
        다시 시도
      </button>
    </div>
  </div>
</template>
