import { axios } from '../lib/axios'

/**
 * 회의방 목록 조회 api 호출 함수 (비로그인 상태에서도 호출 가능)
 *
 * @param { object } params - { keyword, categoryId, sort, page, size }
 * @returns Promise - { statusCode, message, conferences, totalCount }
 */
const requestConferences = (params = {}) => axios.get('/conferences', { params })

/**
 * 회의방 상세 조회 api 호출 함수 (로그인 필요)
 *
 * @param { number|string } conferenceId 회의방 식별자
 * @returns Promise - { statusCode, message, conference }
 */
const requestConferenceDetail = conferenceId => axios.get(`/conferences/${conferenceId}`)

/**
 * 회의방 카테고리 목록 조회 api 호출 함수 (로그인 필요)
 *
 * @returns Promise - { statusCode, message, categories }
 */
const requestConferenceCategories = () => axios.get('/conference-categories')

export { requestConferences, requestConferenceDetail, requestConferenceCategories }
