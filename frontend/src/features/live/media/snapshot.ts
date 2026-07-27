// 낙찰 스냅샷 트리거 (S15P11A704-214, LIVE-06) — 낙찰 확정 순간의 라이브 프레임 캡처 + 서버 저장 연계.
//
// 인수조건(FE2-jira-backlog #350): 낙찰 확정 시점 프레임 캡처 → POST /rooms/{id}/live/snapshot 연계.
//   **트리거만 담당**한다 — 캡처 이미지의 거래 기록 첨부·결과 화면 표시는 결과(FE1 result) 소관이다.
//
// 트리거 지점: auctionStatus가 'SETTLED'로 전이되는 순간(= AUCTION_SETTLED, handlers.ts handleAuctionSettled).
//   유찰(NO_SALE)·취소(CANCELED)는 낙찰이 아니므로 캡처하지 않는다.
//
// 캡처 소스: **판매자 송출(PublisherPreview)의 로컬 <video>**에 붙인다. 낙찰 순간 항상 존재하는
//   단일 권위 프레임이라, 시청자 N명이 각자 올리는 중복 업로드를 피한다. 시청자 뷰(LiveStage)엔 붙이지 않는다
//   — "판매자 컴포넌트에만 배선"이 곧 역할 가드다(별도 role 플래그가 필요 없다).

import { watch } from 'vue'
import { useLiveStore } from '@/stores/live'
import { uploadLiveSnapshot } from './api'

/** 낙찰 확정으로 보는 상태 문자열 — 유찰·취소와 구분한다(핸들러 handleAuctionSettled 기준). */
const SETTLED_STATUS = 'SETTLED'

// 방당 1회 — 이미 스냅샷을 올린 roomId. **모듈 스코프**라 PublisherPreview 언마운트·재마운트에도 살아남는다
// (컴포저블 클로저 변수로 두면 재마운트 때 초기화돼 같은 방에 중복 업로드될 수 있다, 리뷰 3).
const uploadedRooms = new Set<number>()

/**
 * `<video>`의 현재 프레임을 JPEG Blob으로 캡처한다.
 * 프레임이 아직 없거나(readyState/크기 0), canvas가 교차 오리진 스트림으로 오염돼 export가 막히면 null을 준다 —
 * 트리거만 담당하므로 캡처 실패는 예외로 올리지 않고 조용히 건너뛴다.
 */
export async function captureVideoFrame(
  video: HTMLVideoElement | null,
  quality = 0.85,
): Promise<Blob | null> {
  // HAVE_CURRENT_DATA(2) 미만이면 그릴 프레임이 없다. 크기 0도 방어(스트림 붙기 전).
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null

  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  try {
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  } catch {
    return null // 교차 오리진 등으로 draw 불가
  }

  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality)
    } catch {
      resolve(null) // 오염된 canvas는 toBlob이 SecurityError를 던진다 — 방어
    }
  })
}

/**
 * 낙찰 확정(auctionStatus → 'SETTLED') 시점에 라이브 프레임을 **방당 1회** 캡처해 서버에 올린다 (LIVE-06).
 * 판매자 송출 컴포넌트(PublisherPreview)의 setup에서 로컬 video 접근자를 넘겨 호출한다.
 *
 * @param getVideo    캡처 대상 <video>를 반환하는 접근자(마운트 이후 videoRef 값)
 * @param canCapture  지금 유효한 프레임을 캡처할 수 있는지(카메라 ON·프리뷰 준비됨). 기본 true.
 */
export function useAuctionSnapshot(
  getVideo: () => HTMLVideoElement | null,
  canCapture: () => boolean = () => true,
): void {
  const live = useLiveStore()

  watch(
    () => live.auctionStatus,
    async (status, prev) => {
      if (status !== SETTLED_STATUS) return
      // '낙찰의 순간'에만 반응한다. connect()가 joinRoom()→$reset()으로 먼저 'WAITING'을 만든 뒤
      // WS-03 스냅샷(applySnapshot)이 'SETTLED'를 넣는 정산-후-재진입 경로는 prev가 'WAITING'이다 —
      // 정상 낙찰은 LIVE/SETTLING에서 넘어오므로(대기 중 종료는 NO_SALE·CANCELED) 이 한 줄로 갈린다(리뷰 1).
      if (prev === 'WAITING') return
      const roomId = live.roomId
      if (roomId === null || uploadedRooms.has(roomId)) return
      // 카메라 OFF면 publishVideo(false)라도 트랙은 살아 검은 프레임이 흐른다(readyState·크기 그대로).
      // captureVideoFrame으로는 못 걸러 검은 JPEG이 올라가므로, 캡처 가능 여부를 호출부가 판정해 넘긴다(리뷰 2).
      if (!canCapture()) return
      uploadedRooms.add(roomId) // 커밋 지점 — 이후 재전이·재진입에 재반응하지 않게 선점

      const frame = await captureVideoFrame(getVideo())
      if (!frame) return // 준비 지연 등으로 프레임이 비면 조용히 넘긴다(트리거만 담당)

      try {
        await uploadLiveSnapshot(roomId, frame)
      } catch (error) {
        console.warn('[live/media] 낙찰 스냅샷 업로드 실패:', error)
      }
    },
  )
}
