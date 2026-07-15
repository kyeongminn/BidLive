import $axios from "axios";

/**
 * 방(컨퍼런스) 목록 조회 api 호출 함수
 *
 * @param { object } params - { title: string, categoryId: number, sort: 'latest' | 'oldest' }
 * @returns Promise
 */
const requestConferences = params => $axios.get("/conferences", { params });

/**
 * 방(컨퍼런스) 상세 조회 api 호출 함수
 *
 * @param { number|string } id 방 id
 * @returns Promise
 */
const requestConference = id => $axios.get(`/conferences/${id}`);

/**
 * 컨퍼런스 카테고리 목록 조회 api 호출 함수
 *
 * @returns Promise
 */
const requestConferenceCategories = () => $axios.get("/conference-categories");

/**
 * 지난 회의 이력 조회 api 호출 함수
 *
 * @returns Promise
 */
const requestHistories = () => $axios.get("/histories");

export { requestConferences, requestConference, requestConferenceCategories, requestHistories };
