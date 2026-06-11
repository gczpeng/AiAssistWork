/**
 * 模板管理 API
 */
import client from './client'

export function getTemplates(scenarioType) {
  const params = scenarioType ? { scenario_type: scenarioType } : {}
  return client.get('/templates', { params })
}

export function uploadTemplate(formData) {
  return client.post('/templates/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export function getTemplateFields(templateId) {
  return client.get(`/templates/${templateId}/fields`)
}

export function updateTemplateFields(templateId, fields) {
  return client.put(`/templates/${templateId}/fields`, { fields })
}

export function analyzeTemplate(file) {
  const formData = new FormData()
  formData.append('file', file)
  return client.post('/templates/analyze', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export function analyzeExistingTemplate(templateId) {
  return client.post(`/templates/${templateId}/analyze-existing`)
}
