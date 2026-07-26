// PRED-05 일일 예측 리더보드 목 데이터 — 「일일 낙찰가 예측 리더보드 조회」 응답 예시 모양.
//
// 순위·수익률은 서버가 계산해서 내려주는 값이라 목도 **이미 계산된 상태**로 둔다.
// (payoutRate = totalPayoutPoints ÷ totalStakedPoints × 100, 내림차순 정렬)
// 내 순위(`myRank`)는 목록 밖(18위)에 두어 "순위권 밖이어도 내 순위는 보인다"를 확인할 수 있게 했다.

import type { DailyLeaderboardResponse, LeaderboardEntry } from '@/shared/api/predictions'

const ENTRIES: LeaderboardEntry[] = [
  {
    rank: 1,
    nickname: '시세예언자',
    settledPredictionCount: 4,
    totalStakedPoints: 2_000,
    totalPayoutPoints: 8_000,
    payoutRate: 400,
  },
  {
    rank: 2,
    nickname: '가온',
    settledPredictionCount: 3,
    totalStakedPoints: 1_500,
    totalPayoutPoints: 4_500,
    payoutRate: 300,
  },
  {
    rank: 3,
    nickname: '제이든',
    settledPredictionCount: 5,
    totalStakedPoints: 2_500,
    totalPayoutPoints: 6_250,
    payoutRate: 250,
  },
  {
    rank: 4,
    nickname: '루미',
    settledPredictionCount: 2,
    totalStakedPoints: 1_000,
    totalPayoutPoints: 2_400,
    payoutRate: 240,
  },
  {
    rank: 5,
    nickname: '현우',
    settledPredictionCount: 6,
    totalStakedPoints: 3_000,
    totalPayoutPoints: 6_150,
    payoutRate: 205,
  },
  {
    rank: 6,
    nickname: '소라',
    settledPredictionCount: 2,
    totalStakedPoints: 800,
    totalPayoutPoints: 1_504,
    payoutRate: 188,
  },
  {
    rank: 7,
    nickname: '테오',
    settledPredictionCount: 3,
    totalStakedPoints: 1_200,
    totalPayoutPoints: 2_052,
    payoutRate: 171,
  },
  {
    rank: 8,
    nickname: '민지',
    settledPredictionCount: 4,
    totalStakedPoints: 1_600,
    totalPayoutPoints: 2_400,
    payoutRate: 150,
  },
]

export function mockDailyLeaderboard(): DailyLeaderboardResponse {
  const today = new Date()
  return {
    rankingDate: today.toISOString().slice(0, 10),
    calculatedAt: today.toISOString(),
    items: ENTRIES,
    // 순위권 밖 — 목록에는 없지만 내 순위는 따로 보여야 한다
    myRank: {
      rank: 18,
      nickname: '준호',
      settledPredictionCount: 3,
      totalStakedPoints: 1_500,
      totalPayoutPoints: 3_000,
      payoutRate: 200,
    },
    nextCursor: null,
    hasNext: false,
  }
}
