const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { query } = require("./db");
const { getAppConfig, getDbConfig } = require("./config");

const app = express();
const { port: PORT, jwtSecret: JWT_SECRET, nodeEnv } = getAppConfig();
const dbConfig = getDbConfig();
const publicDir = path.join(__dirname, "..", "public");

if (nodeEnv === "production" && (!JWT_SECRET || JWT_SECRET === "replace-me" || JWT_SECRET === "please-change-this-before-production")) {
  throw new Error("生产环境必须设置安全的 JWT_SECRET。");
}

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(publicDir));

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
      canManageUsers: Boolean(user.can_manage_users),
    },
    JWT_SECRET,
    { expiresIn: "7d" },
  );
}

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    canManageUsers: Boolean(user.can_manage_users),
    createdAt: user.created_at,
    updatedAt: user.updated_at,
  };
}

function normalizeIssueTags(raw) {
  if (Array.isArray(raw)) {
    return raw.filter(Boolean);
  }
  if (!raw) {
    return [];
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) {
      return [];
    }
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
      } catch (_error) {
        return trimmed
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
      }
    }
    return trimmed
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) {
    return res.status(401).json({ message: "未登录或登录已过期。" });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.auth = payload;
    next();
  } catch (error) {
    return res.status(401).json({ message: "登录状态无效，请重新登录。" });
  }
}

function adminRequired(req, res, next) {
  if (!req.auth || req.auth.role !== "admin" || !req.auth.canManageUsers) {
    return res.status(403).json({ message: "只有管理员可以管理用户。" });
  }
  next();
}

app.post("/api/auth/login", async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ message: "请输入账号和密码。" });
  }
  const rows = await query(
    "SELECT id, username, password_hash, role, can_manage_users, created_at, updated_at FROM users WHERE username = ? LIMIT 1",
    [username],
  );
  const user = rows[0];
  if (!user) {
    return res.status(401).json({ message: "账号或密码错误。" });
  }
  const matched = await bcrypt.compare(password, user.password_hash);
  if (!matched) {
    return res.status(401).json({ message: "账号或密码错误。" });
  }
  const token = signToken(user);
  return res.json({
    token,
    user: sanitizeUser(user),
  });
});

app.get("/api/auth/me", authRequired, async (req, res) => {
  const rows = await query(
    "SELECT id, username, role, can_manage_users, created_at, updated_at FROM users WHERE id = ? LIMIT 1",
    [req.auth.sub],
  );
  if (!rows[0]) {
    return res.status(404).json({ message: "用户不存在。" });
  }
  return res.json({ user: sanitizeUser(rows[0]) });
});

app.get("/api/questions", authRequired, async (_req, res) => {
  const stages = await query(
    "SELECT id, stage_index AS `index`, title, description, question_count AS count, issue_tags AS issueTags FROM stage_configs ORDER BY sort_order ASC",
  );
  const questions = await query(
    "SELECT id, stage_id, category, question, subtitle, answer FROM questions ORDER BY stage_id ASC, sort_order ASC, id ASC",
  );

  const questionBanks = {};
  questions.forEach((item) => {
    if (!questionBanks[item.stage_id]) {
      questionBanks[item.stage_id] = [];
    }
    questionBanks[item.stage_id].push({
      id: item.id,
      category: item.category,
      question: item.question,
      subtitle: item.subtitle,
      answer: item.answer,
    });
  });

  const stageConfigs = stages.map((stage) => ({
    ...stage,
    issueTags: normalizeIssueTags(stage.issueTags),
  }));

  return res.json({ stageConfigs, questionBanks });
});

app.get("/api/users", authRequired, adminRequired, async (_req, res) => {
  const rows = await query(
    "SELECT id, username, role, can_manage_users, created_at, updated_at FROM users ORDER BY id ASC",
  );
  return res.json({
    users: rows.map(sanitizeUser),
  });
});

app.get("/api/admin/questions", authRequired, adminRequired, async (_req, res) => {
  const where = [];
  const params = [];
  if (_req.query.stageId) {
    where.push("q.stage_id = ?");
    params.push(_req.query.stageId);
  }
  if (_req.query.keyword) {
    where.push("(q.question LIKE ? OR q.category LIKE ? OR q.subtitle LIKE ?)");
    const keyword = `%${_req.query.keyword}%`;
    params.push(keyword, keyword, keyword);
  }
  const rows = await query(
    `
    SELECT q.id, q.stage_id AS stageId, q.category, q.question, q.subtitle, q.answer, q.sort_order AS sortOrder,
           s.title AS stageTitle
    FROM questions q
    JOIN stage_configs s ON s.id = q.stage_id
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY s.sort_order ASC, q.sort_order ASC, q.id ASC
    `,
    params,
  );
  return res.json({ questions: rows });
});

app.post("/api/users", authRequired, adminRequired, async (req, res) => {
  const { username, password, role } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ message: "用户名和密码不能为空。" });
  }
  const normalizedRole = role === "admin" ? "admin" : "user";
  const exists = await query("SELECT id FROM users WHERE username = ? LIMIT 1", [username]);
  if (exists.length) {
    return res.status(409).json({ message: "该用户名已存在。" });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await query(
    "INSERT INTO users (username, password_hash, role, can_manage_users, created_by) VALUES (?, ?, ?, ?, ?)",
    [username, passwordHash, normalizedRole, 0, req.auth.sub],
  );
  return res.json({ message: "用户创建成功。" });
});

app.post("/api/admin/questions", authRequired, adminRequired, async (req, res) => {
  const { stageId, category, question, subtitle, answer } = req.body || {};
  if (!stageId || !category || !question || !subtitle || !answer) {
    return res.status(400).json({ message: "题目阶段、分类、题目、说明和答案都不能为空。" });
  }
  const stageRows = await query("SELECT id FROM stage_configs WHERE id = ? LIMIT 1", [stageId]);
  if (!stageRows[0]) {
    return res.status(400).json({ message: "所选阶段不存在。" });
  }
  const orderRows = await query("SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextOrder FROM questions WHERE stage_id = ?", [stageId]);
  const nextOrder = orderRows[0]?.nextOrder || 1;
  const id = `${stageId}_${Date.now()}`;
  await query(
    "INSERT INTO questions (id, stage_id, category, question, subtitle, answer, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [id, stageId, category.trim(), question.trim(), subtitle.trim(), answer.trim(), nextOrder],
  );
  return res.json({ message: "题目创建成功。" });
});

app.put("/api/users/:id/role", authRequired, adminRequired, async (req, res) => {
  const { role } = req.body || {};
  const normalizedRole = role === "admin" ? "admin" : "user";
  const rows = await query("SELECT id, username FROM users WHERE id = ? LIMIT 1", [req.params.id]);
  const targetUser = rows[0];
  if (!targetUser) {
    return res.status(404).json({ message: "用户不存在。" });
  }
  const canManageUsers = targetUser.username === "liuyiqing" && normalizedRole === "admin" ? 1 : 0;
  await query(
    "UPDATE users SET role = ?, can_manage_users = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [normalizedRole, canManageUsers, req.params.id],
  );
  return res.json({ message: "角色更新成功。" });
});

app.put("/api/users/:id/password", authRequired, adminRequired, async (req, res) => {
  const { password } = req.body || {};
  if (!password) {
    return res.status(400).json({ message: "新密码不能为空。" });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await query("UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [
    passwordHash,
    req.params.id,
  ]);
  return res.json({ message: "密码更新成功。" });
});

app.put("/api/admin/questions/:id", authRequired, adminRequired, async (req, res) => {
  const { stageId, category, question, subtitle, answer } = req.body || {};
  if (!stageId || !category || !question || !subtitle || !answer) {
    return res.status(400).json({ message: "题目阶段、分类、题目、说明和答案都不能为空。" });
  }
  const rows = await query("SELECT id FROM questions WHERE id = ? LIMIT 1", [req.params.id]);
  if (!rows[0]) {
    return res.status(404).json({ message: "题目不存在。" });
  }
  await query(
    `
    UPDATE questions
    SET stage_id = ?, category = ?, question = ?, subtitle = ?, answer = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [stageId, category.trim(), question.trim(), subtitle.trim(), answer.trim(), req.params.id],
  );
  return res.json({ message: "题目更新成功。" });
});

app.delete("/api/users/:id", authRequired, adminRequired, async (req, res) => {
  const rows = await query("SELECT id, username FROM users WHERE id = ? LIMIT 1", [req.params.id]);
  const targetUser = rows[0];
  if (!targetUser) {
    return res.status(404).json({ message: "用户不存在。" });
  }
  if (String(targetUser.id) === String(req.auth.sub)) {
    return res.status(400).json({ message: "不能删除当前登录账号。" });
  }
  if (targetUser.username === "liuyiqing") {
    return res.status(400).json({ message: "默认管理员账号不能删除。" });
  }
  await query("DELETE FROM users WHERE id = ?", [req.params.id]);
  return res.json({ message: "用户已删除。" });
});

app.delete("/api/admin/questions/:id", authRequired, adminRequired, async (req, res) => {
  const rows = await query("SELECT id FROM questions WHERE id = ? LIMIT 1", [req.params.id]);
  if (!rows[0]) {
    return res.status(404).json({ message: "题目不存在。" });
  }
  await query("DELETE FROM questions WHERE id = ?", [req.params.id]);
  return res.json({ message: "题目已删除。" });
});

app.get("/api/config", authRequired, (_req, res) => {
  return res.json({
    aiConfigEnabled: true,
  });
});

app.get("/healthz", async (_req, res) => {
  try {
    await query("SELECT 1 AS ok");
    return res.json({
      ok: true,
      service: "zjnu-retest-console",
      database: dbConfig.database,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      message: error.message || "数据库连接失败。",
    });
  }
});

app.get("/", (_req, res) => {
  res.sendFile(path.join(publicDir, "login.html"));
});

app.get("/dashboard", (_req, res) => {
  res.sendFile(path.join(publicDir, "dashboard.html"));
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: error.message || "服务器内部错误。" });
});

app.listen(PORT, () => {
  const message = `Server running at http://localhost:${PORT}`;
  console.log(message);
  const logFile = path.join(__dirname, "..", "server.log");
  fs.writeFileSync(logFile, `${new Date().toISOString()} ${message}\n`);
});
