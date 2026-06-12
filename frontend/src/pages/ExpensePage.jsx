import { useState, useEffect } from 'react'
import {
  Steps, Button, Card, Select, Space, message, Spin, Result, Divider, Row, Col, Typography, Tag, Empty,
} from 'antd'
import {
  SelectOutlined, UploadOutlined, ScanOutlined, EditOutlined, FileZipOutlined, FileWordOutlined, CheckCircleOutlined,
} from '@ant-design/icons'
import MaterialUploader from '../components/MaterialUploader'
import RecognitionResultPanel from '../components/RecognitionResultPanel'
import FieldEditor from '../components/FieldEditor'
import GenerateResult from '../components/GenerateResult'
import { getTemplates } from '../api/templateApi'
import { createTask, preview, generate } from '../api/reimbursementApi'
import client from '../api/client'

const { Title, Text } = Typography

const SCENARIO_OPTIONS = [
  { value: 'travel', label: '差旅报销' },
  { value: 'reception', label: '接待报销' },
  { value: 'office_purchase', label: '办公采购报销' },
]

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
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const [templates, setTemplates] = useState([])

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

  useEffect(() => {
    loadTemplates()
  }, [])

  async function loadTemplates() {
    try {
      const data = await getTemplates()
      setTemplates(data || [])
    } catch {
      // handled
    }
  }

  // 步骤 1 → 2
  async function handleStartExpense() {
    if (!scenarioType || !selectedTemplate) {
      message.warning('请选择报销类型和模板')
      return
    }
    setLoading(true)
    try {
      const task = await createTask({
        user_id: 1,
        template_id: selectedTemplate,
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
        template_id: selectedTemplate,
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
        template_id: selectedTemplate,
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
    setSelectedTemplate(null)
    setUploadedMaterials([])
    setPreviewData(null)
    setFormFields([])
    setGenerateResult(null)
    setTaskId(null)
  }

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
                onChange={(v) => { setScenarioType(v); setSelectedTemplate(null); setTaskId(null) }}
                options={SCENARIO_OPTIONS}
                placeholder="请选择报销类型"
                style={{ width: '100%' }}
                size="large"
              />
            </div>

            {scenarioType && (
              <div>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>第二步：选择申请单模板</Text>
                {(() => {
                  const matchedTemplates = templates.filter((t) => t.scenario_type === scenarioType)
                  if (!matchedTemplates.length) {
                    return (
                      <Empty
                        description="该类型暂无模板，请先在「模板管理」中上传"
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                      >
                        <Button type="primary" onClick={() => window.location.hash = '/templates'}>
                          去上传模板
                        </Button>
                      </Empty>
                    )
                  }
                  if (matchedTemplates.length === 1) {
                    // 只有一个模板时直接选中
                    const t = matchedTemplates[0]
                    if (selectedTemplate !== t.id) setSelectedTemplate(t.id)
                    return (
                      <Card size="small" style={{ background: '#f6ffed', borderColor: '#b7eb8f' }}>
                        <Space>
                          <FileWordOutlined style={{ fontSize: 20, color: '#1677ff' }} />
                          <div>
                            <Text strong>{t.name}</Text>
                            {t.description && <><br/><Text type="secondary" style={{ fontSize: 12 }}>{t.description}</Text></>}
                          </div>
                          <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 18 }} />
                        </Space>
                      </Card>
                    )
                  }
                  // 多个模板时用卡片选择
                  return (
                    <Row gutter={[12, 12]}>
                      {matchedTemplates.map((t) => (
                        <Col span={8} key={t.id}>
                          <Card
                            hoverable
                            size="small"
                            onClick={() => setSelectedTemplate(t.id)}
                            style={{
                              borderColor: selectedTemplate === t.id ? '#1677ff' : '#d9d9d9',
                              background: selectedTemplate === t.id ? '#e6f4ff' : '#fff',
                            }}
                          >
                            <Space direction="vertical" size={4} style={{ width: '100%' }}>
                              <Space>
                                {selectedTemplate === t.id
                                  ? <CheckCircleOutlined style={{ color: '#1677ff', fontSize: 18 }} />
                                  : <FileWordOutlined style={{ fontSize: 18, color: '#999' }} />
                                }
                                <Text strong>{t.name}</Text>
                              </Space>
                              {t.description && (
                                <Text type="secondary" style={{ fontSize: 12 }}>
                                  {t.description}
                                </Text>
                              )}
                            </Space>
                          </Card>
                        </Col>
                      ))}
                    </Row>
                  )
                })()}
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
