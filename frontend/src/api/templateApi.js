/**
 * 模板管理 API
 */
import client from './client'

// ── 模板 ──
export function getTemplates(scenarioType, includeInactive = false) {
  const params = {}
  if (scenarioType) params.scenario_type = scenarioType
  if (includeInactive) params.include_inactive = true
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

export function deleteTemplate(templateId) {
  return client.delete(`/templates/${templateId}`)
}

export function updateTemplate(templateId, data) {
  return client.patch(`/templates/${templateId}`, data)
}

export async function downloadTemplateFile(templateId) {
  const resp = await client.get(`/templates/${templateId}/download`, {
    responseType: 'blob',
  })
  return resp
}
