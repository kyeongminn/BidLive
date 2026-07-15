
import VueAxios from 'vue-axios'
import axios from 'axios'
import { ElMessageBox } from 'element-plus'
// import config from '../config'

const BASE_URL = '/api/v1'
const DEFAULT_ACCEPT_TYPE = 'application/json'

axios.defaults.baseURL = BASE_URL
axios.defaults.headers['Content-Type'] = DEFAULT_ACCEPT_TYPE

// 요청 시 마다 로컬 스토리지에 저장된 토큰을 헤더에 반영
axios.interceptors.request.use(config => {
  const token = localStorage.getItem('accessToken')
  if (token) {
    config.headers.Authorization = 'Bearer ' + token
  } else {
    delete config.headers.Authorization
  }
  return config
})

// 세션이 유효하지 않거나 만료된 경우에 표시할 메시지 팝업 및 로그아웃 처리
const SESSION_INVALID_ERRORS = ['SignatureVerificationException', 'JWTDecodeException']
const SESSION_EXPIRED_ERRORS = ['TokenExpiredException']

function alertAndLogout (store, message) {
  ElMessageBox.alert(message, '알림', { confirmButtonText: '확인', type: 'warning' }).finally(() => {
    store.dispatch('accountStore/logoutAction')
  })
}

/**
 * 스토어가 생성된 이후(main.js)에 호출하여 응답 에러 처리 인터셉터를 등록한다.
 * axios.js 자체에서 store를 import 하면 순환 참조가 발생하므로, 외부에서 store를 주입받는다.
 *
 * @param { object } store vuex store 인스턴스
 */
function setupResponseErrorHandler (store) {
  axios.interceptors.response.use(
    response => response,
    error => {
      const response = error.response
      const data = response && response.data
      if (response && data) {
        if (response.status === 401 && data.error) {
          if (SESSION_INVALID_ERRORS.includes(data.error)) {
            alertAndLogout(store, '세션이 유효하지 않습니다.')
          } else if (SESSION_EXPIRED_ERRORS.includes(data.error)) {
            alertAndLogout(store, '세션이 만료되었습니다.')
          }
        } else if (response.status === 403 && data.error === 'Forbidden') {
          ElMessageBox.alert('접근 권한이 없습니다.', '알림', { confirmButtonText: '확인', type: 'warning' })
        }
      }
      return Promise.reject(error)
    }
  )
}

export { VueAxios, axios, setupResponseErrorHandler }
export default { VueAxios, axios, setupResponseErrorHandler }
