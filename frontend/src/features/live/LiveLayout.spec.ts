import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LiveLayout from './LiveLayout.vue'
import { useLiveStore } from '@/stores/live'
import type { ConnectionStatus } from '@/stores/live'

// LIVE 배지의 점은 "실시간이 살아 있다"는 유일한 시각 신호다(S15P11A704-438).
// 끊긴 상태에서도 뛰면 425가 넣은 "연결이 끊겼어요" 배너와 한 화면에서 서로를 부정한다.
// 클래스 하나라 지우기 쉽고, 지워도 화면은 멀쩡해 보인다 — 그래서 테스트로 잠근다.

function render(status: ConnectionStatus) {
  const live = useLiveStore()
  live.connectionStatus = status
  return mount(LiveLayout, { props: { title: '기계식 키보드' } })
}

/** LIVE 배지 안의 점 */
function dot(wrapper: ReturnType<typeof render>) {
  return wrapper.get('.bg-red > span:first-child')
}

describe('LiveLayout LIVE 배지', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('연결됐을 때만 점이 뛴다', () => {
    expect(dot(render('connected')).classes()).toContain('animate-pulse')
  })

  it.each(['idle', 'connecting', 'reconnecting', 'closed'] as const)(
    '%s이면 점이 멈춘다',
    (status) => {
      expect(dot(render(status)).classes()).not.toContain('animate-pulse')
    },
  )

  it('라벨은 LIVE 그대로다 — 끊긴 건 내 연결이지 경매가 아니다', () => {
    expect(render('reconnecting').get('.bg-red').text()).toContain('LIVE')
  })

  it('끊긴 상태는 스크린리더에도 전달된다 — 점의 움직임은 안 잡힌다', () => {
    expect(render('reconnecting').get('.sr-only').text()).toContain('연결이 끊겨')
    expect(render('connected').find('.bg-red .sr-only').exists()).toBe(false)
  })
})
