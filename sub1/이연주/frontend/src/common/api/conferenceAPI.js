import apiClient from '../lib/axios'

export const requestConferences = params => apiClient.get('/conferences', { params })
export const requestConference = id => apiClient.get(`/conferences/${id}`)
export const requestHistories = params => apiClient.get('/histories', { params })

export const unwrapList = data => {
  if (Array.isArray(data)) return data
  return data?.content || data?.conferences || data?.histories || data?.data || []
}
