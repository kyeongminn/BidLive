// 공용 함수

/**
 * 백엔드가 내려주는 'yyyy-MM-dd HH:mm:ss.SSSSSS' 형식의 일시를
 * 'yyyy-MM-dd HH:mm' 으로 잘라서 표시한다. 값이 없으면 '-' 를 반환한다.
 *
 * @param { string } value
 * @returns { string }
 */
const formatDateTime = value => {
  if (!value) return '-'
  return String(value).slice(0, 16).replace('T', ' ')
}

export { formatDateTime }
