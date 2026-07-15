import VueAxios from 'vue-axios'
import axios from 'axios'
import { ElMessageBox } from 'element-plus'

const BASE_URL = '/api/v1'
const DEFAULT_ACCEPT_TYPE = 'application/json'
const TOKEN_KEY = 'accessToken'

axios.defaults.baseURL = BASE_URL
axios.defaults.headers['Content-Type'] = DEFAULT_ACCEPT_TYPE

/* ------------------------------------------------------------------ *
 * 인증 토큰 관리 (로컬 스토리지)
 * ------------------------------------------------------------------ */

const getToken = () => localStorage.getItem(TOKEN_KEY)

const setToken = token => {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

const clearToken = () => localStorage.removeItem(TOKEN_KEY)

/**
 * 로그아웃 처리: 저장된 토큰을 삭제하고 홈 메뉴로 페이지를 리프레시한다.
 */
const logout = () => {
  clearToken()
  delete axios.defaults.headers.Authorization
  window.location.href = '/'
}

/**
 * 한 화면에서 여러 API 가 동시에 401 을 받아도 팝업이 중복해서 뜨지 않게 한다.
 */
let alertVisible = false
const alertOnce = async message => {
  if (alertVisible) return
  alertVisible = true
  try {
    await ElMessageBox.alert(message, '알림', { confirmButtonText: '확인' })
  } catch (e) {
    // 팝업을 닫기만 한 경우도 정상 흐름으로 취급한다.
  } finally {
    alertVisible = false
  }
}

/* ------------------------------------------------------------------ *
 * 공용 요청 인터셉터 - 토큰이 있으면 Authorization 헤더에 실어 보낸다.
 * ------------------------------------------------------------------ */

axios.interceptors.request.use(config => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  } else {
    delete config.headers.Authorization
  }
  return config
})

/* ------------------------------------------------------------------ *
 * 공용 응답 인터셉터 - 401 / 403 공통 에러 처리
 * ------------------------------------------------------------------ */

axios.interceptors.response.use(
  response => response,
  async error => {
    const response = error.response

    if (!response) {
      await alertOnce('서버와 통신할 수 없습니다.')
      return Promise.reject(error)
    }

    const status = response.status
    const errorName = response.data && response.data.error

    if (status === 401) {
      // 토큰이 손상되었거나 만료된 경우에만 세션을 정리한다.
      // 로그인 실패(아이디/비밀번호 불일치)도 401 이지만 error 값이 없으므로 호출부에서 처리한다.
      if (errorName === 'SignatureVerificationException' || errorName === 'JWTDecodeException') {
        await alertOnce('세션이 유효하지 않습니다.')
        logout()
      } else if (errorName === 'TokenExpiredException') {
        await alertOnce('세션이 만료되었습니다.')
        logout()
      }
    } else if (status === 403) {
      // 접근 권한 없음 - 로그아웃 처리는 하지 않는다.
      await alertOnce('접근 권한이 없습니다.')
    }

    return Promise.reject(error)
  }
)

export { VueAxios, axios, getToken, setToken, clearToken, logout, TOKEN_KEY }
export default { VueAxios, axios }
