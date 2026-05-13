import React, { useEffect, useState, useCallback } from 'react'
import { List, Card, Button, Input, Tag, Space, Typography, Modal, Form, Select, message, Popconfirm, Empty } from 'antd'
import { PlusOutlined, SearchOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { topicAPI } from '../services/endpoints'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'

const STATUS_MAP = {
  thinking: { label: '思考中', color: 'blue' },
  exploring: { label: '探索中', color: 'cyan' },
  discussing: { label: '讨论中', color: 'orange' },
  abandoned: { label: '已放弃', color: 'default' },
}

export default function Topics() {
  const [topics, setTopics] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingTopic, setEditingTopic] = useState(null)
  const [previewTopic, setPreviewTopic] = useState(null)
  const [form] = Form.useForm()

  const loadTopics = useCallback(async () => {
    setLoading(true)
    try {
      const res = await topicAPI.list({ search, status: statusFilter })
      setTopics(res.data)
    } catch (e) {
      message.error('加载失败')
    }
    setLoading(false)
  }, [search, statusFilter])

  useEffect(() => { loadTopics() }, [loadTopics])

  const handleSave = async (values) => {
    const tags = typeof values.tags === 'string' ? values.tags.split(',').map((s) => s.trim()).filter(Boolean) : (values.tags || [])
    try {
      if (editingTopic) {
        await topicAPI.update(editingTopic.id, { ...values, tags })
        message.success('已更新')
      } else {
        await topicAPI.create({ ...values, tags })
        message.success('已创建')
      }
      setModalOpen(false)
      setEditingTopic(null)
      form.resetFields()
      loadTopics()
    } catch (e) {
      message.error('保存失败')
    }
  }

  const handleDelete = async (id) => {
    try {
      await topicAPI.delete(id)
      message.success('已删除')
      if (previewTopic?.id === id) setPreviewTopic(null)
      loadTopics()
    } catch (e) {
      message.error('删除失败')
    }
  }

  const openEdit = (topic) => {
    setEditingTopic(topic)
    form.setFieldsValue({
      title: topic.title,
      content: topic.content,
      tags: topic.tags.join(', '),
      status: topic.status,
    })
    setModalOpen(true)
  }

  return (
    <div style={{ display: 'flex', gap: 16, height: 'calc(100vh - 160px)' }}>
      {/* Left: list */}
      <div style={{ width: 380, flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ marginBottom: 12, display: 'flex', gap: 8 }}>
          <Input
            prefix={<SearchOutlined />}
            placeholder="搜索..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            allowClear
          />
          <Select
            value={statusFilter || undefined}
            onChange={(v) => setStatusFilter(v || '')}
            placeholder="状态"
            allowClear
            style={{ width: 100 }}
            options={Object.entries(STATUS_MAP).map(([k, v]) => ({ value: k, label: v.label }))}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditingTopic(null); form.resetFields(); setModalOpen(true) }} />
        </div>

        <div style={{ flex: 1, overflow: 'auto' }}>
          {topics.length === 0 ? (
            <Empty description="暂无 Topic" />
          ) : (
            <List
              dataSource={topics}
              loading={loading}
              renderItem={(topic) => (
                <Card
                  size="small"
                  hoverable
                  style={{
                    marginBottom: 8,
                    borderLeft: previewTopic?.id === topic.id ? '3px solid #1677ff' : undefined,
                  }}
                  onClick={() => setPreviewTopic(topic)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <Typography.Text strong>{topic.title}</Typography.Text>
                      <div style={{ marginTop: 4 }}>
                        <Tag color={STATUS_MAP[topic.status]?.color}>{STATUS_MAP[topic.status]?.label}</Tag>
                        {topic.tags.slice(0, 3).map((t) => <Tag key={t}>{t}</Tag>)}
                      </div>
                      <div style={{ marginTop: 4, fontSize: 12, color: '#999' }}>
                        {new Date(topic.updated_at).toLocaleDateString('zh-CN')}
                      </div>
                    </div>
                    <Space size={0}>
                      <Button type="text" size="small" icon={<EditOutlined />} onClick={(e) => { e.stopPropagation(); openEdit(topic) }} />
                      <Popconfirm title="确认删除?" onConfirm={(e) => { e.stopPropagation(); handleDelete(topic.id) }}>
                        <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={(e) => e.stopPropagation()} />
                      </Popconfirm>
                    </Space>
                  </div>
                </Card>
              )}
            />
          )}
        </div>
      </div>

      {/* Right: preview */}
      <div style={{ flex: 1, overflow: 'auto', border: '1px solid #f0f0f0', borderRadius: 8, padding: 24 }}>
        {previewTopic ? (
          <>
            <Typography.Title level={4}>{previewTopic.title}</Typography.Title>
            <Space style={{ marginBottom: 16 }}>
              <Tag color={STATUS_MAP[previewTopic.status]?.color}>{STATUS_MAP[previewTopic.status]?.label}</Tag>
              {previewTopic.tags.map((t) => <Tag key={t}>{t}</Tag>)}
            </Space>
            <div className="markdown-body">
              <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                {previewTopic.content || '*暂无内容*'}
              </ReactMarkdown>
            </div>
          </>
        ) : (
          <Empty description="选择一个 Topic 查看详情" style={{ marginTop: 100 }} />
        )}
      </div>

      <Modal
        title={editingTopic ? '编辑 Topic' : '新建 Topic'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setEditingTopic(null) }}
        onOk={() => form.submit()}
        width={700}
        okText="保存"
      >
        <Form form={form} onFinish={handleSave} layout="vertical">
          <Form.Item name="title" label="标题" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="status" label="状态" initialValue="thinking">
            <Select options={Object.entries(STATUS_MAP).map(([k, v]) => ({ value: k, label: v.label }))} />
          </Form.Item>
          <Form.Item name="tags" label="标签（逗号分隔）">
            <Input placeholder="控制, RL, 仿真" />
          </Form.Item>
          <Form.Item name="content" label="内容（Markdown）">
            <Input.TextArea rows={12} placeholder="支持 Markdown、数学公式 (KaTeX)、代码块..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
