import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import VibeOverlay from './VibeOverlay.vue'
import { useLiveStore } from '@/stores/live'

// BID-04 Vibe 오버레이 (S15P11A704-357). 지금까지 spec이 없었다 — 좁은 화면 칩 상한을 넣으면서 함께 만든다.
//
// 이 컴포넌트가 조용히 깨질 수 있는 지점은 둘이다.
//  1. vibeFeed는 **새 배열로 교체**되므로(handlers.handleBidAccepted) 길이가 아니라 참조 변화를 봐야 한다.
//     길이만 보면 상한(VIBE_KEEP=8)에 도달한 뒤로 칩이 영구히 안 뜬다.
//  2. 좁은 화면 상한은 순수 CSS다 — jsdom이 미디어쿼리를 계산해 주지 않으므로 클래스로 잠근다.

function mountOverlay() {
  return mount(VibeOverlay)
}

/** 서버 이벤트처럼 **새 배열로** 교체한다 — push로 밀면 참조가 그대로여서 실제 흐름과 달라진다. */
async function pushVibe(store: ReturnType<typeof useLiveStore>, text: string) {
  store.vibeFeed = [...store.vibeFeed, text]
  await nextTick()
}

beforeEach(() => setActivePinia(createPinia()))

describe('VibeOverlay', () => {
  it('vibeFeed가 새 배열로 교체되면 칩이 뜬다', async () => {
    const store = useLiveStore()
    const wrapper = mountOverlay()

    await pushVibe(store, '누군가 베팅했어요')

    const chips = wrapper.findAll('.vibe-chip')
    expect(chips).toHaveLength(1)
    expect(chips[0].text()).toBe('누군가 베팅했어요')
  })

  it('같은 문구가 연속으로 와도 새 칩이 뜬다 — 참조가 바뀌기 때문이다', async () => {
    // 길이나 문구로 판정하면 여기서 두 번째 칩이 사라진다(실제 흐름에서 같은 Vibe가 연속으로 온다).
    const store = useLiveStore()
    const wrapper = mountOverlay()

    await pushVibe(store, '입찰이 들어왔어요')
    await pushVibe(store, '입찰이 들어왔어요')

    expect(wrapper.findAll('.vibe-chip')).toHaveLength(2)
  })

  it('피드가 상한에 찬 뒤에도 칩이 뜬다 — 길이가 아니라 참조로 판정해야 한다', async () => {
    // vibeFeed는 상한(VIBE_KEEP=8)에서 길이가 고정된다. 그 뒤로는 **새 Vibe가 와도 길이가 그대로**여서,
    // 길이 변화로 판정하면 9번째부터 칩이 영구히 안 뜬다(!46 리뷰 1이 잡은 것). 화면은 조용히 죽는다.
    const store = useLiveStore()
    store.vibeFeed = Array.from({ length: 8 }, (_, i) => `이전 ${i}`)
    const wrapper = mountOverlay()

    // 상한 상태에서 새 Vibe — 서버는 오래된 것을 떨어뜨리고 같은 길이로 교체한다
    store.vibeFeed = [...store.vibeFeed.slice(1), '새 입찰']
    await nextTick()

    const chips = wrapper.findAll('.vibe-chip')
    expect(chips).toHaveLength(1)
    expect(chips[0].text()).toBe('새 입찰')
  })

  it('스크린리더에 잡히지 않는다 — 집계·상태는 #action이 알린다', async () => {
    // 칩은 초당 몇 개가 뜨고 사라지는 장식이다. 리더에 흘리면 낭독을 도배한다.
    expect(mountOverlay().attributes('aria-hidden')).toBe('true')
  })

  it('좁은 화면에서는 최근 2개만 보인다 (S15P11A704-478)', async () => {
    // 스테이지가 aspect-video라 모바일에서 칩 영역이 100px 정도뿐이다 — 칩 4개(138px)는 위가 통째로
    // 잘려 「왜 두 개만 보이지」가 된다. 잘림을 방치하는 대신 의도적으로 최근 2개만 남긴다.
    //
    // **오래된 칩이 위에 쌓이므로 감출 대상은 앞쪽 자식**이다 — nth-child가 아니라 nth-last-child여야 한다.
    // 뒤집으면 화면에는 여전히 2개가 보이지만 최신 대신 오래된 것이 남는다.
    //
    // ⚠️ **이 단정이 잠그는 것은 클래스 문자열까지다**(!228 리뷰 2). jsdom은 미디어쿼리도 display도
    // 계산하지 않으므로 「좁은 화면에서 최신 2개가 남는다」는 의미 자체는 검증되지 않는다 —
    // 오타·리네임·방향 뒤집기를 막는 것이 이 테스트의 정확한 범위이고, 실제 모습은 한 번 눈으로 봐야 한다.
    const store = useLiveStore()
    const wrapper = mountOverlay()
    await pushVibe(store, 'a')

    const box = wrapper.get('.vibe-chip').element.parentElement as HTMLElement
    expect([...box.classList]).toContain('max-sm:[&>*:nth-last-child(n+3)]:hidden')
  })
})
