import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as questionsApi from '@/shared/api/questions'
import type { CursorPage } from '@/shared/api/types'
import type { QuestionItem } from '@/stores/live'
import { QUESTION_SEED_PAGES, useQuestionQueue } from './useQuestionQueue'

// 커서 부기는 **눈으로 안 잡힌다.** 목 질문이 3건이라 상한을 넘긴 상태를 브라우저에서 만들 수 없고,
// 「재시드와 「더 보기」가 겹치는」 경합은 손으로는 아예 못 만든다.

type Page = CursorPage<questionsApi.QuestionQueueItem>

function q(id: string): questionsApi.QuestionQueueItem {
  return { questionId: id, memberId: 1, nickname: '서연', content: id, createdAt: '2026-01-01' }
}

/** 페이지 하나 — `hasNext`면 다음 커서를 준다 */
function page(ids: string[], nextCursor: string | null): Page {
  return { items: ids.map(q), nextCursor, hasNext: nextCursor !== null }
}

/** 소켓이 넣은 항목(REST를 거치지 않은 것) */
const fromSocket = (id: string): QuestionItem => ({
  questionId: id,
  nickname: '실시간',
  content: id,
})

/**
 * 응답을 **호출 순서대로** 정해 둔다.
 * `mockResolvedValueOnce` 체인은 못 쓴다 — 시드가 상한까지 5번 부르므로 첫 하나만 소비되고
 * 나머지가 실제 목 구현으로 흘러 버린다(그 사고를 실제로 냈다).
 */
function script(...pages: (Page | (() => Promise<Page>))[]) {
  let i = 0
  getQueue.mockImplementation(async () => {
    const next = pages[i]
    i += 1
    if (next === undefined) throw new Error('대본에 없는 호출 ' + i)
    return typeof next === 'function' ? next() : next
  })
}

/** 시드가 상한(5페이지)을 다 쓰게 만드는 앞 4페이지 — 항목 없이 커서만 잇는다 */
const fillerPages = () =>
  Array.from({ length: QUESTION_SEED_PAGES - 1 }, (_, i) => page([], 'f' + i))

let getQueue: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.restoreAllMocks()
  getQueue = vi.spyOn(questionsApi, 'getQuestionQueue')
})

const setup = (initial: QuestionItem[] = []) => {
  const sink = { questions: initial }
  const onHostRejected = vi.fn()
  return { sink, onHostRejected, api: useQuestionQueue(() => 7, sink, onHostRejected) }
}

const ids = (sink: { questions: QuestionItem[] }) => sink.questions.map((x) => x.questionId)

describe('useQuestionQueue 시드', () => {
  it('상한까지만 받고 남은 커서를 들고 있는다', async () => {
    // 커서를 계속 물려 줘서 상한에서만 멈추게 한다
    script(...fillerPages(), page(['a'], 'c-last'))
    const { api } = setup()

    await api.load()

    expect(getQueue).toHaveBeenCalledTimes(QUESTION_SEED_PAGES)
    expect(api.hasMore.value).toBe(true) // 남았다 → 「더 보기」가 뜬다
  })

  it('상한 전에 끝나면 더 보기가 안 뜬다', async () => {
    getQueue.mockResolvedValue(page(['a', 'b'], null))
    const { api } = setup()

    await api.load()

    expect(getQueue).toHaveBeenCalledTimes(1)
    expect(api.hasMore.value).toBe(false)
  })

  it('소켓이 넣은 항목을 시드가 덮지 않는다 — 그쪽이 더 최신이다', async () => {
    getQueue.mockResolvedValue(page(['a', 'b'], null))
    const { api, sink } = setup([fromSocket('z')])

    await api.load()

    expect(ids(sink)).toEqual(['a', 'b', 'z'])
  })
})

describe('useQuestionQueue 더 보기', () => {
  it('이어 받은 페이지는 소켓 항목 **앞**에 끼운다 — createdAt ASC가 깨지지 않게', async () => {
    // 소켓이 넣은 것은 라이브 중 도착이라 제일 최신이고, 이어 받는 구간은 그보다 오래됐다.
    // 그냥 뒤에 붙이면 오래된 100건 → 최신 → 중간 구간 순서가 된다.
    script(...fillerPages(), page(['a', 'b'], 'c1'), page(['c', 'd'], null))
    const { api, sink } = setup([fromSocket('z')])
    await api.load()
    expect(ids(sink)).toEqual(['a', 'b', 'z'])

    await api.loadMore()

    expect(ids(sink)).toEqual(['a', 'b', 'c', 'd', 'z'])
  })

  it('이미 있는 항목은 다시 넣지 않는다', async () => {
    script(...fillerPages(), page(['a'], 'c1'), page(['a', 'b', 'c'], null))
    const { api, sink } = setup([fromSocket('b')])
    await api.load()

    await api.loadMore()

    expect(ids(sink)).toEqual(['a', 'c', 'b'])
    expect(api.lastAppended.value).toBe(1)
  })

  it('남은 게 없으면 아무 요청도 안 나간다', async () => {
    getQueue.mockResolvedValue(page(['a'], null))
    const { api } = setup()
    await api.load()
    getQueue.mockClear()

    await api.loadMore()

    expect(getQueue).not.toHaveBeenCalled()
  })
})

// S15P11A704-329·367에서 두 번 고친 그 부류. 재연결 재시드가 「더 보기」 응답보다 먼저 끝나면,
// 늦게 도착한 낡은 응답이 재시드가 세운 커서를 덮는다 — 남은 게 있는데 버튼이 사라진다.
describe('useQuestionQueue 재시드와 겹칠 때', () => {
  it('늦게 도착한 더 보기 응답이 재시드의 커서를 덮지 않는다', async () => {
    let releaseMore: (value: Page) => void = () => {}
    script(
      ...fillerPages(),
      page(['a'], 'c1'), // 시드 완료 — 아직 남았다
      () => new Promise<Page>((resolve) => (releaseMore = resolve)), // 「더 보기」 (붙잡아 둔다)
      ...fillerPages(),
      page(['a', 'b'], 'c9'), // 재시드 완료 — 여전히 남았다(c9)
    )
    const { api, sink } = setup()
    await api.load()

    const more = api.loadMore() // 응답을 붙잡아 둔 채
    await api.load() // 그 사이 재연결 재시드가 완주한다
    expect(api.hasMore.value).toBe(true)

    // 이제 낡은 「더 보기」 응답이 도착한다 — hasNext:false라 예전엔 커서를 null로 덮었다
    releaseMore(page(['x'], null))
    await more

    expect(api.hasMore.value).toBe(true) // 재시드가 세운 커서가 살아 있다
    expect(ids(sink)).toEqual(['a', 'b']) // 낡은 응답의 항목도 안 붙는다
  })

  it('진 쪽도 버튼 잠금은 푼다 — 안 그러면 다시 못 누른다', async () => {
    let releaseMore: (value: Page) => void = () => {}
    script(
      ...fillerPages(),
      page(['a'], 'c1'),
      () => new Promise<Page>((resolve) => (releaseMore = resolve)),
      ...fillerPages(),
      page(['a'], 'c9'),
    )
    const { api } = setup()
    await api.load()

    const more = api.loadMore()
    await api.load()
    releaseMore(page(['x'], null))
    await more

    expect(api.loadingMore.value).toBe(false)
  })
})
