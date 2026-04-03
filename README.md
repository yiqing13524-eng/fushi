# fushi

基于 `Node.js + Express + MySQL` 的复试模拟系统，支持：

- 管理员/学生账号登录
- 管理员添加用户、重置密码、改角色、删除用户
- 题库管理与抽题
- AI 整理问题与解决建议
- 复试报告生成与导出

## 本地启动

1. 安装依赖

```bash
npm install
```

2. 复制环境变量

```bash
cp .env.example .env
```

3. 填写数据库配置，然后初始化数据库

```bash
npm run db:init
```

4. 启动服务

```bash
npm start
```

访问：

- 登录页：[http://localhost:3000](http://localhost:3000)
- 健康检查：[http://localhost:3000/healthz](http://localhost:3000/healthz)

默认管理员：

- 用户名：`liuyiqing`
- 密码：`Lyq19560651306`

## Railway 快速部署

### 1. 准备仓库

```bash
git init
git add .
git commit -m "chore: prepare railway deployment"
```

然后把仓库推到你的 GitHub。

### 2. 在 Railway 创建项目

1. 登录 [Railway](https://railway.com/)
2. 选择 `Deploy from GitHub repo`
3. 选中这个项目仓库
4. 再创建一个 `MySQL` 服务

### 3. 配置环境变量

应用服务至少需要：

- `JWT_SECRET`

数据库可以用两种方式：

1. 直接使用 Railway MySQL 自动注入的变量  
支持：`MYSQLHOST`、`MYSQLPORT`、`MYSQLUSER`、`MYSQLPASSWORD`、`MYSQLDATABASE`

2. 手动配置通用变量  
支持：`DB_HOST`、`DB_PORT`、`DB_USER`、`DB_PASSWORD`、`DB_NAME`

可选管理员初始化变量：

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`

如果不填，默认仍会初始化：

- `liuyiqing / Lyq19560651306`

### 4. 初始化数据库

首次部署后，在 Railway 的应用终端里执行：

```bash
npm run db:init
```

### 5. 验证上线

打开 Railway 分配的网址，检查：

- `/healthz` 返回 `ok: true`
- 管理员可以登录
- 普通学生账号登录后看不到管理分区
- 题库能正常加载

## 生产注意事项

- 生产环境必须设置新的 `JWT_SECRET`
- 建议上线后立即修改默认管理员密码
- 当前方案适合试用版，面向中国大陆访问可能存在波动
