// 채팅 스크롤 보정 헬퍼 (S15P11A704-392).
//
// CHAT_KEEP 상한 트림은 항상 배열 **앞(오래된)**에서 일어난다(handlers.ts:181·stores/live.ts sendChat의 slice(-CHAT_KEEP)).
// 위로 과거를 읽는 중 이 트림이 일어나면 시야 위쪽 높이가 줄어드는 만큼 화면이 위로 밀린다 — 읽던 위치를 잃는다.
// 트림된 만큼 scrollTop을 줄여 보정하려면 "앞에서 몇 개가 사라졌는가"를 알아야 한다. 그 판정만 순수 함수로 뺀다
// (픽셀 측정·scrollTop 적용은 레이아웃이 필요해 ChatPanel의 브라우저 경로에 둔다).

/**
 * 이전(prev) 대비 이번(next) 배열의 **앞에서** 몇 개가 잘려나갔는지 센다.
 * 트림은 앞에서만 일어나므로, next의 첫 키가 prev의 몇 번째였는지가 곧 트림 개수다.
 * next의 첫 키가 prev에 없으면(전면 교체·초기화 등) 판정 불가로 0을 준다(보정하지 않음).
 */
export function countLeadingRemoved(
  prevKeys: readonly (string | number)[],
  nextKeys: readonly (string | number)[],
): number {
  if (prevKeys.length === 0 || nextKeys.length === 0) return 0
  const idx = prevKeys.indexOf(nextKeys[0])
  return idx > 0 ? idx : 0
}
