import ws from 'k6/ws';
import { check } from 'k6';

export const options = {
  vus: 100,
  duration: '30s',
};

const ROOM_ID = '여기에_실제_roomId';

// 실제 ws 주소로 수정 필요
const WS_URL = 'ws://localhost:8080/ws';

export default function () {
  const res = ws.connect(WS_URL, {}, function (socket) {
    socket.on('open', () => {
      // 실제 구독 메시지 형식에 맞게 수정 필요
      socket.send(JSON.stringify({
        type: 'SUBSCRIBE',
        roomId: ROOM_ID,
      }));
    });

    socket.on('message', (data) => {
      // 필요시 메시지 검증
    });

    socket.setTimeout(() => {
      socket.close();
    }, 5000);
  });

  check(res, {
    'ws connection established': (r) => r && r.status === 101,
  });
}
