<script setup lang="ts">
// WebRTC 라이브 스테이지 (S15P11A704-210) — LiveLayout #video 슬롯을 채우는 시청자 수신 뷰 (LIVE-01).
//
// 실 모드: 209의 subscriber 토큰으로 OpenVidu 세션에 연결해 판매자(1:N) 스트림을 <video>에 바인딩한다.
// 목 모드: OpenVidu 서버가 없으므로 연결하지 않고 플레이스홀더만 보여준다(현재 데모 경로).
// 슬롯 부모(스테이지)를 100% 채우고 자체 크기·위치는 잡지 않는다(docs/03 §4, docs/02). 스테이지는 다크라 on-dark 토큰만.
//
// 네트워크 대응 (LIVE-04, S15P11A704-213): 자동 재연결(reconnecting/reconnected/sessionDisconnected) 상태 처리.
// 시청자 측 해상도는 WebRTC/SFU가 대역폭에 맞춰 자동 조절한다.
//
// 네트워크 품질 배지(networkQualityLevelChanged)는 제거했다(S15P11A704-359) — 그 이벤트는 OpenVidu
// PRO·ENTERPRISE 전용이라, 미디어 서버를 CE로 확정(S15P11A704-339, docs/01)한 이상 CE에선 영원히 발화하지 않는
// 죽은 경로였다. 대역폭 대응은 WebRTC/SFU 자동 조절에 맡긴다(필요 시 getStats() 자체 판정은 별도 티켓).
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
  Subscriber,
} from 'openvidu-browser'
import { isMockApi } from '@/shared/api/mock'
import { issueSubscriberToken } from './api'

const props = defineProps<{
  roomId: number
  /**
   * 전체화면 대상 — 프레임(LiveLayout)이 `#video` 슬롯 프롭으로 내주는 스테이지 컨테이너
   * (S15P11A704-433). 자세한 배경은 아래 toggleFullscreen 위 주석. 없으면 자기 루트를 쓴다.
   */
  fullscreenTarget?: HTMLElement | null
}>()

// 'no-publisher'와 'stream-ended'는 둘 다 "영상이 없다"지만 사용자에게 뜻이 반대다(S15P11A704-426) —
// 전자는 아직 시작 전(기다리면 시작된다), 후자는 보던 방송이 사라짐(다시 이어질 수 있다).
// 한 상태로 뭉쳐 두면 방금까지 보던 방송이 끊겼는데 "아직 시작 안 함"으로 안내돼,
// 계속 기다려야 할지 나가야 할지 판단할 근거가 없어진다.
type StageStatus =
  'connecting' | 'live' | 'reconnecting' | 'no-publisher' | 'stream-ended' | 'error' | 'mock'
const status = ref<StageStatus>('connecting')

const videoRef = ref<HTMLVideoElement | null>(null)
// SDK 객체는 반응형이 아니다(스트림 핸들·소켓을 품고 있어 reactive로 감싸면 안 된다)
let ov: OpenVidu | null = null
let session: Session | null = null
// 구독 중인 판매자 스트림 — 저대역폭 토글이 영상 트랙만 켜고 끌 수 있게 참조를 보관한다(S15P11A704-378).
let subscriber: Subscriber | null = null
// 스트림 수신 여부 — 재연결 복귀 지점 판정 + 남길 프레임 유무로 오버레이/배지를 가른다(반응형, 리뷰 5)
const hasStream = ref(false)
// "지금 받고 있나"(hasStream)와 "받은 적 있나"(everHadStream)는 다르다 — 재연결 복귀 문구는 후자로 갈라야 한다.
// 정상 종료로 hasStream이 내려간 뒤 별개의 재연결 사이클이 돌면, hasStream만으로는 "받은 적 없음"과
// 구분되지 않아 중단 안내가 '아직 시작 안 함'으로 되돌아간다(!134 리뷰 1). 세션 단위 값이라 connect()에서 함께 내린다.
const everHadStream = ref(false)
// 언마운트 여부 — await 사이 화면을 나가면 이후 만들어진 세션을 정리 못 하는 누수를 막는다(리뷰 1)
let disposed = false

// 자동재생 정책 대응 (S15P11A704-421) — 오디오가 있는 원격 스트림은 사용자 제스처 없이 자동재생이 차단된다.
// 초기엔 muted로 재생을 보장(검은 화면·무음 방지)하고, 사용자가 「소리 켜기」로 음소거를 푼다(제스처 컨텍스트).
const muted = ref(true)

// LIVE-04 저대역폭 대응 — 수동 1단계(S15P11A704-378). 영상 트랙만 내려(subscribeToVideo(false)) 대역폭을 확보하고
// 오디오는 유지한다. 자동 감지(networkQualityLevelChanged)는 OpenVidu CE 미지원(S15P11A704-359)이라 우선 수동 토글로 시작한다.
const videoEnabled = ref(true)
// 토글은 볼 게 있을 때만 노출한다 — 실 라이브(프레임 유지 재연결 포함) 또는 목 데모(플레이스홀더 전환).
const canToggle = computed(
  () =>
    status.value === 'live' ||
    status.value === 'mock' ||
    (status.value === 'reconnecting' && hasStream.value),
)
const showAudioOnly = computed(() => !videoEnabled.value && canToggle.value)

// 음소거 토글 (S15P11A704-423) — 첫 클릭은 자동재생 정책상의 「소리 켜기」 제스처를 겸한다(S15P11A704-421).
// 421에선 한 방향(켜면 끝)이라 다시 줄일 방법이 시스템 볼륨뿐이었다.
function toggleMute(): void {
  muted.value = !muted.value
  if (videoRef.value) videoRef.value.muted = muted.value
}

// 오디오 컨트롤은 실제로 소리가 있을 때만 — 스트림이 붙어 <video>가 살아 있는 동안(목 모드는 소리가 없다).
const canControlAudio = computed(() => hasStream.value)

// 전체화면 (S15P11A704-423) — 데스크톱에서 스테이지가 344px 레일 옆 좁은 영역에 갇혀 몰입 시청이 안 되는 문제.
//
// 대상은 **프레임이 내준 컨테이너**다 (S15P11A704-433 합의). 예전엔 이 컴포넌트의 루트였는데,
// 그러면 상단 타이머 칩·prodbar(프레임이 그리는 형제 요소)가 따라오지 않아 남은 시간이 안 보였다 — BID-05 핵심 정보다.
// 그렇다고 `closest()`로 프레임 DOM을 찾아 올라가면 남의 구조를 가정하는 건 마찬가지라,
// `LiveLayout`이 `#video` 슬롯 프롭으로 대상을 건네고 여기서 받기만 한다. 방향이 한쪽이라 결합이 명시적이다.
// 안 넘어오면(단독 마운트·테스트) 종전대로 자기 루트를 쓴다.
const stageRef = ref<HTMLElement | null>(null)
/** 실제 전체화면 대상 — 프레임이 준 것 우선, 없으면 자기 루트 */
const fullscreenEl = computed<HTMLElement | null>(() => props.fullscreenTarget ?? stageRef.value)
const isFullscreen = ref(false)

// iPhone Safari엔 Element.requestFullscreen이 없다(iPadOS엔 있다). 옵셔널 호출이라 예외도 안 나고
// catch도 안 타서 버튼이 조용히 무반응이 된다 — 웹모바일이 주 환경이라 아예 감춘다(!136 리뷰 1).
// 표준 feature-detect이며 allowfullscreen 없는 iframe에서도 false다. 런타임에 바뀌지 않으므로 반응형이 아니다.
const canFullscreen = document.fullscreenEnabled === true

/**
 * iPhone Safari 폴백 (S15P11A704-441).
 *
 * iPhone Safari는 표준 API가 없는 대신 `<video>`에 비표준 `webkitEnterFullscreen()`만 준다(타입 선언에 없다).
 * 그래서 위 가드만 두면 **iPhone에는 전체화면이 아예 없다** — 웹모바일이 주 환경이고 시연도 QR 입장이라
 * 심사위원이 폰으로 본다. 상품 실물을 크게 보는 것이 이 서비스의 핵심 가치라 폴백을 둔다.
 *
 * ⚠️ 대상이 스테이지가 아니라 `<video>`라 **네이티브 플레이어가 화면을 통째로 대체한다** — 남은 시간·입찰
 * 패널·채팅·우리 컨트롤이 전부 사라진다. 표준 경로와 뜻이 다르다는 것을 알고 두는 것이다:
 *  - 사용자가 명시적으로 누른 결과이고, 네이티브 「완료」 한 번으로 되돌아온다
 *  - 마감이 임박한 상태에서 오래 머물면 입찰을 놓칠 수 있다. 그 판단은 사용자에게 맡긴다 —
 *    타이머를 대신 띄워 줄 방법이 없다(네이티브 플레이어 위에 우리 DOM을 올릴 수 없다)
 *
 * `webkitSupportsFullscreen`은 메타데이터 로드 후에야 true가 되므로 setup에서 못 읽는다 — `loadedmetadata`에서 본다.
 */
type WebkitVideo = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void
  webkitSupportsFullscreen?: boolean
}
const canWebkitFullscreen = ref(false)
function syncWebkitFullscreenSupport(): void {
  const v = videoRef.value as WebkitVideo | null
  canWebkitFullscreen.value = typeof v?.webkitEnterFullscreen === 'function'
}

// 폴백 버튼 노출 조건이 표준보다 좁다 — 숨은(`v-show=false`) 엘리먼트는 전체화면에 들어가지 못하므로
// 오디오-온리(영상 끔)나 스트림 부재 상태에서는 감춘다. 눌러도 무반응인 버튼을 안 만드는 것이 !136 리뷰 1의 요지다.
const fullscreenAvailable = computed(
  () => canFullscreen || (canWebkitFullscreen.value && videoEnabled.value && hasStream.value),
)

async function toggleFullscreen(): Promise<void> {
  try {
    // document.fullscreenElement가 아니라 내 상태로 판정한다 — 전자는 "아무 요소가 전체화면이면"이라,
    // 프레임이 전체화면을 담당하게 되면 라벨은 「전체화면」인데 남의 전체화면을 끄게 된다(!136 리뷰 2).
    if (isFullscreen.value) await document.exitFullscreen()
    // 표준 경로 — 대상은 프레임이 내준 컨테이너다(433). 타이머 칩·prodbar가 함께 들어간다.
    else if (canFullscreen) await fullscreenEl.value?.requestFullscreen?.()
    // iOS 폴백(441) — 대상이 <video>라 프레임이 내준 컨테이너를 쓸 수 없다. 종료는 네이티브 플레이어의
    // 「완료」가 맡는다(우리 UI가 안 보이므로 라벨 상태를 추적하지 않는다).
    else (videoRef.value as WebkitVideo | null)?.webkitEnterFullscreen?.()
  } catch (error) {
    // 브라우저가 거부할 수 있다(권한·제스처 컨텍스트). 상태는 fullscreenchange가 잡으므로 여기선 흘린다.
    console.warn('[live/media] 전체화면 전환 실패:', error)
  }
}

// 브라우저 UI(ESC·F11)로도 빠져나올 수 있어 상태는 이벤트로만 따라간다 — 클릭 시점에 뒤집지 않는다.
function syncFullscreen(): void {
  isFullscreen.value = document.fullscreenElement === fullscreenEl.value
}

function toggleVideo(): void {
  videoEnabled.value = !videoEnabled.value
  // 실 모드는 구독 트랙을 즉시 켜고 끈다. 목 모드는 subscriber가 null이라 시각 상태(플레이스홀더)만 바뀐다.
  // networkDisconnect 재연결 중엔 subscriber가 남아 있어도 스트림이 소멸했을 수 있다(streamDestroyed 조기 반환).
  // 그 subscriber에 호출 시 SDK가 던질 수 있으니 감싼다 — videoEnabled는 이미 뒤집혔고, 다음 재구독에서 재적용된다(리뷰 2).
  try {
    subscriber?.subscribeToVideo(videoEnabled.value)
  } catch (error) {
    console.warn('[live/media] subscribeToVideo 실패(소멸된 구독일 수 있음):', error)
  }
}

const overlayText = computed(() => {
  switch (status.value) {
    case 'connecting':
      return '영상에 연결 중…'
    case 'no-publisher':
      return '판매자가 아직 송출을 시작하지 않았어요'
    case 'stream-ended':
      // 재송출되면 streamCreated가 다시 와서 자동 복귀한다 — 기다려도 된다는 근거를 문구에 담는다.
      // 'reconnecting'과 같은 'A — B' 패턴을 따른다(오버레이는 한 줄 렌더).
      return '판매자 송출이 중단됐어요 — 다시 시작되면 이어서 보여드려요'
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
  subscriber = null
  hasStream.value = false
  everHadStream.value = false // 새 세션(첫 입장·방 전환·수동 재시도)은 아직 받은 적 없음으로 시작
  muted.value = true // 새 연결은 자동재생 정책이 다시 적용되므로 음소거로 시작(S15P11A704-421)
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
      subscriber = session!.subscribe((event as StreamEvent).stream, undefined)
      if (videoRef.value) subscriber.addVideoElement(videoRef.value)
      // 껐던 상태(재연결 재구독 등)면 새 구독에도 오디오만 유지한다(S15P11A704-378)
      subscriber.subscribeToVideo(videoEnabled.value)
      hasStream.value = true
      everHadStream.value = true
      // status='live'는 <video>의 playing 이벤트가 세운다(S15P11A704-421) — 스트림 수신과 실제 재생 시작은
      // 다르다. 검은/멈춘 화면에 LIVE로 표시되지 않도록 재생 대기(connecting)로 두고, playing이 live로 올린다.
      // 그전(connecting+hasStream)엔 video를 띄우되 「영상에 연결 중」 오버레이로 덮는다. 두 예외:
      //  (a) 재연결 흐름은 reconnecting/reconnected가 관리하므로 건드리지 않는다.
      //  (b) 영상 끈 오디오-온리(videoEnabled=false)는 <video>가 숨겨져 playing이 안 오니 스트림 도착 즉시 live로
      //      올린다 — 안 그러면 connecting에 갇혀 「영상 켜기」 토글이 사라져 복구가 불가능하다(리뷰 2).
      if (status.value === 'reconnecting') return
      status.value = videoEnabled.value ? 'connecting' : 'live'
    })
    session.on('streamDestroyed', (event) => {
      // 내 회선 끊김으로 인한 소멸은 재연결 경로다 — 상태·hasStream을 유지한다(reconnecting을 덮지 않게, 리뷰 4)
      if ((event as StreamEvent).reason === 'networkDisconnect') return
      subscriber = null
      hasStream.value = false
      // 여기 오는 건 "받다가 소멸"뿐이다(판매자 unpublish·이탈, 서버측 종료) — 송출 전이 아니다(S15P11A704-426).
      status.value = 'stream-ended'
    })

    // ── 네트워크 대응 (LIVE-04) ──
    // 일시 끊김: SDK가 자동 재연결한다. 마지막 프레임을 남긴 채 '재연결 중' 배지만 띄운다.
    session.on('reconnecting', () => {
      status.value = 'reconnecting'
    })
    session.on('reconnected', () => {
      // 재연결은 SDK가 마지막 프레임을 유지한 채 복구하므로 playing이 재발화하지 않을 수 있다 —
      // 재생 게이트(S15P11A704-421)를 의도적으로 우회하고 hasStream 기준으로 즉시 복귀한다(리뷰 3).
      // 프레임이 없을 때 무엇으로 복귀하느냐는 hasStream으로 못 가른다 — 위 reconnecting이 status를 무조건
      // 덮으므로 직전의 'stream-ended'가 이미 지워져 있고, "정상 종료 → 별개의 재연결"과 "받은 적 없는 방의
      // 재연결"이 둘 다 !hasStream으로 보인다. 그래서 everHadStream으로 판정한다(!134 리뷰 1).
      status.value = hasStream.value
        ? 'live'
        : everHadStream.value
          ? 'stream-ended'
          : 'no-publisher'
    })
    // 자동 재연결이 최종 실패(networkDisconnect)하면 에러로. 우리가 끊은 정상 종료는 무시한다.
    session.on('sessionDisconnected', (event) => {
      if (!disposed && (event as SessionDisconnectedEvent).reason === 'networkDisconnect') {
        status.value = 'error'
      }
    })
    // (networkQualityLevelChanged 리스너는 제거 — OpenVidu CE 전용 결정에 따른 죽은 경로 정리, S15P11A704-359)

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
    // 스트림을 아직 못 받았을 때만 '송출 전'이다. connect()는 기존 퍼블리셔의 streamCreated를 동기 emit한 뒤
    // resolve할 수 있어(이미 송출 중인 방 입장), 그 경우 hasStream이 이미 서 있으니 no-publisher로 덮지 않는다(리뷰 1).
    if (!hasStream.value && status.value === 'connecting') status.value = 'no-publisher'
  } catch (error) {
    console.warn('[live/media] 영상 연결 실패:', error)
    if (!disposed) status.value = 'error'
  }
}

// <video>가 실제로 재생을 시작하면 LIVE로 확정한다(S15P11A704-421). 스트림이 붙은 뒤(hasStream)에만 유효하며,
// 재연결 프레임 복귀는 reconnected가 별도로 처리하므로 여기서 재판정하지 않아도 된다.
function onStreamPlaying(): void {
  if (hasStream.value && status.value === 'connecting') status.value = 'live'
}

function start(): void {
  if (isMockApi()) {
    status.value = 'mock' // 미디어 서버 없음 — 플레이스홀더만
    return
  }
  void connect()
}

onMounted(() => {
  document.addEventListener('fullscreenchange', syncFullscreen)
  start()
})

// 방이 바뀌면(vue-router가 컴포넌트 재사용) 이전 세션을 끊고 새 방으로 재연결한다(리뷰 2)
watch(
  () => props.roomId,
  () => start(),
)

onUnmounted(() => {
  document.removeEventListener('fullscreenchange', syncFullscreen)
  disposed = true
  session?.disconnect()
  session = null
  subscriber = null
  ov = null
})
</script>

<template>
  <div ref="stageRef" class="bg-stage relative h-full w-full overflow-hidden">
    <!-- 루트에 ref를 잡는 이유는 전체화면 대상이기 때문이다(S15P11A704-423).
         주석을 루트 밖에 두면 프래그먼트가 되어 루트 엘리먼트를 잡을 수 없으므로 안에 둔다.
         bg-stage를 여기 깐 것도 전체화면용이다 — 전체화면 요소는 부모 배경을 상속하지 않아 흰 배경이 된다. -->
    <!-- 실 스트림 — 재연결 중이라도 남길 프레임이 있을 때만 유지한다(없으면 오버레이로, 리뷰 5).
         저대역폭 토글로 영상을 끄면(videoEnabled=false) 숨기고 아래 오디오-온리 오버레이가 대신 뜬다(S15P11A704-378) -->
    <!-- 스트림이 붙으면(hasStream) connecting 동안에도 화면에 두고(위 오버레이가 덮음) 실제 재생을 기다린다 —
         playing 이벤트가 보이는 <video>에서 확실히 발화해 LIVE로 전환하게 한다(S15P11A704-421).
         muted 초기값은 자동재생 정책 통과용이고, 「소리 켜기」로 푼다. -->
    <video
      v-show="
        videoEnabled &&
        hasStream &&
        (status === 'live' || status === 'connecting' || status === 'reconnecting')
      "
      ref="videoRef"
      class="h-full w-full object-cover"
      :muted="muted"
      autoplay
      playsinline
      @playing="onStreamPlaying"
      @loadedmetadata="syncWebkitFullscreenSupport"
    ></video>

    <!-- 재연결 중(프레임 유지 시) 배지. 프레임이 없으면 아래 오버레이가 안내한다. -->
    <!-- 타이머 칩(LiveLayout top-4, z-[6], FE1 소유)과 겹치지 않게 그 아래로 내린다(리뷰 1) -->
    <!-- 빨강은 팔레트상 '라이브·입찰' 기능색이라 경고엔 안 쓴다 — 중립 경고 아이콘 사용(리뷰 6) -->
    <!-- 영상을 껐어도(videoEnabled=false) 재연결 배지는 띄운다(S15P11A704-378 리뷰 1) — networkDisconnect면
         오디오도 끊기는 중이라, 오디오-온리 오버레이의 "소리는 계속 들려요"만 남으면 오해를 준다. 배경 없는
         오버레이라 배지와 겹치지 않는다. -->
    <!-- 중앙 정렬을 버리고 좌측으로 붙인 이유(S15P11A704-423): 시청 컨트롤이 같은 top-16 행으로 내려와
         중앙 정렬이면 좁은 화면에서 컨트롤 아래로 파고든다. 배지는 재연결 중에만 뜨고 컨트롤은 그때도
         살아 있어야 하므로(378 리뷰 1) 둘이 공존한다 — 가로를 나눠 갖는다. max-w는 컨트롤 폭 확보용. -->
    <div
      v-if="status === 'reconnecting' && hasStream"
      class="text-on-dark bg-ink/80 absolute top-16 left-4 flex max-w-[calc(100%-10rem)] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] backdrop-blur-md"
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
      <span class="truncate">네트워크가 불안정해요 — 재연결 중…</span>
    </div>

    <!-- 비-라이브 상태 오버레이 (스테이지 다크 위). 재연결이라도 남길 프레임이 없으면 여기서 안내한다(리뷰 5).
         영상 끔(showAudioOnly) 상태면 아래 오디오-온리 오버레이가 대신 담당하므로 비운다 -->
    <div
      v-if="!showAudioOnly && status !== 'live' && !(status === 'reconnecting' && hasStream)"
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

    <!-- 오디오-온리 상태 (S15P11A704-378) — 저대역폭 토글로 영상을 껐을 때. 소리는 계속 나온다.
         레드는 라이브·입찰 기능색이라 안 쓰고 중립 on-dark 톤(규칙 1) -->
    <div
      v-if="showAudioOnly"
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
        aria-hidden="true"
      >
        <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
        <path
          d="M21 19a2 2 0 0 1-2 2h-1a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h3zM3 19a2 2 0 0 0 2 2h1a1 1 0 0 0 1-1v-3a1 1 0 0 0-1-1H3z"
        />
      </svg>
      <p class="text-[13px]">오디오만 재생 중이에요 — 소리는 계속 들려요</p>
    </div>

    <!-- 시청 컨트롤 (S15P11A704-423) — 저대역폭·음소거·전체화면을 우상단 한 묶음으로 모은다.
         하단(right-4 bottom-4)에 두면 프레임의 prodbar(inset-x-0 bottom-0 z-[6], FE1)가 덮는다 —
         그쪽은 pointer-events를 풀지 않아 클릭까지 막히고, 모바일에선 prodbar가 상시 노출이라 상시 불가다.

         top-4가 아니라 top-16인 이유: 타이머 칩(top-4 left-1/2 z-[6], FE1)이 중앙 정렬 + whitespace-nowrap이라
         좁은 화면에서 폭이 줄지 않아 우측 컨트롤과 겹친다. 칩이 z-[6]이라 겹치면 컨트롤이 덮여, prodbar에서
         고친 것과 같은 모양이 위쪽에서 재현된다(!136 리뷰 3). 위 재연결 배지가 같은 이유로 이미 top-16을 쓴다.
         가로로 늘리지 않고 세로로 쌓는 것도 그 폭 경쟁을 만들지 않기 위해서다. -->
    <div
      v-if="canToggle || canControlAudio"
      class="absolute top-16 right-4 z-[5] flex flex-col items-end gap-2"
    >
      <!-- 저대역폭 토글 (S15P11A704-378, LIVE-04) — 볼 게 있을 때만. 영상만 끄고 오디오는 유지한다. -->
      <button
        v-if="canToggle"
        type="button"
        class="text-on-dark bg-ink/70 hover:bg-ink/85 flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-[12px] font-medium backdrop-blur-md transition-colors motion-reduce:transition-none"
        :aria-pressed="!videoEnabled"
        @click="toggleVideo"
      >
        {{ videoEnabled ? '영상 끄기 · 소리만' : '영상 켜기' }}
      </button>

      <div class="flex items-center gap-2">
        <!-- 음소거 토글 — 음소거 상태에선 자동재생 정책상의 「소리 켜기」 제스처라 라벨을 글자로 노출해
             눈에 걸리게 한다(S15P11A704-421의 의도 유지). 소리가 켜진 뒤엔 아이콘만 남겨 폭을 줄인다.
             레드는 라이브·입찰 기능색이라 중립 on-dark 톤(규칙 1). -->
        <button
          v-if="canControlAudio"
          type="button"
          class="text-on-dark bg-ink/70 hover:bg-ink/85 flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-[12px] font-medium backdrop-blur-md transition-colors motion-reduce:transition-none"
          :aria-label="muted ? '소리 켜기' : '음소거'"
          :title="muted ? '소리 켜기' : '음소거'"
          @click="toggleMute"
        >
          <svg
            class="h-3.5 w-3.5 flex-none"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M11 5 6 9H2v6h4l5 4V5Z" />
            <template v-if="muted">
              <path d="M23 9l-6 6M17 9l6 6" />
            </template>
            <template v-else>
              <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
            </template>
          </svg>
          <template v-if="muted">소리 켜기</template>
        </button>

        <!-- 전체화면 — 데스크톱에서 스테이지가 344px 레일 옆 좁은 영역에 갇히는 문제(S15P11A704-423).
             상태는 fullscreenchange로만 따라가므로 ESC·F11로 빠져나와도 라벨이 어긋나지 않는다. -->
        <button
          v-if="canToggle && fullscreenAvailable"
          type="button"
          class="text-on-dark bg-ink/70 hover:bg-ink/85 flex items-center justify-center rounded-full border border-white/20 p-1.5 backdrop-blur-md transition-colors motion-reduce:transition-none"
          :aria-label="isFullscreen ? '전체화면 종료' : '전체화면'"
          :title="isFullscreen ? '전체화면 종료' : '전체화면'"
          @click="toggleFullscreen"
        >
          <svg
            class="h-3.5 w-3.5 flex-none"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <template v-if="isFullscreen">
              <path d="M9 3H5a2 2 0 0 0-2 2v4M15 3h4a2 2 0 0 1 2 2v4" />
              <path d="M9 21H5a2 2 0 0 1-2-2v-4M15 21h4a2 2 0 0 0 2-2v-4" />
            </template>
            <template v-else>
              <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3" />
              <path d="M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" />
            </template>
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>
