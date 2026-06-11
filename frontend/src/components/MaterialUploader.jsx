import { Upload, message } from 'antd'
import { InboxOutlined } from '@ant-design/icons'
import client from '../api/client'

const { Dragger } = Upload

export default function MaterialUploader({ onUploadComplete, taskId, userId }) {
  const handleUpload = async (options) => {
    const { file, onSuccess, onError } = options

    const formData = new FormData()
    formData.append('files', file)
    if (taskId) formData.append('task_id', taskId)
    formData.append('user_id', userId || 1)

    try {
      const data = await client.post('/materials/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      onSuccess(data, file)
      message.success(`${file.name} 上传成功`)
    } catch (err) {
      onError(err)
      message.error(`${file.name} 上传失败`)
    }
  }

  return (
    <Dragger
      multiple
      customRequest={handleUpload}
      accept="image/*,.pdf"
      onChange={({ fileList }) => {
        if (onUploadComplete) {
          const uploaded = fileList
            .filter((f) => f.status === 'done')
            .map((f) => f.response?.[0] || f.response)
            .filter(Boolean)
          if (uploaded.length) onUploadComplete(uploaded)
        }
      }}
      listType="text"
    >
      <p className="ant-upload-drag-icon">
        <InboxOutlined />
      </p>
      <p className="ant-upload-text">点击或拖拽文件到此区域上传佐证材料</p>
      <p className="ant-upload-hint">支持图片（JPG/PNG）和 PDF 文件，支持多选</p>
    </Dragger>
  )
}
