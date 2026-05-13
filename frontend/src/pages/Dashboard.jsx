import React, { useEffect, useState } from 'react'
import { Row, Col, Card, Statistic, Progress, Typography, Spin } from 'antd'
import {
  CheckCircleOutlined,
  CalendarOutlined,
  BulbOutlined,
  ExperimentOutlined,
} from '@ant-design/icons'
import { dashboardAPI } from '../services/endpoints'

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    dashboardAPI.getStats()
      .then((res) => setStats(res.data))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '60px auto' }} />
  if (!stats) return <Typography.Text>无法加载数据</Typography.Text>

  const { current_week, total_topics, recent_topics_7d, experiments } = stats

  return (
    <div>
      <Typography.Title level={4}>📊 仪表盘</Typography.Title>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="本周任务完成率"
              value={current_week.completion_rate}
              suffix="%"
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: current_week.completion_rate >= 80 ? '#52c41a' : '#faad14' }}
            />
            <div style={{ marginTop: 8, color: '#999', fontSize: 13 }}>
              {current_week.completed_tasks} / {current_week.total_tasks} 项已完成
            </div>
            <Progress
              percent={current_week.completion_rate}
              showInfo={false}
              strokeColor={current_week.completion_rate >= 80 ? '#52c41a' : '#1677ff'}
              size="small"
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="灵感 / Topic"
              value={total_topics}
              prefix={<BulbOutlined />}
            />
            <div style={{ marginTop: 8, color: '#999', fontSize: 13 }}>
              近 7 天新增 {recent_topics_7d} 条
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="实验总数"
              value={experiments.total}
              prefix={<ExperimentOutlined />}
            />
            <div style={{ marginTop: 8, color: '#999', fontSize: 13 }}>
              进行中 {experiments.running} · 计划中 {experiments.planning}
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="当前周期"
              value={`${current_week.start} ~ ${current_week.end}`}
              prefix={<CalendarOutlined />}
              valueStyle={{ fontSize: 14 }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        <Col xs={24} lg={12}>
          <Card title="实验状态分布">
            <Row gutter={16}>
              {[
                { label: '计划中', value: experiments.planning, color: '#d9d9d9' },
                { label: '进行中', value: experiments.running, color: '#1677ff' },
                { label: '已完成', value: experiments.completed, color: '#52c41a' },
                { label: '已暂停', value: experiments.suspended, color: '#faad14' },
              ].map((item) => (
                <Col span={6} key={item.label} style={{ textAlign: 'center' }}>
                  <Progress
                    type="circle"
                    percent={experiments.total ? Math.round(item.value / experiments.total * 100) : 0}
                    size={64}
                    strokeColor={item.color}
                    format={() => item.value}
                  />
                  <div style={{ marginTop: 8, fontSize: 13 }}>{item.label}</div>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="快速操作">
            <Typography.Paragraph>
              <ul style={{ paddingLeft: 20 }}>
                <li>前往 <b>每周任务</b> 创建或更新本周计划</li>
                <li>在 <b>灵感 / Topic</b> 中记录研究想法和文献笔记</li>
                <li>通过 <b>实验记录</b> 归档实验设置、结果与结论</li>
                <li>每周结束时，用「复制上周计划」快速生成下周框架</li>
              </ul>
            </Typography.Paragraph>
          </Card>
        </Col>
      </Row>
    </div>
  )
}
