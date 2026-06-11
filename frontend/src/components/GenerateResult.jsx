import { Result, Button, Card, List, Typography, Space, Tag } from 'antd'
import { DownloadOutlined, CheckCircleOutlined, FileZipOutlined, FileWordOutlined, FilePdfOutlined } from '@ant-design/icons'
import { downloadFile } from '../api/reimbursementApi'

const { Text, Paragraph } = Typography

const FILE_TYPE_ICON = {
  docx: <FileWordOutlined style={{ fontSize: 24, color: '#1677ff' }} />,
  pdf: <FilePdfOutlined style={{ fontSize: 24, color: '#ff4d4f' }} />,
  zip: <FileZipOutlined style={{ fontSize: 24, color: '#fa8c16' }} />,
}

const FILE_TYPE_LABEL = {
  docx: 'Word 文档',
  pdf: 'PDF 文档',
  zip: 'ZIP 材料包',
}

export default function GenerateResult({ result }) {
  if (!result) return null

  const allFiles = [...(result.files || [])]
  if (result.zip_file) {
    // 避免重复
    if (!allFiles.find((f) => f.id === result.zip_file.id)) {
      allFiles.push(result.zip_file)
    }
  }

  return (
    <div>
      <Result
        status="success"
        title="文档生成完成"
        subTitle={`报销任务 #${result.task_id} 的文档已成功生成，点击下方按钮下载。`}
        icon={<CheckCircleOutlined />}
      />

      {allFiles.length > 0 && (
        <Card title="生成文件" style={{ maxWidth: 500, margin: '0 auto' }}>
          <List
            dataSource={allFiles}
            renderItem={(file) => (
              <List.Item
                actions={[
                  <Button
                    key="download"
                    type="link"
                    icon={<DownloadOutlined />}
                    href={downloadFile(file.id)}
                    target="_blank"
                  >
                    下载
                  </Button>,
                ]}
              >
                <List.Item.Meta
                  avatar={FILE_TYPE_ICON[file.file_type] || FILE_TYPE_ICON.docx}
                  title={file.file_name}
                  description={<Tag>{FILE_TYPE_LABEL[file.file_type] || file.file_type}</Tag>}
                />
              </List.Item>
            )}
          />
        </Card>
      )}
    </div>
  )
}
