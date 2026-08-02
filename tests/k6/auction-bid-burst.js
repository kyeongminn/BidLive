import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * 수정해야 하는 값
 * 1. BASE_URL
 * 2. ROOM_ID
 * 3. ACCESS_TOKEN
 * 4. 입찰 API 경로
 * 5. 요청 body 필드명
 */

export const options = {
  scenarios: {
    closing_bid_burst: {
      executor: 'ramping-arrival-rate',
      startRate: 5,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 200,
      stages: [
        { target: 10, duration: '5s' },   // 워밍업
        { target: 50, duration: '10s' },  // 마감 직전 트래픽
        { target: 100, duration: '10s' }, // 피크 구간
        { target: 0, duration: '5s' },    // 종료
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1000'],
  },
};

const BASE_URL = 'http://localhost:8080'; // 또는 http://i15a704.p.ssafy.io
const ROOM_ID = '여기에_실제_roomId';
const ACCESS_TOKEN = '여기에_ACCESS_TOKEN';

export default function () {
  // 실제 입찰값 생성
  const bidAmount = 10000 + Math.floor(Math.random() * 1000);

  // 실제 API 경로로 수정 필요
  const url = `${BASE_URL}/api/v1/rooms/${ROOM_ID}/bids`;

  // 실제 요청 body 형식으로 수정 필요
  // 예: { price: bidAmount } 또는 { amount: bidAmount }
  const payload = JSON.stringify({
    price: bidAmount,
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${ACCESS_TOKEN}`,
    },
  };

  const res = http.post(url, payload, params);

  let body = {};
  try {
    body = res.json();
  } catch (e) {
    body = {};
  }

  check(res, {
    'status is 200 or 201': (r) => r.status === 200 || r.status === 201,
    // 필요하면 응답 필드 검증 추가
    // 'response contains bid info': () => body?.data?.bidId !== undefined,
  });

  sleep(0.1);
}
