import { useEffect, useRef, useState } from 'react'
import {
  Card, Button, Upload, Input, Select, Tag, Space, Modal, Form,
  List, Avatar, message, Divider, Tooltip, Badge, Empty, Row, Col
} from 'antd'
import {
  PlayCircleOutlined, PauseCircleOutlined, UploadOutlined,
  PlusOutlined, DeleteOutlined, SendOutlined, ExclamationCircleOutlined,
  CheckCircleOutlined, WarningOutlined
} from '@ant-design/icons'
import type { UploadProps } from 'antd'
import type { Recording, TimelineNode, NodeComment, NodeType, RiskLevel } from '../types'
import { useAppStore } from '../store/app'

const nodeTypeOptions: { label: string; value: NodeType; color: string }[] = [
  { label: '承诺效果', value: 'promise', color: 'blue' },
  { label: '退款条件', value: 'refund', color: 'orange' },
  { label: '医生资质', value: 'qualification', color: 'purple' },
  { label: '术后风险', value: 'risk', color: 'red' },
  { label: '其他', value: 'other', color: 'default' },
]

const riskLevelConfig: Record<RiskLevel, { label: string; color: string; icon: any }> = {
  normal: { label: '正常', color: 'success', icon: CheckCircleOutlined },
  warning: { label: '关注', color: 'warning', icon: WarningOutlined },
  danger: { label: '风险', color: 'error', icon: ExclamationCircleOutlined },
}

function formatTime(sec: number) {
  if (!sec || isNaN(sec)) return '00:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function Timeline() {
  const { currentCase, refreshTrigger, triggerRefresh } = useAppStore()
  const [recordings, setRecordings] = useState<Recording[]>([])
  const [currentRecording, setCurrentRecording] = useState<Recording | null>(null)
  const [nodes, setNodes] = useState<TimelineNode[]>([])
  const [expandedNode, setExpandedNode] = useState<string | null>(null)
  const [nodeComments, setNodeComments] = useState<Record<string, NodeComment[]>>({})
  const [nodeModalOpen, setNodeModalOpen] = useState(false)
  const [editingNode, setEditingNode] = useState<TimelineNode | null>(null)
  const [currentTime, setCurrentTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({})
  const [commentAuthors, setCommentAuthors] = useState<Record<string, string>>({})
  const [commentRoles, setCommentRoles] = useState<Record<string, string>>({})
  const audioRef = useRef<HTMLAudioElement>(null)
  const waveformRef = useRef<HTMLDivElement>(null)
  const [form] = Form.useForm()

  const loadRecordings = async () => {
    if (!currentCase) return
    const data = await window.electronAPI.getRecordings(currentCase.id)
    setRecordings(data as Recording[])
    if (data.length > 0 && !currentRecording) {
      setCurrentRecording(data[0])
    }
  }

  const loadNodes = async () => {
    if (!currentRecording) {
      setNodes([])
      return
    }
    const data = await window.electronAPI.getTimelineNodes(currentRecording.id)
    setNodes(data as TimelineNode[])
  }

  const loadComments = async (nodeId: string) => {
    const data = await window.electronAPI.getNodeComments(nodeId)
    setNodeComments((prev) => ({ ...prev, [nodeId]: data as NodeComment[] }))
  }

  useEffect(() => {
    loadRecordings()
  }, [currentCase, refreshTrigger])

  useEffect(() => {
    loadNodes()
  }, [currentRecording])

  const handleUpload: UploadProps['customRequest'] = async ({ file, onSuccess }) => {
    if (!currentCase) return
    const f = file as any
    const recording = await window.electronAPI.addRecording({
      case_id: currentCase.id,
      file_name: f.name,
      file_path: f.path || URL.createObjectURL(f),
      duration: 0,
      source: '上传',
      record_time: new Date().toISOString(),
    })
    message.success('录音上传成功')
    triggerRefresh()
    loadRecordings()
    onSuccess?.(null as any)
  }

  const handleAddNode = () => {
    setEditingNode(null)
    form.resetFields()
    form.setFieldsValue({
      start_time: Math.round(currentTime),
      node_type: 'promise',
      risk_level: 'normal',
      speaker: '咨询师',
    })
    setNodeModalOpen(true)
  }

  const handleEditNode = (node: TimelineNode) => {
    setEditingNode(node)
    form.setFieldsValue(node)
    setNodeModalOpen(true)
  }

  const handleDeleteNode = async (id: string) => {
    await window.electronAPI.deleteTimelineNode(id)
    message.success('节点已删除')
    loadNodes()
  }

  const handleNodeSubmit = async () => {
    try {
      const values = await form.validateFields()
      if (editingNode) {
        await window.electronAPI.updateTimelineNode(editingNode.id, values)
        message.success('节点已更新')
      } else {
        await window.electronAPI.addTimelineNode({
          ...values,
          recording_id: currentRecording?.id,
        })
        message.success('节点已添加')
      }
      setNodeModalOpen(false)
      loadNodes()
    } catch {}
  }

  const handleAddComment = async (nodeId: string) => {
    const content = commentInputs[nodeId]?.trim()
    const author = commentAuthors[nodeId]?.trim() || '匿名'
    if (!content) return
    await window.electronAPI.addNodeComment({
      node_id: nodeId,
      author,
      content,
      role: commentRoles[nodeId] || '质检',
    })
    setCommentInputs((p) => ({ ...p, [nodeId]: '' }))
    loadComments(nodeId)
    message.success('评论已添加')
  }

  const handleSeekTo = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = Math.max(0, time)
      setCurrentTime(time)
    }
  }

  const togglePlay = () => {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
    } else {
      audioRef.current.play().catch(() => {})
    }
    setIsPlaying(!isPlaying)
  }

  const getNodeTypeColor = (type: NodeType) => nodeTypeOptions.find((o) => o.value === type)?.color || 'default'
  const getNodeTypeLabel = (type: NodeType) => nodeTypeOptions.find((o) => o.value === type)?.label || '其他'

  return (
    <div>
      <audio
        ref={audioRef}
        src={currentRecording?.file_path}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      <Row gutter={16}>
        <Col span={6}>
          <Card title="录音列表" size="small" style={{ marginBottom: 16 }} extra={
            <Upload customRequest={handleUpload} showUploadList={false} accept="audio/*">
              <Button type="link" size="small" icon={<UploadOutlined />}>上传</Button>
            </Upload>
          }>
            {recordings.length === 0 ? (
              <Empty description="暂无录音" style={{ padding: '20px 0' }} />
            ) : (
              <List
                size="small"
                dataSource={recordings}
                renderItem={(r) => (
                  <List.Item
                    onClick={() => setCurrentRecording(r)}
                    style={{
                      cursor: 'pointer',
                      padding: '8px 12px',
                      background: currentRecording?.id === r.id ? '#e6f4ff' : 'transparent',
                      borderRadius: 6,
                      marginBottom: 4,
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.file_name}
                      </div>
                      <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 2 }}>
                        {formatTime(r.duration)} · {r.source || '上传'}
                      </div>
                    </div>
                  </List.Item>
                )}
              />
            )}
          </Card>

          <Card title="快速检索" size="small">
            <Space direction="vertical" style={{ width: '100%' }} size="small">
              <Input placeholder="按顾客手机号检索" />
              <Input placeholder="按订单号检索" />
              <Button block type="primary" size="small">检索录音</Button>
            </Space>
          </Card>
        </Col>

        <Col span={18}>
          <div className="waveform-wrapper">
            {currentRecording ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div>
                    <span style={{ fontWeight: 500 }}>{currentRecording.file_name}</span>
                    <Tag style={{ marginLeft: 8 }}>时长: {formatTime(currentRecording.duration)}</Tag>
                  </div>
                  <Space>
                    <Button type="primary" icon={<PlusOutlined />} onClick={handleAddNode}>
                      标记当前节点 ({formatTime(currentTime)})
                    </Button>
                  </Space>
                </div>

                <div
                  ref={waveformRef}
                  style={{
                    height: 100,
                    background: 'linear-gradient(180deg, #e6f4ff 0%, #bae0ff 100%)',
                    borderRadius: 6,
                    position: 'relative',
                    marginBottom: 12,
                    overflow: 'hidden',
                    cursor: 'pointer',
                  }}
                  onClick={(e) => {
                    const rect = (e.target as HTMLElement).getBoundingClientRect()
                    const x = e.clientX - rect.left
                    const ratio = x / rect.width
                    const duration = audioRef.current?.duration || 300
                    handleSeekTo(ratio * duration)
                  }}
                >
                  <div style={{
                    position: 'absolute',
                    top: 0, bottom: 0,
                    left: `${(currentTime / (audioRef.current?.duration || 300)) * 100}%`,
                    width: 2,
                    background: '#ff4d4f',
                    zIndex: 10,
                  }} />
                  {nodes.map((n) => {
                    const ratio = (n.start_time / (audioRef.current?.duration || 300)) * 100
                    const color = n.risk_level === 'danger' ? '#ff4d4f' : n.risk_level === 'warning' ? '#faad14' : '#52c41a'
                    return (
                      <Tooltip key={n.id} title={`${getNodeTypeLabel(n.node_type)}: ${n.content || '(无内容)'}`}>
                        <div
                          onClick={(e) => { e.stopPropagation(); handleSeekTo(n.start_time) }}
                          style={{
                            position: 'absolute',
                            top: 0, bottom: 0,
                            left: `${ratio}%`,
                            width: 4,
                            background: color,
                            cursor: 'pointer',
                            borderRadius: 2,
                          }}
                        />
                      </Tooltip>
                    )
                  })}
                  <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
                    {Array.from({ length: 200 }).map((_, i) => {
                      const h = 20 + Math.abs(Math.sin(i * 0.5) * 50) + Math.random() * 20
                      return (
                        <rect
                          key={i}
                          x={`${(i / 200) * 100}%`}
                          y={`${50 - h / 2}%`}
                          width="0.4%"
                          height={`${h}%`}
                          fill="#1677ff"
                          opacity={0.6}
                        />
                      )
                    })}
                  </svg>
                </div>

                <Space style={{ width: '100%', justifyContent: 'center' }}>
                  <Button type="text" onClick={() => handleSeekTo(currentTime - 5)}>-5s</Button>
                  <Button
                    type="primary"
                    shape="circle"
                    size="large"
                    icon={isPlaying ? <PauseCircleOutlined style={{ fontSize: 28 }} /> : <PlayCircleOutlined style={{ fontSize: 28 }} />}
                    onClick={togglePlay}
                  />
                  <Button type="text" onClick={() => handleSeekTo(currentTime + 5)}>+5s</Button>
                  <Divider type="vertical" />
                  <span style={{ fontFamily: 'monospace', fontSize: 16, color: '#262626' }}>
                    {formatTime(currentTime)} / {formatTime(audioRef.current?.duration || 0)}
                  </span>
                </Space>
              </>
            ) : (
              <Empty description="请选择或上传一段录音" style={{ padding: '40px 0' }} />
            )}
          </div>

          <div className="page-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div className="page-title" style={{ marginBottom: 0 }}>
                关键节点标记
                <Badge count={nodes.length} style={{ marginLeft: 8 }} />
              </div>
              <Space size="small">
                {nodeTypeOptions.map((opt) => (
                  <Tag key={opt.value} color={opt.color}>{opt.label}</Tag>
                ))}
              </Space>
            </div>

            {nodes.length === 0 ? (
              <Empty description="暂无标记节点，点击上方按钮添加" style={{ padding: '30px 0' }} />
            ) : (
              nodes.map((node) => {
                const riskCfg = riskLevelConfig[node.risk_level]
                const RiskIcon = riskCfg.icon
                const comments = nodeComments[node.id] || []
                return (
                  <div key={node.id} className={`node-item ${node.risk_level}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <Space style={{ marginBottom: 6 }} wrap>
                          <Tag color={getNodeTypeColor(node.node_type)}>{getNodeTypeLabel(node.node_type)}</Tag>
                          <Tag color={riskCfg.color} icon={<RiskIcon />}>{riskCfg.label}</Tag>
                          <Button
                            type="link"
                            size="small"
                            onClick={() => handleSeekTo(node.start_time)}
                            style={{ padding: 0, height: 'auto' }}
                          >
                            🎯 {formatTime(node.start_time)}
                            {node.end_time ? ` - ${formatTime(node.end_time)}` : ''}
                          </Button>
                          {node.speaker && <span style={{ color: '#8c8c8c', fontSize: 12 }}>发言人: {node.speaker}</span>}
                        </Space>
                        <div style={{ fontSize: 14, color: '#262626', marginBottom: 6, lineHeight: 1.6 }}>
                          {node.content || <span style={{ color: '#bfbfbf' }}>（暂无内容描述）</span>}
                        </div>
                        <Space size="small">
                          <Button
                            type="link"
                            size="small"
                            onClick={() => setExpandedNode(expandedNode === node.id ? null : node.id)}
                          >
                            💬 意见 ({comments.length})
                          </Button>
                          <Button type="link" size="small" onClick={() => handleEditNode(node)}>编辑</Button>
                          <Button type="link" size="small" danger onClick={() => handleDeleteNode(node.id)}>删除</Button>
                        </Space>
                      </div>
                    </div>

                    {expandedNode === node.id && (
                      <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #e8e8e8' }}>
                        {!nodeComments[node.id] && loadComments(node.id)}
                        {comments.length > 0 && (
                          <List
                            size="small"
                            dataSource={comments}
                            renderItem={(c) => (
                              <div className="comment-item">
                                <div className="comment-header">
                                  <span>
                                    <span className="comment-author">
                                      <Avatar size={16} style={{ marginRight: 4, backgroundColor: '#1677ff' }}>
                                        {c.author[0]}
                                      </Avatar>
                                      {c.author}
                                    </span>
                                    {c.role && <Tag className="comment-role" style={{ margin: 0, marginLeft: 4 }}>{c.role}</Tag>}
                                  </span>
                                  <span className="comment-time">{new Date(c.created_at).toLocaleString('zh-CN')}</span>
                                </div>
                                <div style={{ fontSize: 13, color: '#595959' }}>{c.content}</div>
                              </div>
                            )}
                          />
                        )}
                        <div style={{ marginTop: 8 }}>
                          <Space.Compact style={{ width: '100%' }}>
                            <Input
                              placeholder="您的姓名"
                              value={commentAuthors[node.id] || ''}
                              onChange={(e) => setCommentAuthors((p) => ({ ...p, [node.id]: e.target.value }))}
                              style={{ width: 100 }}
                            />
                            <Select
                              value={commentRoles[node.id] || '质检'}
                              onChange={(v) => setCommentRoles((p) => ({ ...p, [node.id]: v }))}
                              style={{ width: 100 }}
                            >
                              <Select.Option value="质检">质检</Select.Option>
                              <Select.Option value="客服">客服</Select.Option>
                              <Select.Option value="法务">法务</Select.Option>
                              <Select.Option value="院长">院长</Select.Option>
                            </Select>
                            <Input
                              placeholder="请输入您的意见..."
                              value={commentInputs[node.id] || ''}
                              onChange={(e) => setCommentInputs((p) => ({ ...p, [node.id]: e.target.value }))}
                              onPressEnter={() => handleAddComment(node.id)}
                            />
                            <Button type="primary" icon={<SendOutlined />} onClick={() => handleAddComment(node.id)}>
                              提交
                            </Button>
                          </Space.Compact>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </Col>
      </Row>

      <Modal
        title={editingNode ? '编辑关键节点' : '标记关键节点'}
        open={nodeModalOpen}
        onOk={handleNodeSubmit}
        onCancel={() => setNodeModalOpen(false)}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="start_time" label="开始时间(秒)" rules={[{ required: true }]}>
                <Input type="number" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="end_time" label="结束时间(秒)">
                <Input type="number" placeholder="选填" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="node_type" label="节点类型" rules={[{ required: true }]}>
                <Select>
                  {nodeTypeOptions.map((o) => (
                    <Select.Option key={o.value} value={o.value}>{o.label}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="risk_level" label="风险等级" rules={[{ required: true }]}>
                <Select>
                  <Select.Option value="normal">正常</Select.Option>
                  <Select.Option value="warning">需关注</Select.Option>
                  <Select.Option value="danger">高风险</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="speaker" label="发言人">
            <Select allowClear>
              <Select.Option value="咨询师">咨询师</Select.Option>
              <Select.Option value="顾客">顾客</Select.Option>
              <Select.Option value="医生">医生</Select.Option>
              <Select.Option value="其他">其他</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="content" label="内容摘录" rules={[{ required: true, message: '请输入该片段的关键内容' }]}>
            <Input.TextArea rows={4} placeholder="请摘录该时间点的关键对话内容，如：咨询师保证无痛无恢复期..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
