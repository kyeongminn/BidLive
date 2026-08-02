# k6 Load Test

## 파일
- auction-bid-burst.js: 마감 직전 동시 입찰 burst 테스트
- websocket-burst.js: WebSocket 접속 폭주 테스트

## 실행
```bash
k6 run auction-bid-burst.js

목표
입찰 API 목표 TPS: 50 TPS
피크 목표 TPS: 100 TPS
허용 실패율: 5% 미만
응답시간 기준: p95 1000ms 이하
WebSocket 동시 접속 목표: 100 connections


---

# 12. 지금 네가 해줘야 할 것
### 확인 필요한 3가지
내가 실제 코드로 “딱 맞게” 바꿔주려면 아래가 필요합니다.

1. **입찰 API 경로**
   - 예: `/api/v1/rooms/{roomId}/bids`
2. **입찰 요청 body**
   - 예: `{ "price": 12000 }`
3. **WebSocket 종류**
   - 순수 WebSocket / STOMP / Socket.IO 중 무엇인지

