import { useEffect, useState } from 'react'
import {
  Card, Button, Upload, Modal, Form, Input, Select, Row, Col, message,
  Empty, Popconfirm, Tabs, Tag, Image, Descriptions
} from 'antd'
import {
  UploadOutlined, PlusOutlined, DeleteOutlined, EyeOutlined,
  MessageOutlined, FileSearchOutlined, FileTextOutlined, PaperClipOutlined
} from '@ant-design/icons'
import type { UploadProps } from 'antd'
import type { Evidence } from '../types'
import { useAppStore } from '../store/app'

const typeConfig = [
  { value: 'chat', label: '聊天截图', icon: MessageOutlined, color: 'blue' },
  { value: 'diagnosis', label: '面诊单', icon: FileSearchOutlined, color: 'green' },
  { value: 'contract', label: '合同/协议', icon: FileTextOutlined, color: 'purple' },
  { value: 'other', label: '其他证据', icon: PaperClipOutlined, color: 'default' },
]

export default function Evidence() {
  const { currentCase, refreshTrigger, triggerRefresh } = useAppStore()
  const [evidences, setEvidences] = useState<Evidence[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [previewEvidence, setPreviewEvidence] = useState<Evidence | null>(null)
  const [form] = Form.useForm()
  const [uploadFile, setUploadFile] = useState<any>(null)

  const loadEvidences = async () => {
    if (!currentCase) return
    const data = await window.electronAPI.getEvidences(currentCase.id)
    setEvidences(data as Evidence[])
  }

  useEffect(() => {
    loadEvidences()
  }, [currentCase, refreshTrigger])

  const handleUpload: UploadProps['customRequest'] = ({ file }) => {
    const f = file as any
    setUploadFile(f)
    form.setFieldsValue({ file_path: f.path || URL.createObjectURL(f), title: f.name })
  }

  const handleAdd = () => {
    setUploadFile(null)
    form.resetFields()
    form.setFieldsValue({ type: 'chat' })
    setModalOpen(true)
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      await window.electronAPI.addEvidence({
        ...values,
        case_id: currentCase?.id,
      })
      message.success('证据添加成功')
      setModalOpen(false)
      triggerRefresh()
      loadEvidences()
    } catch {}
  }

  const handleDelete = async (id: string) => {
    await window.electronAPI.deleteEvidence(id)
    message.success('删除成功')
    loadEvidences()
  }

  const renderList = (type: string) => {
    const list = evidences.filter((e) => e.type === type)
    if (list.length === 0) return <Empty description="暂无该类证据" style={{ padding: '30px 0' }} />
    return (
      <Row gutter={[16, 16]}>
        {list.map((e) => {
          const cfg = typeConfig.find((t) => t.value === e.type)!
          const Icon = cfg.icon
          return (
            <Col key={e.id} xs={24} sm={12} md={8} lg={6}>
              <div className="evidence-card">
                <div className="evidence-thumb">
                  {e.file_path && /\.(jpg|jpeg|png|gif|webp)$/i.test(e.file_path) ? (
                    <Image
                      src={e.file_path}
                      alt={e.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      preview={false}
                    />
                  ) : (
                    <div style={{ textAlign: 'center' }}>
                      <Icon style={{ fontSize: 36, color: '#bfbfbf' }} />
                      <div style={{ marginTop: 8, fontSize: 12 }}>
                        {e.file_path ? '点击查看文件' : '无附件'}
                      </div>
                    </div>
                  )}
                </div>
                <div className="evidence-info">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <Tag color={cfg.color}>{cfg.label}</Tag>
                    <span style={{ fontSize: 11, color: '#bfbfbf' }}>
                      {new Date(e.created_at).toLocaleDateString('zh-CN')}
                    </span>
                  </div>
                  <div style={{ fontWeight: 500, marginBottom: 4, fontSize: 13 }}>{e.title}</div>
                  {e.description && (
                    <div style={{ fontSize: 12, color: '#8c8c8c', marginBottom: 8 }}>
                      {e.description.length > 40 ? e.description.slice(0, 40) + '...' : e.description}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 4 }}>
                    <Button
                      size="small"
                      type="link"
                      icon={<EyeOutlined />}
                      onClick={() => setPreviewEvidence(e)}
                      style={{ padding: 0 }}
                    >
                      查看
                    </Button>
                    <Popconfirm title="确定删除？" onConfirm={() => handleDelete(e.id)}>
                      <Button size="small" type="link" danger icon={<DeleteOutlined />} style={{ padding: 0 }}>
                        删除
                      </Button>
                    </Popconfirm>
                  </div>
                </div>
              </div>
            </Col>
          )
        })}
      </Row>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div className="page-title" style={{ marginBottom: 0 }}>
          证据摘录管理
          <Tag color="blue" style={{ marginLeft: 8 }}>共 {evidences.length} 份</Tag>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          添加证据
        </Button>
      </div>

      <div className="page-card">
        <Tabs
          items={typeConfig.map((cfg) => {
            const Icon = cfg.icon
            return {
              key: cfg.value,
              label: (
                <span>
                  <Icon style={{ marginRight: 4 }} />
                  {cfg.label}
                  <Tag style={{ marginLeft: 6 }} color={cfg.color}>
                    {evidences.filter((e) => e.type === cfg.value).length}
                  </Tag>
                </span>
              ),
              children: renderList(cfg.value),
            }
          })}
        />
      </div>

      <Modal
        title="添加证据"
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        okText="保存"
        cancelText="取消"
        width={560}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="type" label="证据类型" rules={[{ required: true }]}>
            <Select>
              {typeConfig.map((t) => (
                <Select.Option key={t.value} value={t.value}>{t.label}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="title" label="证据标题" rules={[{ required: true, message: '请输入标题' }]}>
            <Input placeholder="如：2024-01-15 微信聊天记录" />
          </Form.Item>
          <Form.Item name="file_path" label="上传文件">
            <Upload customRequest={handleUpload} showUploadList={false} accept="image/*,.pdf,.doc,.docx">
              <Button icon={<UploadOutlined />}>
                {uploadFile ? uploadFile.name : '选择文件（聊天截图、面诊单扫描件等）'}
              </Button>
            </Upload>
          </Form.Item>
          <Form.Item name="description" label="证据说明">
            <Input.TextArea rows={3} placeholder="请简要描述该证据的关键信息，如聊天时间、涉及人员、核心内容等..." />
          </Form.Item>
          <Form.Item name="content" label="文字摘录（可选）">
            <Input.TextArea rows={4} placeholder="可直接粘贴或录入文字内容，方便检索..." />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="证据详情"
        open={!!previewEvidence}
        onCancel={() => setPreviewEvidence(null)}
        footer={null}
        width={720}
      >
        {previewEvidence && (
          <div>
            <Descriptions column={1} size="small" bordered style={{ marginBottom: 16 }}>
              <Descriptions.Item label="证据类型">
                {typeConfig.find((t) => t.value === previewEvidence.type)?.label}
              </Descriptions.Item>
              <Descriptions.Item label="证据标题">{previewEvidence.title}</Descriptions.Item>
              <Descriptions.Item label="上传时间">
                {new Date(previewEvidence.created_at).toLocaleString('zh-CN')}
              </Descriptions.Item>
              {previewEvidence.description && (
                <Descriptions.Item label="证据说明">{previewEvidence.description}</Descriptions.Item>
              )}
            </Descriptions>
            {previewEvidence.file_path && /\.(jpg|jpeg|png|gif|webp)$/i.test(previewEvidence.file_path) && (
              <Card size="small" title="图片预览">
                <Image src={previewEvidence.file_path} style={{ maxWidth: '100%' }} />
              </Card>
            )}
            {previewEvidence.content && (
              <Card size="small" title="文字摘录" style={{ marginTop: 12 }}>
                <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, color: '#595959' }}>
                  {previewEvidence.content}
                </div>
              </Card>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
