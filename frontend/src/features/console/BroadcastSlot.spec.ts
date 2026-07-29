import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BroadcastSlot from './BroadcastSlot.vue'

// FE2 소유 프리뷰는 getUserMedia를 잡으므로 스텁으로 대체한다 (이 파일의 관심사는 액션 줄뿐).
const stubs = { PublisherPreview: true }

type SlotProps = InstanceType<typeof BroadcastSlot>['$props']

// 캐스트 없이 필수 prop을 다 채운다 — `as never`로 지우면 props 계약이 바뀌어도 vue-tsc가 여기서 안 멈춘다
function render(props: Partial<SlotProps> = {}) {
  const merged: SlotProps = { state: 'live', pending: false, ...props }
  return mount(BroadcastSlot, { props: merged, global: { stubs } })
}

function labels(wrapper: ReturnType<typeof render>) {
  return wrapper.findAll('button').map((b) => b.text())
}

describe('BroadcastSlot', () => {
  // 경고 `<p>`를 두 버튼 사이에 끼웠다가 v-else가 그 `<p>`에 붙어버린 적이 있다.
  // 그 사고는 "라이브인데 방 삭제 버튼이 보인다"로만 드러나서 눈으로는 잘 안 잡힌다.
  it('라이브 중에는 방 삭제 버튼을 내주지 않는다', () => {
    const wrapper = render({ state: 'live' })
    expect(labels(wrapper)).toEqual(['방송 종료'])
  })

  it('확인 대기 중에도 방 삭제 버튼이 끼어들지 않는다', () => {
    const wrapper = render({ state: 'live', confirming: true })
    expect(labels(wrapper)).toEqual(['한 번 더 눌러 종료'])
  })

  it('대기 상태에서만 방 삭제 버튼이 보인다', () => {
    const wrapper = render({ state: 'wait' })
    expect(labels(wrapper)).toEqual(['방 삭제하기'])
  })

  it('종료 경고는 종료 버튼 바로 다음 형제로 붙는다', async () => {
    const wrapper = render({ state: 'live', confirming: true })
    const alert = wrapper.get('[role="alert"]')
    expect(alert.text()).toContain('되돌릴 수 없습니다')
    expect(alert.element.previousElementSibling).toBe(wrapper.get('button').element)
  })

  it('확인 전에는 경고를 띄우지 않는다', () => {
    expect(render({ state: 'live' }).find('[role="alert"]').exists()).toBe(false)
  })
})
