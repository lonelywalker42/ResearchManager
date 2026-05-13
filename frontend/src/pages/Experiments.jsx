import React, { useEffect, useState, useCallback } from 'react'
import { Card, Button, Input, Space, Typography, Modal, Form, Select, Tag, message, Popconfirm, Row, Col, Empty, Table } from 'antd'
import { PlusOutlined, SearchOutlined, DeleteOutlined, EyeOutlined, ExperimentOutlined } from '@ant-design/icons'
import { experimentAPI } from '../services/endpoints'
import { useNavigate } from 'react-router-dom'

const STATUS_MAP = {
  planning: { label: '计划中', color: 'default' },
  running: { label: '进行中', color: 'processing' },
  completed: { label: '已完成', color: 'success' },
  suspended: { label: '已暂停', color: 'warning' },
}

export default function Experiments() {
  const [experiments, setExperiments] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form] = Form.useForm()
  const navigate = useNavigate()

  const loadExperiments = useCallback(async () => {
    setLoading(true)
    try {
      const res = await experimentAPI.list({ search, status: statusFilter })
      setExperiments(res.data)
    } catch (e) {
      message.error('加载失败')
    }
    setLoading(false)
  }, [search, statusFilter])

  useEffect(() => { loadExperiments() }, [loadExperiments])

  const handleCreate = async (values) => {
    try {
      await experimentAPI.create(values)
      message.success('实验已创建')
      setModalOpen(false)
      form.resetFields()
      loadExperiments()
    } catch (e) {
      message.error('创建失败')
    }
  }

  const handleDelete = async (id) => {
    try {
      await experimentAPI.delete(id)
      message.success('已删除')
      loadExperiments()
    } catch (e) {
      message.error('删除失败')
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>🧪 实验记录</Typography.Title>
        <Space>
          <Input
            prefix={<SearchOutlined />}
            placeholder="搜索实验..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            allowClear
            style={{ width: 200 }}
          />
          <Select
            value={statusFilter || undefined}
            onChange={(v) => setStatusFilter(v || '')}
            placeholder="状态筛选"
            allowClear
            style={{ width: 120 }}
            options={Object.entries(STATUS_MAP).map(([k, v]) => ({ value: k, label: v.label }))}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setModalOpen(true) }}>
            新建实验
          </Button>
        </Space>
      </div>

      {experiments.length === 0 ? (
        <Empty description="暂无实验记录" style={{ marginTop: 60 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>创建第一个实验</Button>
        </Empty>
      ) : (
        <Row gutter={[16, 16]}>
          {experiments.map((exp) => (
            <Col xs={24} sm={12} lg={8} key={exp.id}>
              <Card
                hoverable
                onClick={() => navigate(`/experiments/${exp.id}`)}
                actions={[
                  <Button type="link" icon={<EyeOutlined />} onClick={(e) => { e.stopPropagation(); navigate(`/experiments/${exp.id}`) }}>查看</Button>,
                  <Popconfirm title="确认删除?" onConfirm={(e) => { e.stopPropagation(); handleDelete(exp.id) }}>
                    <Button type="link" danger icon={<DeleteOutlined />} onClick={(e) => e.stopPropagation()}>删除</Button>
                  </Popconfirm>,
                ]}
              >
                <Card.Meta
                  avatar={<ExperimentOutlined style={{ fontSize: 24, color: '#1677ff' }} />}
                  title={exp.title}
                  description={
                    <Space direction="vertical" size={4} style={{ width: '100%' }}>
                      <Tag color={STATUS_MAP[exp.status]?.color}>{STATUS_MAP[exp.status]?.label}</Tag>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {exp.results.length} 次迭代 · 创建于 {new Date(exp.created_at).toLocaleDateString('zh-CN')}
                      </Typography.Text>
                      {exp.objective && (
                        <Typography.Paragraph ellipsis={{ rows: 2 }} type="secondary" style={{ fontSize: 13, marginBottom: 0 }}>
                          {exp.objective}
                        </Typography.Paragraph>
                      )}
                    </Space>
                  }
                />
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Modal title="新建实验" open={modalOpen} onCancel={() => setModalOpen(false)} onOk={() => form.submit()} width={600} okText="创建">
        <Form form={form} onFinish={handleCreate} layout="vertical">
          <Form.Item name="title" label="实验名称" rules={[{ required: true }]}>
            <Input placeholder="例：飞行器控制律仿真实验 v2" />
          </Form.Item>
          <Form.Item name="status" label="状态" initialValue="planning">
            <Select options={Object.entries(STATUS_MAP).map(([k, v]) => ({ value: k, label: v.label }))} />
          </Form.Item>
          <Form.Item name="objective" label="实验目标">
            <Input.TextArea rows={2} placeholder="简要描述实验目的" />
          </Form.Item>
          <Form.Item name="background" label="理论背景">
            <Input.TextArea rows={3} placeholder="理论依据、参考文献（Markdown）" />
          </Form.Item>
          <Form.Item name="setup" label="实验设置">
            <Input.TextArea rows={3} placeholder="模型参数、仿真环境配置（Markdown）" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
