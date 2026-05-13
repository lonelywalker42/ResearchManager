import React, { useEffect, useState } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Layout, Menu, Button, Typography, Space, Badge, Popover, List, Empty, message } from 'antd'
import {
  DashboardOutlined, CalendarOutlined, BulbOutlined, ExperimentOutlined,
  LogoutOutlined, UserOutlined, BellOutlined, CheckOutlined,
} from '@ant-design/icons'
import { useAuth } from './AuthContext'
import { notificationAPI } from '../services/endpoints'

const { Header, Sider, Content } = Layout

const menuItems = [
  { key: '/', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: '/weekly', icon: <CalendarOutlined />, label: '每周任务' },
  { key: '/topics', icon: <BulbOutlined />, label: '灵感 / Topic' },
  { key: '/experiments', icon: <ExperimentOutlined />, label: '实验记录' },
]

export default function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)

  const loadNotifications = async () => {
    try {
      const res = await notificationAPI.list(false)
      setNotifications(res.data)
      setUnreadCount(res.data.filter((n) => !n.is_read).length)
    } catch (e) {
      // Notifications are optional, don't break the app
    }
  }

  useEffect(() => { loadNotifications() }, [])
  useEffect(() => { loadNotifications() }, [location.pathname])

  const handleMarkRead = async (id) => {
    await notificationAPI.markRead(id)
    loadNotifications()
  }

  const handleMarkAllRead = async () => {
    await notificationAPI.markAllRead()
    message.success('全部已读')
    loadNotifications()
  }

  const notifContent = (
    <div style={{ width: 320, maxHeight: 400, overflow: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <Typography.Text strong>通知</Typography.Text>
        {unreadCount > 0 && (
          <Button type="link" size="small" icon={<CheckOutlined />} onClick={handleMarkAllRead}>
            全部已读
          </Button>
        )}
      </div>
      {notifications.length === 0 ? (
        <Empty description="暂无通知" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <List
          size="small"
          dataSource={notifications.slice(0, 20)}
          renderItem={(item) => (
            <List.Item
              style={{
                background: item.is_read ? undefined : '#f6f8fa',
                padding: '8px 4px',
                cursor: 'pointer',
              }}
              onClick={() => !item.is_read && handleMarkRead(item.id)}
            >
              <List.Item.Meta
                title={<Typography.Text style={{ fontWeight: item.is_read ? 400 : 600 }}>{item.title}</Typography.Text>}
                description={
                  <>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>{item.content}</Typography.Text>
                    <br />
                    <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                      {new Date(item.created_at).toLocaleString('zh-CN')}
                    </Typography.Text>
                  </>
                }
              />
            </List.Item>
          )}
        />
      )}
    </div>
  )

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider breakpoint="lg" collapsedWidth="0" style={{ background: '#fff' }}>
        <div style={{ padding: '16px 24px', fontWeight: 700, fontSize: 18, color: '#1677ff' }}>
          🔬 科研管理
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderRight: 0 }}
        />
      </Sider>
      <Layout>
        <Header style={{
          background: '#fff', padding: '0 24px',
          display: 'flex', justifyContent: 'flex-end', alignItems: 'center',
          borderBottom: '1px solid #f0f0f0',
        }}>
          <Space size="middle">
            <Popover content={notifContent} trigger="click" open={notifOpen} onOpenChange={setNotifOpen} placement="bottomRight">
              <Badge count={unreadCount} size="small">
                <Button type="text" icon={<BellOutlined />} />
              </Badge>
            </Popover>
            <UserOutlined />
            <span>{user?.username}</span>
            <Button type="text" icon={<LogoutOutlined />} onClick={logout}>退出</Button>
          </Space>
        </Header>
        <Content style={{ margin: 24, padding: 24, background: '#fff', borderRadius: 8, minHeight: 360 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
