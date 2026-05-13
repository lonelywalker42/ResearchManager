import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Typography, Button, Space, Tag, Tabs, Card, Timeline, Modal, Form, Input, Select,
  Descriptions, message, Popconfirm, Empty, Spin, Divider,
} from 'antd'
import {
  ArrowLeftOutlined, PlusOutlined, EditOutlined, DeleteOutlined,
  ExperimentOutlined, SettingOutlined, FileTextOutlined, ClockCircleOutlined,
  DownloadOutlined, LinkOutlined, DisconnectOutlined,
} from '@ant-design/icons'
import { experimentAPI, exportAPI, linkAPI, topicAPI } from '../services/endpoints'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'

const STATUS_MAP = {
  planning: { label: '计划中', color: 'default' },
  running: { label: '进行中', color: 'processing' },
  completed: { label: '已完成', color: 'success' },
  suspended: { label: '已暂停', color: 'warning' },
}

export default function ExperimentDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [exp, setExp] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editOpen, setEditOpen] = useState(false)
  const [resultOpen, setResultOpen] = useState(false)
  const [editResultOpen, setEditResultOpen] = useState(false)
  const [currentResult, setCurrentResult] = useState(null)
  const [form] = Form.useForm()
  const [resultForm] = Form.useForm()
  const [editResultForm] = Form.useForm()
  const [linkedTopics, setLinkedTopics] = useState([])
  const [allTopics, setAllTopics] = useState([])
  const [linkModalOpen, setLinkModalOpen] = useState(false)
  const [linkForm] = Form.useForm()

  const loadExp = async () => {
    setLoading(true)
    try {
      const res = await experimentAPI.get(id)
      setExp(res.data)
    } catch (e) {
      message.error('加载失败')
      navigate('/experiments')
    }
    setLoading(false)
  }

  useEffect(() => { loadExp() }, [id])

  // Load linked topics
  useEffect(() => {
    if (!id) return
    linkAPI.getForExperiment(id).then(async (res) => {
      const links = res.data
      if (links.length === 0) { setLinkedTopics([]); return }
      const topics = []
      for (const link of links) {
        try {
          const t = await topicAPI.get(link.topic_id)
          topics.push({ ...t.data, linkId: link.id })
        } catch {}
      }
      setLinkedTopics(topics)
    }).catch(() => {})
  }, [id])

  const handleExportMarkdown = async () => {
    try {
      const res = await exportAPI.experimentMarkdown(id)
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `experiment_${exp.title.replace(/\s+/g, '_')}.md`
      a.click()
      window.URL.revokeObjectURL(url)
      message.success('导出成功')
    } catch (e) {
      message.error('导出失败')
    }
  }

  const handleLinkTopic = async (values) => {
    try {
      await linkAPI.create({ topic_id: values.topic_id, experiment_id: id })
      message.success('关联成功')
      setLinkModalOpen(false)
      linkForm.resetFields()
      // Reload linked topics
      const res = await linkAPI.getForExperiment(id)
      const topics = []
      for (const link of res.data) {
        try {
          const t = await topicAPI.get(link.topic_id)
          topics.push({ ...t.data, linkId: link.id })
        } catch {}
      }
      setLinkedTopics(topics)
    } catch (e) {
      message.error(e.response?.data?.detail || '关联失败')
    }
  }

  const handleUnlinkTopic = async (linkId) => {
    try {
      await linkAPI.delete(linkId)
      message.success('已取消关联')
      setLinkedTopics((prev) => prev.filter((t) => t.linkId !== linkId))
    } catch (e) {
      message.error('操作失败')
    }
  }

  const openLinkModal = async () => {
    try {
      const res = await topicAPI.list({})
      setAllTopics(res.data)
      setLinkModalOpen(true)
    } catch (e) {
      message.error('加载 Topic 列表失败')
    }
  }

  const handleUpdate = async (values) => {
    try {
      await experimentAPI.update(id, values)
      message.success('已更新')
      setEditOpen(false)
      loadExp()
    } catch (e) {
      message.error('更新失败')
    }
  }

  const handleCreateResult = async (values) => {
    try {
      await experimentAPI.createResult(id, values)
      message.success('迭代已添加')
      setResultOpen(false)
      resultForm.resetFields()
      loadExp()
    } catch (e) {
      message.error('添加失败')
    }
  }

  const handleUpdateResult = async (values) => {
    if (!currentResult) return
    try {
      await experimentAPI.updateResult(currentResult.id, values)
      message.success('已更新')
      setEditResultOpen(false)
      setCurrentResult(null)
      loadExp()
    } catch (e) {
      message.error('更新失败')
    }
  }

  const handleDeleteResult = async (resultId) => {
    try {
      await experimentAPI.deleteResult(resultId)
      message.success('已删除')
      loadExp()
    } catch (e) {
      message.error('删除失败')
    }
  }

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '60px auto' }} />
  if (!exp) return null

  const MarkdownBlock = ({ text }) => (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
        {text || '*暂无内容*'}
      </ReactMarkdown>
    </div>
  )

  const EditableMarkdown = ({ label, fieldKey, content }) => (
    <Card
      size="small"
      title={label}
      extra={
        <Button
          type="text"
          size="small"
          icon={<EditOutlined />}
          onClick={() => {
            form.setFieldsValue({ [fieldKey]: content })
            setEditOpen(true)
          }}
        />
      }
      style={{ marginBottom: 16 }}
    >
      <MarkdownBlock text={content} />
    </Card>
  )

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/experiments')}>返回</Button>
          <Typography.Title level={4} style={{ margin: 0 }}>{exp.title}</Typography.Title>
          <Tag color={STATUS_MAP[exp.status]?.color}>{STATUS_MAP[exp.status]?.label}</Tag>
        </Space>
        <Space>
          <Button icon={<DownloadOutlined />} onClick={handleExportMarkdown}>导出 MD</Button>
          <Button icon={<LinkOutlined />} onClick={openLinkModal}>关联 Topic</Button>
          <Button
            icon={<EditOutlined />}
            onClick={() => {
              form.setFieldsValue({
                title: exp.title,
                status: exp.status,
                objective: exp.objective,
                background: exp.background,
                setup: exp.setup,
              })
              setEditOpen(true)
            }}
          >
            编辑实验信息
          </Button>
        </Space>
      </div>

      <Tabs
        defaultActiveKey="overview"
        items={[
          {
            key: 'overview',
            label: <span><FileTextOutlined /> 概览</span>,
            children: (
              <div>
                <EditableMarkdown label="🎯 实验目标" fieldKey="objective" content={exp.objective} />
                <EditableMarkdown label="📚 理论背景" fieldKey="background" content={exp.background} />
                <EditableMarkdown label="⚙️ 实验设置" fieldKey="setup" content={exp.setup} />
              </div>
            ),
          },
          {
            key: 'results',
            label: <span><ClockCircleOutlined /> 结果迭代 ({exp.results.length})</span>,
            children: (
              <div>
                <div style={{ marginBottom: 16 }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => { resultForm.resetFields(); setResultOpen(true) }}>
                    新建实验迭代
                  </Button>
                </div>

                {exp.results.length === 0 ? (
                  <Empty description="暂无实验结果，点击上方按钮添加" />
                ) : (
                  <Timeline
                    items={exp.results.map((r) => ({
                      dot: <ClockCircleOutlined style={{ color: '#1677ff' }} />,
                      children: (
                        <Card
                          key={r.id}
                          size="small"
                          style={{ marginBottom: 16 }}
                          title={
                            <Space>
                              <Tag color="blue">v{r.version}</Tag>
                              <span>{r.description || `第 ${r.version} 次迭代`}</span>
                            </Space>
                          }
                          extra={
                            <Space>
                              <Button
                                type="text"
                                size="small"
                                icon={<EditOutlined />}
                                onClick={() => {
                                  setCurrentResult(r)
                                  editResultForm.setFieldsValue({
                                    description: r.description,
                                    result_data: r.result_data,
                                    conclusion: r.conclusion,
                                    configuration: JSON.stringify(r.configuration, null, 2),
                                  })
                                  setEditResultOpen(true)
                                }}
                              />
                              <Popconfirm title="确认删除?" onConfirm={() => handleDeleteResult(r.id)}>
                                <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                              </Popconfirm>
                            </Space>
                          }
                        >
                          <Descriptions column={1} size="small">
                            {Object.keys(r.configuration).length > 0 && (
                              <Descriptions.Item label="配置快照">
                                <pre style={{ fontSize: 12, background: '#f5f5f5', padding: 8, borderRadius: 4, maxHeight: 150, overflow: 'auto' }}>
                                  {JSON.stringify(r.configuration, null, 2)}
                                </pre>
                              </Descriptions.Item>
                            )}
                          </Descriptions>

                          {r.result_data && (
                            <div style={{ marginTop: 8 }}>
                              <Typography.Text strong>结果数据：</Typography.Text>
                              <MarkdownBlock text={r.result_data} />
                            </div>
                          )}

                          {r.conclusion && (
                            <div style={{ marginTop: 8 }}>
                              <Typography.Text strong>阶段结论：</Typography.Text>
                              <MarkdownBlock text={r.conclusion} />
                            </div>
                          )}

                          <div style={{ marginTop: 8, fontSize: 12, color: '#999' }}>
                            记录于 {new Date(r.created_at).toLocaleString('zh-CN')}
                          </div>
                        </Card>
                      ),
                    }))}
                  />
                )}
              </div>
            ),
          },
        ]}
      />

      {/* Edit experiment modal */}
      <Modal title="编辑实验" open={editOpen} onCancel={() => setEditOpen(false)} onOk={() => form.submit()} width={700} okText="保存">
        <Form form={form} onFinish={handleUpdate} layout="vertical">
          <Form.Item name="title" label="实验名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Select options={Object.entries(STATUS_MAP).map(([k, v]) => ({ value: k, label: v.label }))} />
          </Form.Item>
          <Form.Item name="objective" label="实验目标">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="background" label="理论背景">
            <Input.TextArea rows={5} />
          </Form.Item>
          <Form.Item name="setup" label="实验设置">
            <Input.TextArea rows={5} />
          </Form.Item>
        </Form>
      </Modal>

      {/* New result modal */}
      <Modal title="新建实验迭代" open={resultOpen} onCancel={() => setResultOpen(false)} onOk={() => resultForm.submit()} width={700} okText="添加">
        <Form form={resultForm} onFinish={handleCreateResult} layout="vertical">
          <Form.Item name="description" label="迭代描述">
            <Input placeholder="例：调整 PID 参数后的第二次仿真" />
          </Form.Item>
          <Form.Item name="configuration" label="配置快照（JSON）">
            <Input.TextArea rows={4} placeholder='{"Kp": 1.5, "Ki": 0.3, "Kd": 0.1}' />
          </Form.Item>
          <Form.Item name="result_data" label="结果数据（Markdown）">
            <Input.TextArea rows={6} placeholder="响应曲线、性能指标、数据摘要..." />
          </Form.Item>
          <Form.Item name="conclusion" label="阶段结论（Markdown）">
            <Input.TextArea rows={4} placeholder="本次迭代的结论与下一步计划" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Edit result modal */}
      <Modal title="编辑实验迭代" open={editResultOpen} onCancel={() => { setEditResultOpen(false); setCurrentResult(null) }} onOk={() => editResultForm.submit()} width={700} okText="保存">
        <Form form={editResultForm} onFinish={handleUpdateResult} layout="vertical">
          <Form.Item name="description" label="迭代描述">
            <Input />
          </Form.Item>
          <Form.Item name="configuration" label="配置快照（JSON）">
            <Input.TextArea rows={4} />
          </Form.Item>
          <Form.Item name="result_data" label="结果数据（Markdown）">
            <Input.TextArea rows={6} />
          </Form.Item>
          <Form.Item name="conclusion" label="阶段结论（Markdown）">
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Linked Topics section */}
      {linkedTopics.length > 0 && (
        <Card size="small" title="🔗 关联的 Topic" style={{ marginTop: 16 }}>
          <Space wrap>
            {linkedTopics.map((t) => (
              <Tag
                key={t.linkId}
                closable
                onClose={(e) => { e.preventDefault(); handleUnlinkTopic(t.linkId) }}
                color="blue"
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(`/topics`)}
              >
                {t.title}
              </Tag>
            ))}
          </Space>
        </Card>
      )}

      {/* Link Topic Modal */}
      <Modal title="关联 Topic" open={linkModalOpen} onCancel={() => setLinkModalOpen(false)} onOk={() => linkForm.submit()} okText="关联">
        <Form form={linkForm} onFinish={handleLinkTopic} layout="vertical">
          <Form.Item name="topic_id" label="选择 Topic" rules={[{ required: true }]}>
            <Select
              showSearch
              placeholder="搜索并选择 Topic"
              optionFilterProp="label"
              options={allTopics
                .filter((t) => !linkedTopics.some((lt) => lt.id === t.id))
                .map((t) => ({ value: t.id, label: t.title }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
