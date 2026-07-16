import axios from 'axios'
import VueAxios from 'vue-axios'
import { ElMessage } from 'element-plus'

const TOKEN_KEY = 'accessToken'

const apiClient = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' }
})

apiClient.interceptors.request.use(config => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

apiClient.interceptors.response.use(
  response => response,
  error => {
    const status = error.response?.status
    const errorName = error.response?.data?.error
    const hadToken = Boolean(localStorage.getItem(TOKEN_KEY))

    if (status === 401 && hadToken) {
      const message = errorName === 'TokenExpiredException'
        ? '세션이 만료되었습니다.'
        : ['SignatureVerificationException', 'JWTDecodeException'].includes(errorName)
          ? '세션이 유효하지 않습니다.'
          : '인증이 필요합니다.'
      localStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new CustomEvent('auth:logout', { detail: { redirect: true } }))
      ElMessage.error(message)
    } else if (status === 403 && errorName === 'Forbidden') {
      ElMessage.error('접근 권한이 없습니다.')
    }

    return Promise.reject(error)
  }
)

export { VueAxios, apiClient as axios, TOKEN_KEY }
export default apiClient
