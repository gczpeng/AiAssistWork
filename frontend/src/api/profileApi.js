/**
 * 个人档案 API
 */
import client from './client'

export function getProfile(userId) {
  return client.get(`/profile/${userId}`)
}

export function createProfile(data) {
  return client.post('/profile', data)
}

export function updateProfile(userId, data) {
  return client.put(`/profile/${userId}`, data)
}
