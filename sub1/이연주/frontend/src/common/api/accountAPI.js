import apiClient from '../lib/axios'

export const requestLogin = payload => apiClient.post('/auth/login', payload)
export const requestRegister = payload => apiClient.post('/users', payload)
export const requestMe = () => apiClient.get('/users/me')
export const requestIdAvailability = id => apiClient.get('/users/check-id', { params: { id } })
