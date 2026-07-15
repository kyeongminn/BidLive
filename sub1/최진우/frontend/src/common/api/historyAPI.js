import { axios } from '../lib/axios'

/**
 * 로그인한 회원 본인의 지난 회의 이력 조회 api 호출 함수 (로그인 필요)
 *
 * @returns Promise - { statusCode, message, histories }
 */
const requestHistories = () => axios.get('/histories')

export { requestHistories }
