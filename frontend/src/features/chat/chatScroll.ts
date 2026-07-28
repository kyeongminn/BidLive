// 채팅 스크롤 보정 헬퍼 (S15P11A704-392, 399).
//
// 채팅 상한(capChat)이 배열에서 오래된 행을 버릴 때, 위로 과거를 읽는 중이면 사라진 만큼 시야가 위로 밀린다.
// 그만큼 scrollTop을 줄여 읽던 위치를 고정하려면 "어느 행들이 사라졌는가"를 알아야 한다. 그 판정만 순수 함수로 뺀다
// (픽셀 측정·scrollTop 적용은 레이아웃이 필요해 ChatPanel의 브라우저 경로에 둔다).
//
// ⚠️ 초기엔 트림이 앞에서 연속으로만 일어난다고 봤지만(countLeadingRemoved), capChat(399)이 낙관 행(pending/failed)을
// 건너뛰고 **그 뒤의 확정 메시지**를 버리면서 제거가 중간에서·불연속으로 일어날 수 있게 됐다 — 그래서 집합 차로 일반화한다.

/**
 * prev 대비 next에서 사라진 행들의 **prev 기준 인덱스**(오름차순)를 준다. 트림이 앞단 연속이 아니어도
 * (capChat이 낙관 행을 건너뛰고 중간 확정 메시지를 버려도) 정확히 잡는다.
 * next가 prev와 키를 하나도 공유하지 않는 전면 교체 등은 호출부(ChatPanel)가 별도 가드로 다룬다.
 */
export function removedRowIndices(
  prevKeys: readonly (string | number)[],
  nextKeys: readonly (string | number)[],
): number[] {
  if (prevKeys.length === 0 || nextKeys.length === 0) return []
  const surviving = new Set(nextKeys)
  const indices: number[] = []
  prevKeys.forEach((key, i) => {
    if (!surviving.has(key)) indices.push(i)
  })
  return indices
}
