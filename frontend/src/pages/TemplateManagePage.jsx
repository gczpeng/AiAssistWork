import { useEffect, useState } from 'react'
import {
  Table, Button, Space, Modal, Form, Input, Select, Upload, message, Card,
  Typography, Tag, Switch, Divider, Badge, Empty, Alert, Spin, Popconfirm,
} from 'antd'
import {
  PlusOutlined, UploadOutlined, DeleteOutlined, FileWordOutlined,
  ThunderboltOutlined, DownloadOutlined,
} from '@ant-design/icons'
import {
  getTemplates, uploadTemplate, getTemplateFields, updateTemplateFields,
  analyzeTemplate, analyzeExistingTemplate, deleteTemplate, updateTemplate,
  downloadTemplateFile,
} from '../api/templateApi'

const { Title, Text, Paragraph } = Typography

const SCENARIO_OPTIONS = [
  { value: 'travel', label: '差旅报销' },
  { value: 'reception', label: '接待报销' },
  { value: 'office_purchase', label: '办公采购报销' },
]

const SOURCE_TYPE_OPTIONS = [
  { value: 'profile', label: '个人档案' },
  { value: 'ai', label: 'AI识别' },
  { value: 'manual', label: '手工填写' },
  { value: 'mixed', label: '混合' },
]

const FIELD_TYPE_OPTIONS = [
  { value: 'text', label: '文本' },
  { value: 'date', label: '日期' },
  { value: 'number', label: '数字' },
  { value: 'select', label: '下拉选择' },
  { value: 'textarea', label: '多行文本' },
]

const SCENARIO_LABEL = { travel: '差旅报销', reception: '接待报销', office_purchase: '办公采购' }
const SCENARIO_COLOR = { travel: 'blue', reception: 'green', office_purchase: 'orange' }

export default function TemplateManagePage() {
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(false)

  // 上传模板弹窗
  const [uploadModalOpen, setUploadModalOpen] = useState(false)
  const [uploadForm] = Form.useForm()
  const [fileList, setFileList] = useState([])

  // 字段配置弹窗
  const [fieldModalOpen, setFieldModalOpen] = useState(false)
  const [currentTemplateId, setCurrentTemplateId] = useState(null)
  const [currentTemplateName, setCurrentTemplateName] = useState('')
  const [fieldRows, setFieldRows] = useState([])
  const [analyzing, setAnalyzing] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    try {
      const data = await getTemplates(null, true) // 加载全部模板（含停用）
      setTemplates(data || [])
    } catch {
      // handled
    } finally {
      setLoading(false)
    }
  }

  // ── 模板上传 ──

  function openUploadModal() {
    uploadForm.resetFields()
    setFileList([])
    setUploadModalOpen(true)
  }

  async function handleUploadSubmit() {
    try {
      const values = await uploadForm.validateFields()
      if (!fileList.length) {
        message.warning('请选择 Word 模板文件')
        return
      }
      const formData = new FormData()
      formData.append('file', fileList[0])
      formData.append('name', values.name)
      formData.append('module', 'reimbursement')
      if (values.description) formData.append('description', values.description)
      if (values.scenario_type) formData.append('scenario_type', values.scenario_type)

      const templateData = await uploadTemplate(formData)
      message.success('模板上传成功')
      setUploadModalOpen(false)
      await loadData()

      // 自动识别字段
      if (templateData?.id) {
        await autoAnalyzeFields(templateData.id, templateData.name, fileList[0])
      }
    } catch {
      // handled
    }
  }

  // ── 字段配置 ──

  async function autoAnalyzeFields(templateId, templateName, file) {
    setAnalyzing(true)
    setCurrentTemplateId(templateId)
    setCurrentTemplateName(templateName)
    try {
      const detected = await analyzeTemplate(file)
      if (detected && detected.length > 0) {
        setFieldRows(detected.map((f, idx) => ({ ...f, tempId: Date.now() + idx })))
        message.success(`自动识别到 ${detected.length} 个可填写字段`)
        setFieldModalOpen(true)
      } else {
        message.info('未自动识别到字段，请手动配置')
        setFieldRows([createEmptyFieldRow()])
        setFieldModalOpen(true)
      }
    } catch {
      message.info('自动识别失败，请手动配置字段')
      setFieldRows([createEmptyFieldRow()])
      setFieldModalOpen(true)
    } finally {
      setAnalyzing(false)
    }
  }

  async function handleAutoDetect() {
    setAnalyzing(true)
    try {
      const detected = await analyzeExistingTemplate(currentTemplateId)
      if (detected && detected.length > 0) {
        setFieldRows(detected.map((f, idx) => ({ ...f, tempId: Date.now() + idx })))
        message.success(`识别到 ${detected.length} 个可填写字段`)
      } else {
        message.info('未识别到可填写字段，请手动添加')
      }
    } catch {
      message.error('自动识别失败，请手动配置')
    } finally {
      setAnalyzing(false)
    }
  }

  async function openFieldEditor(template) {
    setCurrentTemplateId(template.id)
    setCurrentTemplateName(template.name)
    try {
      const data = await getTemplateFields(template.id)
      if (data && data.length) {
        setFieldRows(data.map((f) => ({ ...f, tempId: f.id })))
      } else {
        setFieldRows([createEmptyFieldRow()])
      }
      setFieldModalOpen(true)
    } catch {
      setFieldRows([createEmptyFieldRow()])
      setFieldModalOpen(true)
    }
  }

  function createEmptyFieldRow() {
    return {
      tempId: Date.now() + Math.random(),
      field_key: '',
      field_label: '',
      placeholder: '',
      required: false,
      source_type: 'manual',
      field_type: 'text',
    }
  }

  function updateFieldRow(tempId, key, value) {
    setFieldRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, [key]: value } : r)),
    )
  }

  function addFieldRow() {
    setFieldRows((prev) => [...prev, createEmptyFieldRow()])
  }

  function removeFieldRow(tempId) {
    setFieldRows((prev) => prev.filter((r) => r.tempId !== tempId))
  }

  async function saveFields() {
    const validRows = fieldRows.filter((r) => r.field_key && r.field_label)
    if (!validRows.length) {
      message.warning('请至少配置一个字段')
      return
    }
    try {
      await updateTemplateFields(
        currentTemplateId,
        validRows.map((r, idx) => ({
          field_key: r.field_key,
          field_label: r.field_label,
          placeholder: r.placeholder || `{{${r.field_key}}}`,
          required: r.required,
          source_type: r.source_type,
          field_type: r.field_type,
          sort_order: idx,
        })),
      )
      message.success('字段配置已保存')
      setFieldModalOpen(false)
    } catch {
      // handled
    }
  }

  // ── 模板操作（删除/启停/下载）──

  async function handleDeleteTemplate(template) {
    try {
      await deleteTemplate(template.id)
      message.success('模板已删除')
      await loadData()
    } catch {
      // handled
    }
  }

  async function handleToggleActive(template) {
    try {
      await updateTemplate(template.id, { is_active: !template.is_active })
      await loadData()
    } catch {
      // handled
    }
  }

  async function handleDownload(template) {
    try {
      const blob = await downloadTemplateFile(template.id)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${template.name}.docx`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
    } catch {
      message.error('下载失败')
    }
  }

  // ── 按场景类型分组 ──

  const groupedTemplates = {}
  templates.forEach((t) => {
    const key = t.scenario_type || '通用'
    if (!groupedTemplates[key]) groupedTemplates[key] = []
    groupedTemplates[key].push(t)
  })

  const templateColumns = [
    {
      title: '模板',
      key: 'template',
      render: (_, record) => (
        <Space>
          <FileWordOutlined style={{ fontSize: 20, color: '#1677ff' }} />
          <div>
            <div><Text strong>{record.name}</Text></div>
            {record.description && (
              <div><Text type="secondary" style={{ fontSize: 12 }}>{record.description}</Text></div>
            )}
          </div>
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      width: 80,
      render: (v, record) => (
        <Tag
          color={v ? 'green' : 'default'}
          style={{ cursor: 'pointer' }}
          onClick={() => handleToggleActive(record)}
        >
          {v ? '启用' : '停用'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 260,
      render: (_, record) => (
        <Space size="small">
          <Button size="small" type="link" onClick={() => openFieldEditor(record)}>配置字段</Button>
          <Button size="small" type="link" icon={<DownloadOutlined />} onClick={() => handleDownload(record)}>下载</Button>
          <Popconfirm
            title={`确定删除「${record.name}」？`}
            onConfirm={() => handleDeleteTemplate(record)}
            okText="删除"
            cancelText="取消"
          >
            <Button size="small" type="link" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>模板管理</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={openUploadModal}>
          上传模板
        </Button>
      </div>

      <Paragraph type="secondary">
        每种报销类型可对应多个不同格式的申请单模板，分别上传并配置各自的字段映射。
      </Paragraph>

      <Spin spinning={loading}>
        {templates.length === 0 && !loading ? (
          <Card>
            <Empty description="暂无模板，请点击「上传模板」添加" />
          </Card>
        ) : (
          Object.entries(groupedTemplates).map(([scenarioKey, groupTemplates]) => (
            <Card
              key={scenarioKey}
              title={
                <Space>
                  <Tag color={SCENARIO_COLOR[scenarioKey] || 'default'}>
                    {SCENARIO_LABEL[scenarioKey] || scenarioKey}
                  </Tag>
                  <Badge count={groupTemplates.length} style={{ backgroundColor: '#1677ff' }} />
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    {groupTemplates.length} 个模板
                  </Text>
                </Space>
              }
              size="small"
              style={{ marginBottom: 16 }}
            >
              <Table
                columns={templateColumns}
                dataSource={groupTemplates}
                rowKey="id"
                loading={loading}
                pagination={false}
                size="small"
              />
            </Card>
          ))
        )}
      </Spin>

      {/* 上传模板弹窗 */}
      <Modal
        title="上传 Word 模板"
        open={uploadModalOpen}
        onOk={handleUploadSubmit}
        onCancel={() => { setUploadModalOpen(false); uploadForm.resetFields(); setFileList([]) }}
        okText="上传"
      >
        <Form form={uploadForm} layout="vertical">
          <Form.Item label="报销类型" name="scenario_type" rules={[{ required: true, message: '请选择报销类型' }]}>
            <Select options={SCENARIO_OPTIONS} placeholder="选择报销类型" />
          </Form.Item>
          <Form.Item label="模板名称" name="name" rules={[{ required: true, message: '请输入模板名称' }]}>
            <Input placeholder="如：差旅报销申请表（格式A）" />
          </Form.Item>
          <Form.Item label="模板说明" name="description">
            <Input.TextArea
              placeholder="描述此模板的用途和格式特点，方便区分同类型下的不同申请单"
              rows={2}
            />
          </Form.Item>
          <Form.Item label="Word 模板文件" required>
            <Upload
              beforeUpload={(file) => { setFileList([file]); return false }}
              onRemove={() => setFileList([])}
              fileList={fileList}
              maxCount={1}
              accept=".docx"
            >
              <Button icon={<UploadOutlined />}>选择 .docx 文件</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>

      {/* 字段配置弹窗 */}
      <Modal
        title={`配置字段映射 — ${currentTemplateName}`}
        open={fieldModalOpen}
        onOk={saveFields}
        onCancel={() => setFieldModalOpen(false)}
        okText="保存配置"
        width={950}
      >
        <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: '#888' }}>
            占位符格式：<code>{'{{field_key}}'}</code>，如未填写则自动生成。
          </span>
          <Button
            type="primary"
            ghost
            icon={<ThunderboltOutlined />}
            onClick={handleAutoDetect}
            loading={analyzing}
          >
            智能识别字段
          </Button>
        </div>

        {fieldRows.length > 0 && (
          <Alert
            type="info"
            showIcon
            message={`已配置 ${fieldRows.length} 个字段${
              fieldRows.some((r) => r.source_type === 'profile') ? '（蓝色=来自档案，绿色=AI识别，手动字段需用户填写）' : ''
            }`}
            style={{ marginBottom: 12 }}
          />
        )}

        <Spin spinning={analyzing} tip="正在分析模板结构...">
          {fieldRows.map((row) => {
            const sourceTag = {
              profile: { color: 'blue', text: '📌 个人档案' },
              ai: { color: 'green', text: '🤖 AI识别' },
              manual: { color: 'default', text: '✏️ 手动填写' },
              mixed: { color: 'orange', text: '🔀 混合' },
            }[row.source_type] || { color: 'default', text: row.source_type }

            return (
              <Card key={row.tempId} size="small" style={{ marginBottom: 8 }}>
                <Space wrap size="small" align="center">
                  <Tag color={sourceTag.color} style={{ minWidth: 90, textAlign: 'center' }}>{sourceTag.text}</Tag>
                  <Input
                    placeholder="字段标签 (如 申请人)"
                    value={row.field_label}
                    onChange={(e) => updateFieldRow(row.tempId, 'field_label', e.target.value)}
                    style={{ width: 130 }}
                  />
                  <Select
                    value={row.source_type}
                    onChange={(v) => updateFieldRow(row.tempId, 'source_type', v)}
                    options={SOURCE_TYPE_OPTIONS}
                    style={{ width: 100 }}
                  />
                  <Select
                    value={row.field_type}
                    onChange={(v) => updateFieldRow(row.tempId, 'field_type', v)}
                    options={FIELD_TYPE_OPTIONS}
                    style={{ width: 90 }}
                  />
                  <Switch
                    checkedChildren="必填"
                    unCheckedChildren="选填"
                    checked={row.required}
                    onChange={(v) => updateFieldRow(row.tempId, 'required', v)}
                  />
                  <Button
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => removeFieldRow(row.tempId)}
                  />
                </Space>
              </Card>
            )
          })}
        </Spin>
        <Button type="dashed" block icon={<PlusOutlined />} onClick={addFieldRow} style={{ marginTop: 8 }}>
          手动添加字段
        </Button>
      </Modal>
    </div>
  )
}
