
import VueAxios from 'vue-axios'
import axios from 'axios'
import { ElMessageBox } from 'element-plus'
// import config from '../config'

const BASE_URL = '/api/v1'
const DEFAULT_ACCEPT_TYPE = 'application/json'

axios.defaults.baseURL = BASE_URL
axios.defaults.headers['Content-Type'] = DEFAULT_ACCEPT_TYPE

axios.interceptors.request.use(config => {
  const accessToken = localStorage.getItem('accessToken')
  if (accessToken) {
    config.headers.Authorization = 'Bearer ' + accessToken
  }
  return config
})

const forceLogout = () => {
  localStorage.removeItem('accessToken')
  window.location.href = '/'
}

axios.interceptors.response.use(
  response => response,
  error => {
    const status = error.response?.status
    const data = error.response?.data || {}
    const errorValue = String(data.error || data.message || '').toLowerCase()

    if (status === 401) {
      if (errorValue.includes('signatureverificationexception') || errorValue.includes('jwtdecodeexception')) {
        ElMessageBox.alert('세션이 유효하지 않습니다.', '알림').finally(forceLogout)
      } else if (errorValue.includes('tokenexpiredexception')) {
        ElMessageBox.alert('세션이 만료되었습니다.', '알림').finally(forceLogout)
      }
    } else if (status === 403) {
      ElMessageBox.alert('접근 권한이 없습니다.', '알림')
    }
    return Promise.reject(error)
  }
)

export { VueAxios, axios }
export default { VueAxios, axios }
