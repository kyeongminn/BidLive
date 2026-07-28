import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import OnboardingStep from './OnboardingStep.vue'
import * as membersApi from '@/shared/api/members'

// MEM-02 닉네임 사전 중복 확인 (S15P11A704-432).
// 여기서 잡는 건 전부 "깨져도 화면은 멀쩡해 보이는" 것들이다 —
// 디바운스가 풀리면 타이핑마다 요청이 나가고, 순서 가드가 없으면 옛 응답이 최신 판정을 덮는다.

const DEBOUNCE_MS = 400

function mountStep(props: Record<string, unknown> = {}) {
  return mount(OnboardingStep, { props })
}

async function type(wrapper: ReturnType<typeof mountStep>, value: string) {
  await wrapper.get('input').setValue(value)
}

describe('OnboardingStep 닉네임 사전 확인', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('입력이 멎을 때까지 요청하지 않는다 — 글자마다 쏘면 온보딩 한 번에 수십 건이다', async () => {
    const spy = vi.spyOn(membersApi, 'checkNicknameAvailability')
    const wrapper = mountStep()

    await type(wrapper, '택')
    await type(wrapper, '택림')
    await type(wrapper, '택림이')
    expect(spy).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)

    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('택림이')
  })

  it('길이가 벗어난 값은 확인하지 않는다 — 서버가 어차피 형식 오류로 답한다', async () => {
    const spy = vi.spyOn(membersApi, 'checkNicknameAvailability')
    const wrapper = mountStep()

    await type(wrapper, '   ')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)

    expect(spy).not.toHaveBeenCalled()
  })

  it('사유별로 다른 문장을 보여준다 — 저장 API는 이 셋을 한 코드로 뭉쳐 보낸다', async () => {
    vi.spyOn(membersApi, 'checkNicknameAvailability').mockResolvedValue({
      nickname: '운영자',
      available: false,
      reason: 'PROHIBITED_WORD',
    })
    const wrapper = mountStep()

    await type(wrapper, '운영자')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('사용할 수 없는 단어가 들어 있어요')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
  })

  it('늦게 도착한 옛 응답이 최신 판정을 덮지 않는다', async () => {
    // 첫 요청이 느리고 두 번째가 빠르면, 가드가 없을 때 "불가"가 마지막에 눌러앉는다
    vi.spyOn(membersApi, 'checkNicknameAvailability').mockImplementation(async (value: string) => {
      if (value === '준호') {
        await new Promise((r) => setTimeout(r, 500))
        return { nickname: value, available: false, reason: 'ALREADY_EXISTS' as const }
      }
      return { nickname: value, available: true, reason: null }
    })
    const wrapper = mountStep()

    await type(wrapper, '준호')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await type(wrapper, '택림')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    // 여기서 첫 요청(준호)의 응답이 뒤늦게 도착한다
    await vi.advanceTimersByTimeAsync(500)
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('사용할 수 있는 닉네임이에요')
    expect(wrapper.text()).not.toContain('이미 사용 중인 닉네임이에요')
  })

  it('확인이 실패해도 제출을 막지 않는다 — 편의 기능이 가입을 잠그면 안 된다', async () => {
    vi.spyOn(membersApi, 'checkNicknameAvailability').mockRejectedValue(new Error('boom'))
    const wrapper = mountStep()

    await type(wrapper, '택림')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await wrapper.vm.$nextTick()

    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })

  it('제출 실패 문구는 그 값에만 붙는다 — 안 그러면 다음 입력에도 옛 오류가 남는다', async () => {
    vi.spyOn(membersApi, 'checkNicknameAvailability').mockResolvedValue({
      nickname: '택림',
      available: true,
      reason: null,
    })
    const wrapper = mountStep()
    await type(wrapper, '준호')
    await wrapper.setProps({ error: '이미 사용 중인 닉네임이에요' })
    expect(wrapper.text()).toContain('이미 사용 중인 닉네임이에요')

    await type(wrapper, '택림')

    expect(wrapper.text()).not.toContain('이미 사용 중인 닉네임이에요')
  })

  it('제출 실패가 사전 확인 결과보다 우선한다 — 통과시킨 값도 저장에서 409가 난다', async () => {
    vi.spyOn(membersApi, 'checkNicknameAvailability').mockResolvedValue({
      nickname: '택림',
      available: true,
      reason: null,
    })
    const wrapper = mountStep()

    await type(wrapper, '택림')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('사용할 수 있는 닉네임이에요')

    await wrapper.setProps({ error: '이미 사용 중인 닉네임이에요' })

    expect(wrapper.text()).toContain('이미 사용 중인 닉네임이에요')
    expect(wrapper.text()).not.toContain('사용할 수 있는 닉네임이에요')
  })
})
