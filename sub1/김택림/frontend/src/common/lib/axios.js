
import VueAxios from 'vue-axios'
import axios from 'axios'
import { ElMessage } from 'element-plus'

const BASE_URL = '/api/v1'
const DEFAULT_ACCEPT_TYPE = 'application/json'

axios.defaults.baseURL = BASE_URL
axios.defaults.headers['Content-Type'] = DEFAULT_ACCEPT_TYPE

const setupAxiosInterceptors = (store, router) => {
  axios.interceptors.request.use(
    config => {
      const token = localStorage.getItem('accessToken')

      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      } else {
        delete config.headers.Authorization
      }

      return config
    },
    error => Promise.reject(error)
  )

  axios.interceptors.response.use(
    response => response,
    async error => {
      const status = error.response?.status
      const errorType = error.response?.data?.error

      if (status === 401) {
        if (
          errorType === 'signatureVerificationException' ||
          errorType === 'JWTDecodeException'
        ) {
          ElMessage.error('세션이 유효하지 않습니다.')
        } else if (errorType === 'TokenExpiredException') {
          ElMessage.error('세션이 만료되었습니다.')
        }

        await store.dispatch('accountStore/logoutAction')

        if (router.currentRoute.value.name !== 'home') {
          await router.replace({ name: 'home' })
        }
      } else if (status === 403 && errorType === 'Forbidden') {
        ElMessage.error('접근 권한이 없습니다.')
      }

      return Promise.reject(error)
    }
  )
}

export { VueAxios, axios, setupAxiosInterceptors }
export default { VueAxios, axios }
