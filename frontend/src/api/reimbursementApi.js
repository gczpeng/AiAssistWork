/**
 * 智能报销 API
 */
import client from './client'

export function createTask(data) {
  return client.post('/reimbursement/tasks', data)
}

export function uploadMaterials(formData) {
  return client.post('/materials/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export function preview(data) {
  return client.post('/reimbursement/preview', data)
}

export function generate(data) {
  return client.post('/reimbursement/generate', data)
}

export function downloadFile(fileId) {
  return `/api/reimbursement/download/${fileId}`
}
