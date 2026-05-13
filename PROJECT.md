# 科研进度与记录管理系统 — 项目文档

> 最后更新：2026-05-06  
> 状态：阶段一~四全部完成，可投入使用

---

## 1. 项目概述

### 1.1 定位

面向科研团队的 Web 应用，同时解决三类需求：

| 需求 | 解决方案 |
|------|----------|
| 周期性任务追踪 | 以「周」为单位的计划管理表格 |
| 碎片化灵感沉淀 | Markdown 驱动的 Topic 文档池 |
| 结构化实验归档 | 三栏结构 + 版本迭代的实验记录 |

### 1.2 技术栈

| 层 | 技术 | 说明 |
|---|------|------|
| 后端 | Python 3.12 + FastAPI | 异步、自带 Swagger 文档 |
| 数据库 | SQLite（开发）/ PostgreSQL（生产） | 轻量起步，可平滑迁移 |
| ORM | SQLAlchemy 2.0 (async) | 异步驱动，类型安全 |
| 定时任务 | APScheduler | 轻量级，无需 Redis |
| 前端 | React 18 + Ant Design 5 | 组件丰富，表格体验好 |
| 构建 | Vite 5 | 快速 HMR |
| 文档渲染 | React Markdown + KaTeX | 公式/代码/GFM 支持 |
| 导出 | openpyxl (Excel) | 样式化周报 |
| 部署 | Docker Compose / Windows bat | 双模式启动 |

---

## 2. 项目结构

```
research-manager/
├── start.bat                    # Windows 一键启动
├── stop.bat                     # Windows 一键停止
├── .env.example                 # 环境变量模板
├── docker-compose.yml           # Docker 部署
├── README.md                    # 快速上手指南
├── PROJECT.md                   # 本文档
│
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── data/                    # SQLite 数据库 + 上传文件（gitignore）
│   └── app/
│       ├── main.py              # FastAPI 入口 + 路由注册
│       ├── core/
│       │   ├── config.py        # 配置（跨平台路径 + dotenv）
│       │   ├── database.py      # SQLAlchemy 异步引擎
│       │   └── security.py      # JWT + 密码哈希
│       ├── models/              # SQLAlchemy 数据模型
│       │   ├── user.py          # 用户
│       │   ├── weekly.py        # 周计划 + 任务
│       │   ├── topic.py         # Topic 文档
│       │   ├── experiment.py    # 实验 + 结果迭代
│       │   ├── link.py          # Topic↔实验关联
│       │   ├── upload.py        # 上传文件记录
│       │   └── notification.py  # 通知 + 提醒设置
│       ├── schemas/             # Pydantic 请求/响应模型
│       │   ├── user.py
│       │   ├── weekly.py
│       │   ├── topic.py
│       │   └── experiment.py
│       ├── api/                 # API 路由层
│       │   ├── auth.py          # POST /api/auth/*
│       │   ├── weekly.py        # CRUD /api/weekly/*
│       │   ├── topic.py         # CRUD /api/topics/*
│       │   ├── experiment.py    # CRUD /api/experiments/*
│       │   ├── dashboard.py     # GET  /api/dashboard/stats
│       │   ├── upload.py        # POST /api/upload/image
│       │   ├── link.py          # CRUD /api/links/*
│       │   ├── notification.py  # GET/PUT /api/notifications/*
│       │   └── export.py        # GET  /api/export/*
│       ├── tasks/
│       │   └── reminder.py      # APScheduler 定时提醒
│       ├── services/            # 业务逻辑（预留）
│       └── __init__.py
│
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx              # 路由配置
        ├── components/
        │   ├── AppLayout.jsx    # 侧边栏 + 通知铃铛
        │   └── AuthContext.jsx  # 认证状态管理
        ├── pages/
        │   ├── Login.jsx        # 登录/注册
        │   ├── Dashboard.jsx    # 仪表盘
        │   ├── WeeklyTasks.jsx  # 每周任务表格
        │   ├── Topics.jsx       # Topic 列表+预览
        │   ├── Experiments.jsx  # 实验卡片列表
        │   └── ExperimentDetail.jsx  # 实验详情+迭代
        └── services/
            ├── api.js           # Axios 实例（拦截器）
            └── endpoints.js     # 全部 API 封装
```

---

## 3. 数据模型

### 3.1 ER 图（文字版）

```
users 1──N weekly_plans 1──N tasks
users 1──N topics
users 1──N experiments 1──N experiment_results
users 1──N notifications
users 1──1 reminder_settings
topics N──N experiments (via topic_experiment_links)
users 1──N uploads
```

### 3.2 表结构

| 表名 | 字段 | 说明 |
|------|------|------|
| `users` | id, username, email, hashed_password, created_at | 用户 |
| `weekly_plans` | id, user_id, week_start, week_end, created_at | 周计划 |
| `tasks` | id, plan_id, goal, sub_tasks(JSON), completion, blockers, sort_order | 任务 |
| `topics` | id, user_id, title, content, tags(JSON), status, created_at, updated_at | Topic |
| `experiments` | id, user_id, title, background, objective, setup, status, created_at | 实验 |
| `experiment_results` | id, experiment_id, version, description, configuration(JSON), result_data, conclusion | 实验迭代 |
| `topic_experiment_links` | id, topic_id, experiment_id, created_at | 关联 |
| `uploads` | id, filename, original_name, mime_type, size, created_at | 上传文件 |
| `notifications` | id, user_id, title, content, is_read, created_at | 通知 |
| `reminder_settings` | id, user_id, enabled, day_of_week, hour, channel | 提醒设置 |

### 3.3 JSON 字段约定

**`tasks.sub_tasks`**：
```json
[
  {"desc": "推导状态方程", "done": true},
  {"desc": "仿真验证", "done": false}
]
```

**`topics.tags`**：
```json
["控制", "RL", "仿真"]
```

**`experiment_results.configuration`**：
```json
{"Kp": 1.0, "Ki": 0.1, "Kd": 0.15}
```

---

## 4. API 速查

### 认证

| 方法 | 端点 | 说明 |
|------|------|------|
| POST | `/api/auth/register` | 注册 |
| POST | `/api/auth/login` | 登录（返回 JWT） |
| GET | `/api/auth/me` | 当前用户信息 |

### 每周任务

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/weekly/plans` | 所有周计划 |
| GET | `/api/weekly/plans/current` | 本周计划 |
| POST | `/api/weekly/plans` | 创建周计划 |
| POST | `/api/weekly/plans/{id}/copy` | 复制到下周 |
| DELETE | `/api/weekly/plans/{id}` | 删除周计划 |
| POST | `/api/weekly/plans/{id}/tasks` | 添加任务 |
| PATCH | `/api/weekly/tasks/{id}` | 更新任务（内联编辑） |
| DELETE | `/api/weekly/tasks/{id}` | 删除任务 |

### Topic

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/topics?search=&tag=&status=` | 搜索/过滤 |
| GET | `/api/topics/{id}` | 详情 |
| POST | `/api/topics` | 创建 |
| PATCH | `/api/topics/{id}` | 更新 |
| DELETE | `/api/topics/{id}` | 删除 |

### 实验

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/experiments?status=&search=` | 列表 |
| GET | `/api/experiments/{id}` | 详情（含 results） |
| POST | `/api/experiments` | 创建 |
| PATCH | `/api/experiments/{id}` | 更新 |
| DELETE | `/api/experiments/{id}` | 删除 |
| POST | `/api/experiments/{id}/results` | 添加迭代 |
| PATCH | `/api/experiments/results/{id}` | 更新迭代 |
| DELETE | `/api/experiments/results/{id}` | 删除迭代 |

### 其他

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/dashboard/stats` | 仪表盘统计 |
| POST | `/api/upload/image` | 图片上传 |
| GET | `/api/upload/files/{name}` | 获取上传文件 |
| POST | `/api/links` | 创建 Topic↔实验关联 |
| GET | `/api/links/topic/{id}` | Topic 的关联实验 |
| GET | `/api/links/experiment/{id}` | 实验的关联 Topic |
| DELETE | `/api/links/{id}` | 删除关联 |
| GET | `/api/notifications` | 通知列表 |
| PATCH | `/api/notifications/{id}/read` | 标记已读 |
| POST | `/api/notifications/read-all` | 全部已读 |
| GET | `/api/notifications/settings` | 提醒设置 |
| PUT | `/api/notifications/settings` | 更新提醒设置 |
| GET | `/api/export/weekly/{id}/excel` | 导出周报 Excel |
| GET | `/api/export/experiment/{id}/markdown` | 导出实验 MD |

---

## 5. 分阶段开发记录

### 阶段一：基础骨架与核心表功能 ✅

**目标**：注册登录、周计划表格、Topic、实验记录

| 任务 | 状态 | 说明 |
|------|------|------|
| FastAPI + SQLAlchemy 项目初始化 | ✅ | 异步 SQLite |
| 用户模块（注册/登录/JWT） | ✅ | bcrypt + jose |
| weekly_plans + tasks CRUD | ✅ | 含复制上周 |
| topics CRUD | ✅ | 搜索 + 标签过滤 |
| experiments CRUD | ✅ | 含 results 子表 |
| React + Ant Design 前端骨架 | ✅ | Vite + 路由 |
| 本周任务表格页面 | ✅ | 内联编辑 |
| Topic 列表 + Markdown 预览 | ✅ | 左右分栏 |
| 实验主页面 | ✅ | 卡片列表 + 详情 |
| Docker Compose | ✅ | 一键部署 |

### 阶段二：交互增强与实验迭代 ✅

**目标**：表格内联编辑增强、版本机制、文档体验提升

| 任务 | 状态 | 说明 |
|------|------|------|
| 表格行内编辑（失焦即保存） | ✅ | 单击切换编辑态 |
| experiment_results 版本机制 | ✅ | 自动递增 version |
| 实验三栏布局 + 时间线视图 | ✅ | Tabs + Timeline |
| Topic ↔ Experiment 关联 | ✅ | link 表 + 双向查询 |
| Markdown 编辑器增强 | ✅ | KaTeX + 代码高亮 + GFM |
| 图片上传 | ✅ | 上传 API + 文件存储 |

### 阶段三：自动化提醒与统计 ✅

**目标**：周报不遗漏，数据可回顾

| 任务 | 状态 | 说明 |
|------|------|------|
| APScheduler 定时任务 | ✅ | 周一 8:00 + 周四 9:00 |
| 邮件提醒 | ✅ | SMTP 可选配置 |
| 站内通知系统 | ✅ | 未读计数 + 全部已读 |
| 用户提醒设置 | ✅ | 可配置时间/渠道 |
| 仪表盘统计增强 | ✅ | 完成率/Topic/实验分布 |

### 阶段四：优化与扩展 ✅

**目标**：导入导出、搜索、移动端

| 任务 | 状态 | 说明 |
|------|------|------|
| 周报导出 Excel | ✅ | openpyxl 样式化 |
| 实验记录导出 Markdown | ✅ | 完整三栏+迭代 |
| 图片上传存储 | ✅ | UUID 文件名 |
| Windows 一键启动 | ✅ | start.bat 双模式 |
| 全文搜索 | ⬜ | 可用 PG tsvector 扩展 |
| 移动端 PWA | ⬜ | 待后续 |
| 协同编辑 | ⬜ | WebSocket + OT |

---

## 6. 部署指南

### 6.1 Windows 本地开发

```
1. 安装 Python 3.10+ 和 Node.js 18+
2. 双击 start.bat
3. 浏览器自动打开 http://localhost:3000
4. 停止：双击 stop.bat
```

### 6.2 Docker Compose

```bash
cd research-manager
docker compose up --build -d

# 查看日志
docker compose logs -f

# 停止
docker compose down
```

### 6.3 生产环境

```bash
# 1. 复制环境变量
cp .env.example .env
# 编辑 .env，修改 SECRET_KEY 和数据库配置

# 2. 如果用 PostgreSQL
# 修改 DATABASE_URL=postgresql+asyncpg://user:pass@host/dbname
# pip install asyncpg

# 3. 启动
cd backend && uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
cd frontend && npm run build  # 用 nginx 托管 dist/
```

---

## 7. 后续开发路线

### P1 — 高价值改进

| 任务 | 说明 | 预估 |
|------|------|------|
| 全文搜索 | PostgreSQL tsvector 或 Elasticsearch | 1 周 |
| 移动端 PWA | Service Worker + manifest | 1 周 |
| 实验记录导出 PDF | WeasyPrint 或 Playwright | 3 天 |
| 数据备份脚本 | pg_dump + 云存储定时上传 | 2 天 |

### P2 — 协同功能

| 任务 | 说明 | 预估 |
|------|------|------|
| 多用户权限 | 团队/角色/共享 | 2 周 |
| 协同编辑 | WebSocket + CRDT/OT | 3 周 |
| 评论系统 | 实验/Task 下的讨论 | 1 周 |

### P3 — 智能化

| 任务 | 说明 | 预估 |
|------|------|------|
| AI 周报摘要 | LLM 总结本周完成情况 | 3 天 |
| 实验结论分析 | 自动对比不同迭代的性能指标 | 1 周 |
| 智能推荐 | 基于历史推荐相关文献/Topic | 2 周 |

---

## 8. 已知问题与注意事项

| 问题 | 影响 | 解决方案 |
|------|------|----------|
| SQLite 并发写入限制 | 多用户同时编辑可能冲突 | 生产迁移到 PostgreSQL |
| 无文件大小限制配置 | 大文件可能撑满磁盘 | 已限制 10MB，可调 |
| JWT 无刷新机制 | Token 过期需重新登录 | 后续加 refresh token |
| 前端 bundle 较大 (~1.5MB) | 首屏加载慢 | 后续 code splitting |
| 通知仅站内 | 无法推送到手机/邮箱 | 邮件已支持，需配置 SMTP |

---

## 9. 开发备忘

### 常用命令

```bash
# 后端开发（热重载）
cd backend && uvicorn app.main:app --reload --port 8000

# 前端开发（热重载）
cd frontend && npm run dev

# 查看 API 文档
open http://localhost:8000/docs

# 数据库迁移（Alembic）
cd backend && alembic revision --autogenerate -m "描述"
cd backend && alembic upgrade head
```

### 数据库直接操作

```bash
# SQLite 命令行
sqlite3 backend/data/research.db

# 查看表
.tables

# 查看结构
.schema tasks
```

### 测试 API

```bash
# 注册
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"test","email":"test@example.com","password":"test123"}'

# 登录
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"test","password":"test123"}'

# 使用 Token
TOKEN="your-token-here"
curl http://localhost:8000/api/dashboard/stats \
  -H "Authorization: Bearer $TOKEN"
```
