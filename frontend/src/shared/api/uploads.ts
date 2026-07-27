// 상품 이미지 업로드 (ROOM-01·ROOM-04 보조)
//
// ⚠️ 실 모드의 경로·요청 형식·응답 스키마는 **명세 미확정 상태의 추측이다.**
//    BE 확인 티켓이 닫히면 이 파일 한 곳만 고친다 — 호출부는 imageUrl 문자열만 받으므로 영향이 없다.
//
// 목 모드에서는 서버가 없으므로 로컬 object URL을 그대로 돌려준다. 미리보기는 되지만
// 브라우저 세션을 벗어나면 깨지는 값이다 — 목 데이터 이상의 의미를 두지 않는다.
import { http } from '@/shared/api/http'
import { isMockApi, mockDelay } from '@/shared/api/mock'

/** 명세 확정 시 바꿀 유일한 지점 */
const UPLOAD_PATH = '/uploads/product-images'

interface UploadImageResponse {
  imageUrl: string
}

export async function uploadProductImage(file: File): Promise<string> {
  if (isMockApi()) {
    await mockDelay(300)
    return URL.createObjectURL(file)
  }
  const form = new FormData()
  form.append('file', file)
  const { data } = await http.post<UploadImageResponse>(UPLOAD_PATH, form)
  return data.imageUrl
}
