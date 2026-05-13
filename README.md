# 科研进度与记录管理系统

一站式科研管理平台：**每周任务追踪** × **灵感沉淀** × **实验归档**。

## 功能模块

### 📅 每周任务
- 以「周」为单位管理科研任务
- 表格内联编辑：单击单元格即可更新「完成情况」和「卡点」
- 一键复制上周计划，快速生成新一周框架
- 子任务支持勾选，直观展示进度

### 💡 灵感 / Topic
- Markdown 编辑器 + 实时预览
- 支持数学公式 (KaTeX)、代码高亮、表格
- 标签分类 + 全文搜索
- 状态流转：思考中 → 探索中 → 讨论中 / 已放弃

### 🧪 实验记录
- 三栏结构：理论背景 / 实验设置 / 结果记录
- 版本迭代机制：每次仿真/测试独立存档
- 配置快照 (JSON) + 结果数据 (Markdown)
- 时间线视图回顾实验演进

### 📊 仪表盘
- 本周任务完成率
- Topic 增长趋势
- 实验状态分布

## 技术栈

| 层 | 技术 |
|---|------|
| 后端 | Python 3.12 + FastAPI + SQLAlchemy (async) |
| 数据库 | SQLite（开发）/ PostgreSQL（生产） |
| 前端 | React 18 + Ant Design 5 + Vite |
| 文档渲染 | Markdown + KaTeX + 代码高亮 |
| 部署 | Docker Compose |

## 快速开始

### 方式一：Docker Compose（推荐）

```bash
cd research-manager
docker compose up --build
```

- 前端：http://localhost:3000
- 后端 API：http://localhost:8000
- Swagger 文档：http://localhost:8000/docs

### 方式二：本地开发

**后端：**
```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**前端：**
```bash
cd frontend
npm install
npm run dev
```

## 项目结构

```
research-manager/
├── backend/
│   ├── app/
│   │   ├── api/          # API 路由
│   │   ├── models/       # SQLAlchemy 模型
│   │   ├── schemas/      # Pydantic 校验
│   │   ├── core/         # 配置、数据库、安全
│   │   └── main.py       # FastAPI 入口
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/        # 页面组件
│   │   ├── components/   # 通用组件
│   │   └── services/     # API 封装
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## API 概览

| 模块 | 端点 | 说明 |
|------|------|------|
| 认证 | `POST /api/auth/register` | 注册 |
| | `POST /api/auth/login` | 登录（JWT） |
| 周计划 | `GET /api/weekly/plans` | 列表 |
| | `POST /api/weekly/plans` | 创建 |
| | `POST /api/weekly/plans/{id}/copy` | 复制到下周 |
| 任务 | `POST /api/weekly/plans/{id}/tasks` | 添加任务 |
| | `PATCH /api/weekly/tasks/{id}` | 更新任务 |
| Topic | `GET /api/topics?search=&tag=&status=` | 搜索/过滤 |
| | `POST /api/topics` | 创建 |
| 实验 | `GET /api/experiments` | 列表 |
| | `POST /api/experiments` | 创建 |
| | `POST /api/experiments/{id}/results` | 添加迭代 |
| 仪表盘 | `GET /api/dashboard/stats` | 统计数据 |

## 下一步

- [ ] Celery Beat 定时提醒（每周一邮件）
- [ ] 实验记录导出 PDF
- [ ] 全文搜索（PostgreSQL tsvector）
- [ ] 移动端 PWA 适配
- [ ] 协同编辑（WebSocket）
