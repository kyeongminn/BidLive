import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import WaitingStage from './WaitingStage.vue'

// 대기방 스테이지의 접근성 속성 (S15P11A704-422).
//
// 대기 인원 pill에 문장 전체를 감싼 aria-live="polite"가 걸려 있어, 인원이 바뀔 때마다
// "먼저 온 N명이 채팅 중이에요"가 통째로 재낭독됐다 — 목 드라이버는 5.2초마다 인원을 올리고
// (mocks/waitingRoom viewerIntervalMs), 실 서버도 VIEWER_COUNT를 주기적으로 브로드캐스트한다.
// 대기 내내 같은 문장이 반복되는 소음이라 걷어냈고, 되돌아오면 이 테스트가 잡는다.
//
// 깨져도 화면은 멀쩡해 보이는 종류라(스크린리더로만 드러난다) 테스트로 고정할 값이다.

describe('WaitingStage 접근성 (S15P11A704-422)', () => {
  beforeEach(() => setActivePinia(createPinia()))

  const mountStage = (waitingCount: number | null) =>
    mount(WaitingStage, { props: { sellerName: '지훈', waitingCount } })

  it('대기 인원 pill을 라이브 리전으로 두지 않는다 — 주기 갱신마다 문장이 재낭독된다', () => {
    const wrapper = mountStage(12)

    const pill = wrapper.findAll('p').find((p) => p.text().includes('채팅 중이에요'))
    if (!pill) throw new Error('대기 인원 pill을 찾지 못함')
    expect(pill.attributes('aria-live')).toBeUndefined()
  })

  it('대기 인원 자체는 그대로 보여준다 — 접근성 수정이 정보를 지우지 않았는지', () => {
    const wrapper = mountStage(12)
    expect(wrapper.text()).toContain('12')
    expect(wrapper.text()).toContain('채팅 중이에요')
  })

  it('첫 이벤트를 못 받았으면(null) 인원을 표시하지 않는다', () => {
    const wrapper = mountStage(null)
    expect(wrapper.text()).not.toContain('채팅 중이에요')
  })
})
