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
 * 낙찰 확정(auctionStatus → 'SETTLED') 시점에 라이브 프레임을 **1회** 캡처해 서버에 올린다 (LIVE-06).
 * 판매자 송출 컴포넌트(PublisherPreview)의 setup에서 로컬 video 접근자를 넘겨 호출한다.
 *
 * @param getVideo 캡처 대상 <video>를 반환하는 접근자(마운트 시점 이후 videoRef 값)
 */
export function useAuctionSnapshot(getVideo: () => HTMLVideoElement | null): void {
  const live = useLiveStore()
  // 한 번만 — 재정산·재구독으로 SETTLED가 다시 세팅돼도 재업로드하지 않는다(중복 스냅샷 방지).
  let captured = false

  // immediate 없음: 이미 SETTLED인 상태로 뒤늦게 마운트(정산 후 콘솔 재진입)됐을 땐 캡처하지 않고,
  // 라이브 중 SETTLED로 넘어가는 '낙찰의 순간'에만 반응한다.
  watch(
    () => live.auctionStatus,
    async (status) => {
      if (status !== SETTLED_STATUS || captured) return
      const roomId = live.roomId
      if (roomId === null) return
      captured = true // 캡처 결과와 무관하게 트리거는 소진 — 재전이에 재반응하지 않게 선점

      const frame = await captureVideoFrame(getVideo())
      if (!frame) return // 프레임 없음(카메라 꺼짐 등) — 트리거만 담당, 실패는 조용히 넘긴다

      try {
        await uploadLiveSnapshot(roomId, frame)
      } catch (error) {
        console.warn('[live/media] 낙찰 스냅샷 업로드 실패:', error)
      }
    },
  )
}
