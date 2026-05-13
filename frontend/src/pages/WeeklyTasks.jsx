import React, { useEffect, useState, useCallback } from 'react'
import { Table, Button, Input, Space, Typography, Modal, Form, message, Popconfirm, Tag, Checkbox } from 'antd'
import { PlusOutlined, CopyOutlined, DeleteOutlined, ReloadOutlined, DownloadOutlined } from '@ant-design/icons'
import { weeklyAPI, exportAPI } from '../services/endpoints'
import dayjs from 'dayjs'

export default function WeeklyTasks() {
  const [plans, setPlans] = useState([])
  const [currentPlan, setCurrentPlan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [addTaskOpen, setAddTaskOpen] = useState(false)
  const [addPlanOpen, setAddPlanOpen] = useState(false)
  const [form] = Form.useForm()
  const [planForm] = Form.useForm()

  const loadPlans = useCallback(async () => {
    setLoading(true)
    try {
      const res = await weeklyAPI.listPlans()
      setPlans(res.data)
      // Find current week plan
      const today = dayjs().format('YYYY-MM-DD')
      const current = res.data.find((p) => p.week_start <= today && p.week_end >= today)
      setCurrentPlan(current || res.data[0] || null)
    } catch (e) {
      message.error('加载失败')
    }
    setLoading(false)
  }, [])

  useEffect(() => { loadPlans() }, [loadPlans])

  const handleAddTask = async (values) => {
    if (!currentPlan) return message.warning('请先创建周计划')
    try {
      await weeklyAPI.createTask(currentPlan.id, values)
      message.success('任务已添加')
      setAddTaskOpen(false)
      form.resetFields()
      loadPlans()
    } catch (e) {
      message.error('添加失败')
    }
  }

  const handleUpdateTask = async (taskId, field, value) => {
    try {
      await weeklyAPI.updateTask(taskId, { [field]: value })
      loadPlans()
    } catch (e) {
      message.error('更新失败')
    }
  }

  const handleDeleteTask = async (taskId) => {
    try {
      await weeklyAPI.deleteTask(taskId)
      message.success('已删除')
      loadPlans()
    } catch (e) {
      message.error('删除失败')
    }
  }

  const handleCreatePlan = async (values) => {
    try {
      const start = dayjs(values.week_start)
      await weeklyAPI.createPlan({
        week_start: start.format('YYYY-MM-DD'),
        week_end: start.add(6, 'day').format('YYYY-MM-DD'),
        tasks: [],
      })
      message.success('周计划已创建')
      setAddPlanOpen(false)
      planForm.resetFields()
      loadPlans()
    } catch (e) {
      message.error('创建失败')
    }
  }

  const handleCopyPlan = async () => {
    if (!currentPlan) return
    try {
      await weeklyAPI.copyPlan(currentPlan.id)
      message.success('已复制到下一周')
      loadPlans()
    } catch (e) {
      message.error('复制失败')
    }
  }

  const handleExportExcel = async () => {
    if (!currentPlan) return
    try {
      const res = await exportAPI.weeklyExcel(currentPlan.id)
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `weekly_${currentPlan.week_start}.xlsx`
      a.click()
      window.URL.revokeObjectURL(url)
      message.success('导出成功')
    } catch (e) {
      message.error('导出失败')
    }
  }

  const handleDeletePlan = async () => {
    if (!currentPlan) return
    try {
      await weeklyAPI.deletePlan(currentPlan.id)
      message.success('已删除')
      loadPlans()
    } catch (e) {
      message.error('删除失败')
    }
  }

  const EditableCell = ({ value, field, taskId, type }) => {
    const [editing, setEditing] = useState(false)
    const [text, setText] = useState(value)

    const save = () => {
      handleUpdateTask(taskId, field, text)
      setEditing(false)
    }

    if (editing) {
      return (
        <Input.TextArea
          autoSize
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={save}
          onPressEnter={(e) => { if (!e.shiftKey) { e.preventDefault(); save() } }}
          autoFocus
        />
      )
    }
    return (
      <div onClick={() => setEditing(true)} style={{ cursor: 'pointer', minHeight: 22, whiteSpace: 'pre-wrap' }}>
        {value || <span style={{ color: '#bbb' }}>点击编辑...</span>}
      </div>
    )
  }

  const SubTasksCell = ({ subTasks, taskId }) => {
    const tasks = Array.isArray(subTasks) ? subTasks : []
    const toggle = async (idx) => {
      const updated = tasks.map((t, i) => i === idx ? { ...t, done: !t.done } : t)
      handleUpdateTask(taskId, 'sub_tasks', updated)
    }

    if (tasks.length === 0) return <span style={{ color: '#bbb' }}>无子任务</span>
    return (
      <Space direction="vertical" size={2}>
        {tasks.map((t, i) => (
          <Checkbox key={i} checked={t.done} onChange={() => toggle(i)}>
            <span style={{ textDecoration: t.done ? 'line-through' : 'none', color: t.done ? '#999' : undefined }}>
              {t.desc}
            </span>
          </Checkbox>
        ))}
      </Space>
    )
  }

  const columns = [
    {
      title: '#',
      dataIndex: 'sort_order',
      width: 50,
      render: (v) => v + 1,
    },
    {
      title: '目标',
      dataIndex: 'goal',
      render: (v, record) => <EditableCell value={v} field="goal" taskId={record.id} />,
    },
    {
      title: '子任务',
      dataIndex: 'sub_tasks',
      width: 220,
      render: (v, record) => <SubTasksCell subTasks={v} taskId={record.id} />,
    },
    {
      title: '完成情况',
      dataIndex: 'completion',
      render: (v, record) => <EditableCell value={v} field="completion" taskId={record.id} />,
    },
    {
      title: '卡点',
      dataIndex: 'blockers',
      render: (v, record) => <EditableCell value={v} field="blockers" taskId={record.id} />,
    },
    {
      title: '',
      width: 50,
      render: (_, record) => (
        <Popconfirm title="确认删除?" onConfirm={() => handleDeleteTask(record.id)}>
          <Button type="text" danger icon={<DeleteOutlined />} size="small" />
        </Popconfirm>
      ),
    },
  ]

  const tasks = currentPlan?.tasks || []

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>📅 每周任务</Typography.Title>
        <Space>
          {plans.length > 0 && (
            <select
              value={currentPlan?.id || ''}
              onChange={(e) => setCurrentPlan(plans.find((p) => p.id === e.target.value))}
              style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #d9d9d9' }}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.week_start} ~ {p.week_end}
                </option>
              ))}
            </select>
          )}
          <Button icon={<PlusOutlined />} onClick={() => setAddPlanOpen(true)}>新建周计划</Button>
          {currentPlan && (
            <>
              <Button icon={<CopyOutlined />} onClick={handleCopyPlan}>复制到下周</Button>
              <Button icon={<DownloadOutlined />} onClick={handleExportExcel}>导出 Excel</Button>
              <Popconfirm title="确认删除此周计划?" onConfirm={handleDeletePlan}>
                <Button danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </>
          )}
          <Button icon={<ReloadOutlined />} onClick={loadPlans} />
        </Space>
      </div>

      {!currentPlan ? (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <Typography.Text type="secondary">暂无周计划，点击上方按钮创建</Typography.Text>
        </div>
      ) : (
        <>
          <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
            <Tag color="blue">{currentPlan.week_start} ~ {currentPlan.week_end}</Tag>
            <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setAddTaskOpen(true)}>
              添加任务
            </Button>
          </div>
          <Table
            dataSource={tasks}
            columns={columns}
            rowKey="id"
            pagination={false}
            loading={loading}
            size="middle"
          />
        </>
      )}

      <Modal title="添加任务" open={addTaskOpen} onCancel={() => setAddTaskOpen(false)} onOk={() => form.submit()} okText="添加">
        <Form form={form} onFinish={handleAddTask} layout="vertical">
          <Form.Item name="goal" label="目标" rules={[{ required: true }]}>
            <Input.TextArea autoSize />
          </Form.Item>
          <Form.Item name="completion" label="完成情况">
            <Input.TextArea autoSize placeholder="可留空" />
          </Form.Item>
          <Form.Item name="blockers" label="卡点">
            <Input.TextArea autoSize placeholder="可留空" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="新建周计划" open={addPlanOpen} onCancel={() => setAddPlanOpen(false)} onOk={() => planForm.submit()} okText="创建">
        <Form form={planForm} onFinish={handleCreatePlan} layout="vertical">
          <Form.Item name="week_start" label="起始日期（周一）" rules={[{ required: true }]}>
            <Input type="date" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
