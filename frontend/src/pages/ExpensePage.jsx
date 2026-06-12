import { useState, useEffect, useCallback } from 'react'
import {
  Steps, Button, Card, Select, Space, message, Spin, Divider, Row, Col, Typography, Tag, Empty, Checkbox,
} from 'antd'
import {
  SelectOutlined, UploadOutlined, ScanOutlined, EditOutlined, FileZipOutlined,
  FileWordOutlined, CheckCircleOutlined,
} from '@ant-design/icons'
import MaterialUploader from '../components/MaterialUploader'
import RecognitionResultPanel from '../components/RecognitionResultPanel'
import FieldEditor from '../components/FieldEditor'
import GenerateResult from '../components/GenerateResult'
import { getTemplates } from '../api/templateApi'
import { createTask, preview, generate } from '../api/reimbursementApi'

const { Title, Text } = Typography

const SCENARIO_OPTIONS = [
  { value: 'travel', label: '差旅报销' },
  { value: 'reception', label: '接待报销' },
  { value: 'office_purchase', label: '办公采购报销' },
]

const SCENARIO_LABEL = { travel: '差旅报销', reception: '接待报销', office_purchase: '办公采购报销' }

const steps = [
  { title: '选择类型', icon: <SelectOutlined /> },
  { title: '上传材料', icon: <UploadOutlined /> },
  { title: 'AI 识别', icon: <ScanOutlined /> },
  { title: '填写确认', icon: <EditOutlined /> },
  { title: '生成文档', icon: <FileZipOutlined /> },
]

export default function ExpensePage() {
  const [current, setCurrent] = useState(0)
  const [loading, setLoading] = useState(false)

  // 步骤 1：选择
  const [scenarioType, setScenarioType] = useState(null)
  const [templates, setTemplates] = useState([])                // 当前场景下的所有模板
  const [selectedTemplateIds, setSelectedTemplateIds] = useState([]) // 勾选的模板 ID

  // 步骤 2：材料
  const [uploadedMaterials, setUploadedMaterials] = useState([])

  // 步骤 3：识别结果
  const [previewData, setPreviewData] = useState(null)

  // 步骤 4：字段编辑
  const [formFields, setFormFields] = useState([])

  // 步骤 5：生成结果
  const [generateResult, setGenerateResult] = useState(null)

  // 任务 ID
  const [taskId, setTaskId] = useState(null)

  // 选择场景后加载该场景的模板
  const loadTemplates = useCallback(async (type) => {
    if (!type) return
    try {
      const data = await getTemplates(type)
      const list = data || []
      setTemplates(list)
      // 默认全选
      setSelectedTemplateIds(list.map((t) => t.id))
    } catch {
      // handled
    }
  }, [])

  // 场景切换时重置模板选择
  function handleScenarioChange(v) {
    setScenarioType(v)
    setSelectedTemplateIds([])
    setTemplates([])
    setTaskId(null)
    loadTemplates(v)
  }

  function handleToggleTemplate(templateId) {
    setSelectedTemplateIds((prev) =>
      prev.includes(templateId)
        ? prev.filter((id) => id !== templateId)
        : [...prev, templateId]
    )
  }

  function handleToggleAll(checked) {
    setSelectedTemplateIds(checked ? templates.map((t) => t.id) : [])
  }

  // 步骤 1 → 2
  async function handleStartExpense() {
    if (!scenarioType) {
      message.warning('请选择报销类型')
      return
    }
    if (!selectedTemplateIds.length) {
      message.warning('请至少选择一个模板')
      return
    }
    setLoading(true)
    try {
      const task = await createTask({
        user_id: 1,
        template_id: selectedTemplateIds[0],
        scenario_type: scenarioType,
      })
      setTaskId(task.id)
      setCurrent(1)
    } catch {
      // handled
    } finally {
      setLoading(false)
    }
  }

  // 步骤 2 → 3
  function handleMaterialsUploaded(materials) {
    setUploadedMaterials((prev) => {
      const existingIds = new Set(prev.map((m) => m.id))
      const newMats = materials.filter((m) => !existingIds.has(m.id))
      return [...prev, ...newMats]
    })
  }

  async function handleStartPreview() {
    if (!uploadedMaterials.length) {
      message.warning('请至少上传一份佐证材料')
      return
    }
    setLoading(true)
    try {
      const data = await preview({
        user_id: 1,
        task_id: taskId,
        template_ids: selectedTemplateIds,
        scenario_type: scenarioType,
        material_ids: uploadedMaterials.map((m) => m.id),
      })
      setPreviewData(data)
      setFormFields(data.form_fields || [])
      setCurrent(2)
    } catch {
      // handled
    } finally {
      setLoading(false)
    }
  }

  // 步骤 3 → 4
  function handleConfirmRecognition() {
    setCurrent(3)
  }

  // 步骤 4 → 5
  function handleFieldsChange(fields) {
    setFormFields(fields)
  }

  async function handleGenerate() {
    const missing = formFields.filter((f) => f.required && !f.value)
    if (missing.length) {
      message.error(`还有 ${missing.length} 个必填字段未填写`)
      return
    }
    setLoading(true)
    try {
      const data = await generate({
        task_id: taskId,
        template_ids: selectedTemplateIds,
        form_fields: formFields,
      })
      setGenerateResult(data)
      setCurrent(4)
      message.success('文档生成成功！')
    } catch {
      // handled
    } finally {
      setLoading(false)
    }
  }

  // 重置
  function handleReset() {
    setCurrent(0)
    setScenarioType(null)
    setTemplates([])
    setSelectedTemplateIds([])
    setUploadedMaterials([])
    setPreviewData(null)
    setFormFields([])
    setGenerateResult(null)
    setTaskId(null)
  }

  const allChecked = templates.length > 0 && selectedTemplateIds.length === templates.length
  const indeterminate = selectedTemplateIds.length > 0 && selectedTemplateIds.length < templates.length

  return (
    <div>
      <Title level={4}>智能报销</Title>
      <Steps current={current} items={steps} style={{ marginBottom: 32 }} />

      <Spin spinning={loading}>
        {/* 步骤 0：选择报销类型和模板 */}
        {current === 0 && (
          <Card>
            <Title level={5}>选择报销类型与模板</Title>
            <Divider />
            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>第一步：选择报销类型</Text>
              <Select
                value={scenarioType}
                onChange={handleScenarioChange}
                options={SCENARIO_OPTIONS}
                placeholder="请选择报销类型"
                style={{ width: '100%' }}
                size="large"
              />
            </div>

            {scenarioType && (
              <div>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>
                  第二步：选择要填写的表格（默认全选，可取消勾选）
                </Text>
                {templates.length === 0 ? (
                  <Empty
                    description={`暂无「${SCENARIO_LABEL[scenarioType] || scenarioType}」类型的模板，请先在「模板管理」中上传`}
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                ) : templates.length === 1 ? (
                  // 单模板直接展示已选卡片
                  <Card size="small" style={{ background: '#f6ffed', borderColor: '#b7eb8f' }}>
                    <Space>
                      <FileWordOutlined style={{ fontSize: 20, color: '#1677ff' }} />
                      <div>
                        <Text strong>{templates[0].name}</Text>
                        {templates[0].description && (
                          <>
                            <br />
                            <Text type="secondary" style={{ fontSize: 12 }}>{templates[0].description}</Text>
                          </>
                        )}
                      </div>
                      <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 18 }} />
                    </Space>
                  </Card>
                ) : (
                  // 多模板展示勾选列表
                  <Card size="small" style={{ background: '#fafafa' }}>
                    <div style={{ marginBottom: 8 }}>
                      <Checkbox
                        checked={allChecked}
                        indeterminate={indeterminate}
                        onChange={(e) => handleToggleAll(e.target.checked)}
                      >
                        <Text strong>全选</Text>
                      </Checkbox>
                      <Tag color="blue" style={{ marginLeft: 8 }}>
                        {selectedTemplateIds.length} / {templates.length} 个模板
                      </Tag>
                    </div>
                    <Row gutter={[8, 8]}>
                      {templates.map((t) => (
                        <Col key={t.id}>
                          <Checkbox
                            checked={selectedTemplateIds.includes(t.id)}
                            onChange={() => handleToggleTemplate(t.id)}
                          >
                            <Space size={4}>
                              <FileWordOutlined style={{ color: '#1677ff' }} />
                              <span>{t.name}</span>
                            </Space>
                          </Checkbox>
                        </Col>
                      ))}
                    </Row>
                  </Card>
                )}
              </div>
            )}

            <div style={{ marginTop: 24, textAlign: 'right' }}>
              <Button type="primary" size="large" onClick={handleStartExpense}>
                开始报销
              </Button>
            </div>
          </Card>
        )}

        {/* 步骤 1：上传材料 */}
        {current === 1 && (
          <Card>
            <Title level={5}>上传佐证材料</Title>
            <Divider />
            <MaterialUploader
              taskId={taskId}
              userId={1}
              onUploadComplete={handleMaterialsUploaded}
            />
            {uploadedMaterials.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <Text type="secondary">已上传 {uploadedMaterials.length} 份材料</Text>
              </div>
            )}
            <div style={{ marginTop: 24, textAlign: 'right' }}>
              <Space>
                <Button onClick={() => setCurrent(0)}>上一步</Button>
                <Button type="primary" size="large" onClick={handleStartPreview}>
                  开始识别
                </Button>
              </Space>
            </div>
          </Card>
        )}

        {/* 步骤 2：AI 识别结果 */}
        {current === 2 && previewData && (
          <Card>
            <Title level={5}>AI 识别结果</Title>
            <Divider />
            <RecognitionResultPanel
              materials={previewData.materials_summary}
              formFields={previewData.form_fields}
            />
            <div style={{ marginTop: 24, textAlign: 'right' }}>
              <Space>
                <Button onClick={() => setCurrent(1)}>上一步</Button>
                <Button type="primary" size="large" onClick={handleConfirmRecognition}>
                  确认识别结果，去填写
                </Button>
              </Space>
            </div>
          </Card>
        )}

        {/* 步骤 3：字段编辑与补齐 */}
        {current === 3 && (
          <Card>
            <Title level={5}>填写并确认报销信息</Title>
            <Divider />
            <FieldEditor
              fields={formFields}
              onChange={handleFieldsChange}
            />
            <div style={{ marginTop: 24, textAlign: 'right' }}>
              <Space>
                <Button onClick={() => setCurrent(2)}>上一步</Button>
                <Button type="primary" size="large" onClick={handleGenerate}>
                  确认并生成文档
                </Button>
              </Space>
            </div>
          </Card>
        )}

        {/* 步骤 4：生成结果 */}
        {current === 4 && generateResult && (
          <Card>
            <Title level={5}>文档生成完成</Title>
            <Divider />
            <GenerateResult result={generateResult} />
            <div style={{ marginTop: 24, textAlign: 'center' }}>
              <Space size="middle">
                <Button size="large" onClick={() => setCurrent(3)}>
                  返回修改
                </Button>
                <Button type="primary" size="large" onClick={handleReset}>
                  发起新的报销
                </Button>
              </Space>
            </div>
          </Card>
        )}
      </Spin>
    </div>
  )
}
