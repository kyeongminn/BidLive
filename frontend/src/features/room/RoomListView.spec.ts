import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import RoomListView from './RoomListView.vue'
import { useRoomStore } from '@/stores/room'

// ROOM-02 방 목록 검색 (S15P11A704-370).
//
// 목록은 **서버가 거른다**(396에서 서버 필터 + 무한 스크롤로 갔다). 그래서 검색도 서버 몫이고,
// 화면이 `roomStore.rooms`를 다시 거르면 **지금 받은 한 페이지 안에서만** 맞는 결과가 된다.
// 여기서 잡는 건 그 계약과, 디바운스·뒤로가기처럼 깨져도 조용한 것들이다.

const DEBOUNCE_MS = 300

/** 라우터 흉내 — 쿼리가 정본이고 화면은 그 사본이라는 규약을 그대로 재현한다 */
const currentQuery = ref<Record<string, string>>({})
const replaced: Record<string, string>[] = []

vi.mock('vue-router', async () => {
  const actual = await vi.importActual<typeof import('vue-router')>('vue-router')
  return {
    ...actual,
    useRoute: () => ({
      get query() {
        return currentQuery.value
      },
      fullPath: '/rooms',
    }),
    useRouter: () => ({
      replace: (to: { query: Record<string, string> }) => {
        replaced.push(to.query)
        currentQuery.value = to.query
        return Promise.resolve()
      },
      push: () => Promise.resolve(),
    }),
  }
})

const RouterLinkStub = { props: ['to'], template: '<a><slot /></a>' }

function mountList() {
  return mount(RoomListView, { global: { stubs: { RouterLink: RouterLinkStub } } })
}

/** 마지막으로 서버에 나간 목록 조건 */
function lastQuery(spy: ReturnType<typeof vi.spyOn>) {
  const calls = spy.mock.calls
  return calls.length === 0 ? undefined : calls[calls.length - 1][0]
}

describe('RoomListView 검색', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
    vi.useFakeTimers()
    currentQuery.value = {}
    replaced.length = 0
  })

  afterEach(() => vi.useRealTimers())

  it('타이핑 즉시 조회하지 않는다 — 한 글자마다 요청·이력이 쌓인다', async () => {
    const store = useRoomStore()
    const spy = vi.spyOn(store, 'loadRooms').mockResolvedValue()
    const wrapper = mountList()
    await flushPromises()
    spy.mockClear()

    await wrapper.get('input[type="search"]').setValue('카메라')

    expect(spy).not.toHaveBeenCalled()
  })

  it('입력이 멎으면 keyword를 서버로 보낸다 — 화면에서 거르지 않는다', async () => {
    // 서버가 한 페이지만 준다. 화면에서 거르면 "3페이지에 있는 방"이 영영 안 보인다.
    const store = useRoomStore()
    const spy = vi.spyOn(store, 'loadRooms').mockResolvedValue()
    const wrapper = mountList()
    await flushPromises()
    spy.mockClear()

    await wrapper.get('input[type="search"]').setValue('카메라')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)

    expect(lastQuery(spy)).toMatchObject({ keyword: '카메라' })
  })

  it('검색어를 `?q=`에 싣는다 — 필터라 replace다', async () => {
    const store = useRoomStore()
    vi.spyOn(store, 'loadRooms').mockResolvedValue()
    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('input[type="search"]').setValue('카메라')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)

    expect(currentQuery.value.q).toBe('카메라')
  })

  it('비우면 쿼리에서 뺀다 — 빈 값이 주소에 남으면 공유 링크가 지저분해진다', async () => {
    const store = useRoomStore()
    const spy = vi.spyOn(store, 'loadRooms').mockResolvedValue()
    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('input[type="search"]').setValue('카메라')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await wrapper.get('input[type="search"]').setValue('')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)

    expect(currentQuery.value.q).toBeUndefined()
    expect(lastQuery(spy)).not.toHaveProperty('keyword')
  })

  it('공백만 친 검색어는 검색하지 않는다', async () => {
    const store = useRoomStore()
    const spy = vi.spyOn(store, 'loadRooms').mockResolvedValue()
    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('input[type="search"]').setValue('   ')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)

    expect(currentQuery.value.q).toBeUndefined()
    expect(lastQuery(spy)).not.toHaveProperty('keyword')
  })

  it('`?q=`로 바로 들어오면 입력창과 조회에 반영된다', async () => {
    currentQuery.value = { q: '카메라' }
    const store = useRoomStore()
    const spy = vi.spyOn(store, 'loadRooms').mockResolvedValue()
    const wrapper = mountList()
    await flushPromises()

    expect((wrapper.get('input[type="search"]').element as HTMLInputElement).value).toBe('카메라')
    expect(lastQuery(spy)).toMatchObject({ keyword: '카메라' })
  })

  it('뒤로가기로 쿼리가 바뀌면 입력 중이던 디바운스를 버린다', async () => {
    // 안 버리면 방금 되돌린 주소를 옛 입력값이 다시 덮어쓴다 — 뒤로가기가 안 먹는 것처럼 보인다
    const store = useRoomStore()
    vi.spyOn(store, 'loadRooms').mockResolvedValue()
    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('input[type="search"]').setValue('카메라')
    // 디바운스가 아직 안 끝난 사이 뒤로가기가 들어온다
    currentQuery.value = { q: '키보드' }
    await flushPromises()
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS * 2)

    expect(currentQuery.value.q).toBe('키보드')
    expect((wrapper.get('input[type="search"]').element as HTMLInputElement).value).toBe('키보드')
  })

  it('디바운스가 돌아와도 입력창의 앞뒤 공백을 지우지 않는다', async () => {
    // 우리 자신의 syncQuery()가 만든 주소 변경도 쿼리 감시자로 되돌아온다.
    // 거기서 입력창을 무조건 덮어쓰면 방금 친 공백이 사라지고 다음 글자가 앞말에 붙는다.
    const store = useRoomStore()
    vi.spyOn(store, 'loadRooms').mockResolvedValue()
    const wrapper = mountList()
    await flushPromises()
    const input = wrapper.get('input[type="search"]')

    await input.setValue('카메라 렌즈 ')
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await flushPromises()

    expect(currentQuery.value.q).toBe('카메라 렌즈')
    expect((input.element as HTMLInputElement).value).toBe('카메라 렌즈 ')
  })

  it('상태 탭·카테고리와 조합된다 — 셋이 한 조건으로 나간다', async () => {
    currentQuery.value = { state: 'ended', q: '카메라' }
    const store = useRoomStore()
    const spy = vi.spyOn(store, 'loadRooms').mockResolvedValue()
    mountList()
    await flushPromises()

    expect(lastQuery(spy)).toMatchObject({ status: 'ENDED', keyword: '카메라' })
  })
})
