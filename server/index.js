const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mammoth = require("mammoth");
const pdfParse = require("pdf-parse");
const { query } = require("./db");
const { getAppConfig, getDbConfig, getWechatConfig } = require("./config");
const {
  buildMissingPaymentFields,
  isPaymentConfigured,
  createNativeOrder,
  queryOrderByOutTradeNo,
  parseWechatNotification,
  generateQrCodeDataUrl,
} = require("./wechat-pay");

const app = express();
const { port: PORT, jwtSecret: JWT_SECRET, nodeEnv } = getAppConfig();
const dbConfig = getDbConfig();
const wechatConfig = getWechatConfig();
const publicDir = path.join(__dirname, "..", "public");

if (nodeEnv === "production" && (!JWT_SECRET || JWT_SECRET === "replace-me" || JWT_SECRET === "please-change-this-before-production")) {
  throw new Error("生产环境必须设置安全的 JWT_SECRET。");
}

app.use(cors());
app.use(express.json({
  limit: "16mb",
  verify: (req, _res, buf) => {
    req.rawBody = buf.toString("utf8");
  },
}));
app.use(express.urlencoded({ extended: true, limit: "16mb" }));
app.use(express.static(publicDir));

function nowIso() {
  return new Date().toISOString();
}

function normalizeIssueTags(raw) {
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (!raw) return [];
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
      } catch (_error) {
        return trimmed.split(",").map((item) => item.trim()).filter(Boolean);
      }
    }
    return trimmed.split(",").map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

function parseJsonLike(raw, fallback) {
  if (raw === undefined || raw === null || raw === "") return fallback;
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch (_error) {
    return fallback;
  }
}

function normalizeStringList(raw) {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item || "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    const parsed = parseJsonLike(trimmed, null);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item || "").trim()).filter(Boolean);
    }
    return trimmed
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeFaqItems(raw) {
  const parsed = parseJsonLike(raw, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((item) => ({
      question: String(item?.question || item?.q || "").trim(),
      answer: String(item?.answer || item?.a || "").trim(),
    }))
    .filter((item) => item.question || item.answer);
}

function normalizeImportedQuestionItems(rawText, fallbackStageId) {
  const text = String(rawText || "").trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => ({
          stageId: String(item.stageId || fallbackStageId || "").trim(),
          category: String(item.category || "未分类").trim(),
          question: String(item.question || "").trim(),
          subtitle: String(item.subtitle || item.note || "").trim(),
          answer: String(item.answer || "").trim(),
        }))
        .filter((item) => item.stageId && item.question && item.subtitle && item.answer);
    }
  } catch (_error) {
    // fall through to text parser
  }
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block, index) => {
      const lines = block.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      const question = lines[0] || `导入题目 ${index + 1}`;
      const answer = lines.slice(1).join("\n") || "导入后请补充参考答案。";
      return {
        stageId: fallbackStageId,
        category: "导入题目",
        question,
        subtitle: "导入后请补充题目说明。",
        answer,
      };
    })
    .filter((item) => item.stageId);
}

async function extractImportedQuestionText(uploadedFile = null, rawText = "") {
  const directText = String(rawText || "").trim();
  if (directText) return directText;
  if (!uploadedFile?.dataUrl && !uploadedFile?.content) return "";

  const fileName = String(uploadedFile.fileName || uploadedFile.name || "").trim().toLowerCase();
  const encoded = uploadedFile.dataUrl
    ? String(uploadedFile.dataUrl).split(",").pop()
    : String(uploadedFile.content || "");
  if (!encoded) return "";

  const buffer = Buffer.from(encoded, "base64");
  if (!buffer.length) return "";

  if (fileName.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ buffer });
    return String(result.value || "").trim();
  }

  if (fileName.endsWith(".pdf")) {
    const result = await pdfParse(buffer);
    return String(result.text || "").trim();
  }

  if (fileName.endsWith(".json") || fileName.endsWith(".txt") || fileName.endsWith(".md")) {
    return buffer.toString("utf8").trim();
  }

  if (fileName.endsWith(".doc")) {
    return buffer.toString("utf8").replace(/\0/g, " ").trim() || buffer.toString("latin1").replace(/\0/g, " ").trim();
  }

  return buffer.toString("utf8").replace(/\0/g, " ").trim();
}

function cleanImportedQuestionText(rawText, fallbackStageId, useAiCleaning = false) {
  const text = String(rawText || "").trim();
  if (!text) return [];
  if (!useAiCleaning) {
    return normalizeImportedQuestionItems(text, fallbackStageId);
  }

  const jsonLikeItems = normalizeImportedQuestionItems(text, fallbackStageId);
  if (jsonLikeItems.length && String(text).trim().startsWith("[")) {
    return jsonLikeItems;
  }

  const normalized = text
    .replace(/\r/g, "\n")
    .replace(/【题目】|题目[:：]/g, "\nQ: ")
    .replace(/【说明】|说明[:：]|追问[:：]/g, "\nS: ")
    .replace(/【答案】|答案[:：]|参考答案[:：]|作答框架[:：]/g, "\nA: ")
    .replace(/【分类】|分类[:：]/g, "\nC: ");

  const blocks = normalized
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean);

  const items = blocks.map((block, index) => {
    const lines = block.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    let category = "导入题目";
    let question = "";
    let subtitle = "";
    let answer = "";

    lines.forEach((line, lineIndex) => {
      if (/^C:\s*/i.test(line)) {
        category = line.replace(/^C:\s*/i, "").trim() || category;
        return;
      }
      if (/^Q:\s*/i.test(line)) {
        question = line.replace(/^Q:\s*/i, "").trim();
        return;
      }
      if (/^S:\s*/i.test(line)) {
        subtitle = line.replace(/^S:\s*/i, "").trim();
        return;
      }
      if (/^A:\s*/i.test(line)) {
        const cleaned = line.replace(/^A:\s*/i, "").trim();
        answer = answer ? `${answer}\n${cleaned}` : cleaned;
        return;
      }
      if (!question) {
        question = line.replace(/^\d+[\.\、\)]\s*/, "").trim();
        return;
      }
      if (!subtitle && lineIndex <= 1) {
        subtitle = line;
        return;
      }
      answer = answer ? `${answer}\n${line}` : line;
    });

    return {
      stageId: fallbackStageId,
      category,
      question: question || `导入题目 ${index + 1}`,
      subtitle: subtitle || "AI 清洗后请确认题目说明。",
      answer: answer || "AI 清洗后请补充参考答案。",
    };
  });

  return items.filter((item) => item.stageId && item.question && item.subtitle && item.answer);
}

function normalizeProductPayload(body = {}) {
  const normalizedStatus = body.status === "published" ? "approved" : body.status;
  return {
    schoolId: body.schoolId || null,
    majorId: body.majorId || null,
    title: String(body.title || "").trim(),
    subtitle: String(body.subtitle || "").trim(),
    description: String(body.description || "").trim(),
    sellingPoints: normalizeStringList(body.sellingPoints),
    targetStudents: String(body.targetStudents || "").trim(),
    materialOutline: normalizeStringList(body.materialOutline),
    serviceNotes: normalizeStringList(body.serviceNotes),
    faqItems: normalizeFaqItems(body.faqItems),
    detailSortConfig: Array.isArray(body.detailSortConfig)
      ? body.detailSortConfig.map((item) => String(item || "").trim()).filter(Boolean)
      : ["description", "sellingPoints", "targetStudents", "materialOutline", "serviceNotes", "faqItems", "assets"],
    price: Number(body.price || 0),
    status: ["draft", "pending_review", "approved", "rejected", "archived"].includes(normalizedStatus) ? normalizedStatus : "draft",
    wechatEnabled: body.wechatEnabled === false ? 0 : 1,
    reviewComment: String(body.reviewComment || "").trim(),
  };
}

function hydrateProduct(row) {
  if (!row) return null;
  return {
    ...row,
    subtitle: row.subtitle || "",
    description: row.description || "",
    targetStudents: row.targetStudents || "",
    sellingPoints: normalizeStringList(row.sellingPoints),
    materialOutline: normalizeStringList(row.materialOutline),
    serviceNotes: normalizeStringList(row.serviceNotes),
    faqItems: normalizeFaqItems(row.faqItems),
    detailSortConfig: normalizeStringList(row.detailSortConfig),
    reviewComment: row.reviewComment || "",
    uploaderName: row.uploaderName || row.uploaderUsername || "",
    uploaderUsername: row.uploaderUsername || "",
    reviewerName: row.reviewerName || row.reviewerUsername || "",
    reviewerUsername: row.reviewerUsername || "",
  };
}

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

async function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) {
    return res.status(401).json({ message: "未登录或登录已过期。" });
  }
  try {
    req.auth = jwt.verify(token, JWT_SECRET);
    const user = await getUserById(req.auth.sub);
    if (!user) {
      return res.status(401).json({ message: "登录状态无效，请重新登录。" });
    }
    req.currentUser = user;
    if (user.role === "agent") {
      if (user.account_status !== "active") {
        return res.status(403).json({ message: "当前代理账号尚未审核通过或已停用。" });
      }
      const assignment = await getAgentPrimaryAssignment(user.id);
      if (!assignment || !assignment.majorEnabled) {
        return res.status(403).json({ message: "当前代理绑定的学校专业已停用，请联系管理员重新分配。" });
      }
    }
    return next();
  } catch (_error) {
    return res.status(401).json({ message: "登录状态无效，请重新登录。" });
  }
}

function roleRequired(...roles) {
  return (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return res.status(403).json({ message: "当前账号没有权限执行该操作。" });
    }
    return next();
  };
}

function adminRequired(req, res, next) {
  if (!req.auth || req.auth.role !== "admin" || !req.auth.canManageUsers) {
    return res.status(403).json({ message: "只有管理员可以执行该操作。" });
  }
  return next();
}

function sanitizeRichUser(row) {
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    canManageUsers: Boolean(row.can_manage_users),
    accountStatus: row.account_status || "active",
    reviewNote: row.review_note || "",
    fullName: row.full_name || "",
    phone: row.phone || "",
    schoolId: row.school_id || null,
    schoolName: row.school_name || "",
    majorId: row.major_id || null,
    majorName: row.major_name || "",
    majorCode: row.major_code || "",
    wechatBound: Boolean(row.wechat_bound),
    agentAssignment: row.assignment_major_id
      ? {
          schoolId: row.assignment_school_id,
          schoolName: row.assignment_school_name || "",
          majorId: row.assignment_major_id,
          majorName: row.assignment_major_name || "",
          majorCode: row.assignment_major_code || "",
        }
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getUserByIdentifier(identifier) {
  const rows = await query(
    `
    SELECT
      u.*,
      p.full_name,
      p.phone,
      p.school_id,
      p.major_id,
      p.wechat_bound,
      u.account_status,
      u.review_note,
      s.name AS school_name,
      m.name AS major_name,
      m.code AS major_code,
      aa.school_id AS assignment_school_id,
      aas.name AS assignment_school_name,
      aa.major_id AS assignment_major_id,
      aam.name AS assignment_major_name,
      aam.code AS assignment_major_code
    FROM users u
    LEFT JOIN user_profiles p ON p.user_id = u.id
    LEFT JOIN schools s ON s.id = p.school_id
    LEFT JOIN majors m ON m.id = p.major_id
    LEFT JOIN agent_assignments aa ON aa.agent_user_id = u.id AND aa.is_primary = 1
    LEFT JOIN schools aas ON aas.id = aa.school_id
    LEFT JOIN majors aam ON aam.id = aa.major_id
    WHERE u.username = ? OR p.phone = ?
    LIMIT 1
    `,
    [identifier, identifier],
  );
  return rows[0] || null;
}

async function getUserById(userId) {
  const rows = await query(
    `
    SELECT
      u.*,
      p.full_name,
      p.phone,
      p.school_id,
      p.major_id,
      p.wechat_bound,
      u.account_status,
      u.review_note,
      s.name AS school_name,
      m.name AS major_name,
      m.code AS major_code,
      aa.school_id AS assignment_school_id,
      aas.name AS assignment_school_name,
      aa.major_id AS assignment_major_id,
      aam.name AS assignment_major_name,
      aam.code AS assignment_major_code
    FROM users u
    LEFT JOIN user_profiles p ON p.user_id = u.id
    LEFT JOIN schools s ON s.id = p.school_id
    LEFT JOIN majors m ON m.id = p.major_id
    LEFT JOIN agent_assignments aa ON aa.agent_user_id = u.id AND aa.is_primary = 1
    LEFT JOIN schools aas ON aas.id = aa.school_id
    LEFT JOIN majors aam ON aam.id = aa.major_id
    WHERE u.id = ?
    LIMIT 1
    `,
    [userId],
  );
  return rows[0] || null;
}

async function getStagePayload(schoolId, majorId) {
  const stages = await query(
    "SELECT id, stage_index AS `index`, title, description, question_count AS count, issue_tags AS issueTags FROM stage_configs ORDER BY sort_order ASC",
  );
  const questions = await query(
    `
    SELECT id, stage_id, category, question, subtitle, answer
    FROM questions
    WHERE school_id = ? AND major_id = ?
    ORDER BY stage_id ASC, sort_order ASC, id ASC
    `,
    [schoolId, majorId],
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

  return {
    stageConfigs: stages.map((stage) => ({ ...stage, issueTags: normalizeIssueTags(stage.issueTags) })),
    questionBanks,
  };
}

async function getPrimaryAgentForMajor(majorId) {
  const rows = await query(
    `
    SELECT aa.agent_user_id
    FROM agent_assignments aa
    JOIN users u ON u.id = aa.agent_user_id AND u.role = 'agent' AND u.account_status = 'active'
    JOIN majors m ON m.id = aa.major_id AND m.is_enabled = 1
    WHERE aa.major_id = ?
    ORDER BY aa.is_primary DESC, aa.id ASC
    LIMIT 1
    `,
    [majorId],
  );
  return rows[0]?.agent_user_id || null;
}

async function getAgentPrimaryAssignment(agentUserId) {
  const rows = await query(
    `
    SELECT aa.school_id AS schoolId, aa.major_id AS majorId, m.is_enabled AS majorEnabled, m.name AS majorName, m.code AS majorCode, s.name AS schoolName
    FROM agent_assignments aa
    JOIN users u ON u.id = aa.agent_user_id AND u.role = 'agent'
    JOIN schools s ON s.id = aa.school_id
    JOIN majors m ON m.id = aa.major_id
    WHERE aa.agent_user_id = ?
    ORDER BY aa.is_primary DESC, aa.id ASC
    LIMIT 1
    `,
    [agentUserId],
  );
  return rows[0] || null;
}

async function canActivateAgent(userId) {
  const rows = await query(
    `
    SELECT
      u.id,
      aa.major_id AS majorId,
      aa.school_id AS schoolId,
      m.is_enabled AS majorEnabled
    FROM users u
    LEFT JOIN agent_assignments aa ON aa.agent_user_id = u.id AND aa.is_primary = 1
    LEFT JOIN majors m ON m.id = aa.major_id
    WHERE u.id = ? AND u.role = 'agent'
    LIMIT 1
    `,
    [userId],
  );
  const target = rows[0];
  if (!target) {
    return { ok: false, message: "代理用户不存在。" };
  }
  if (!target.majorId || !target.schoolId) {
    return { ok: false, message: "该代理还未绑定学校专业。" };
  }
  if (!target.majorEnabled) {
    return { ok: false, message: "该代理绑定的学校专业已停用，不能启用。" };
  }
  const conflictRows = await query(
    `
    SELECT u.username, p.full_name AS fullName
    FROM agent_assignments aa
    JOIN users u ON u.id = aa.agent_user_id
    LEFT JOIN user_profiles p ON p.user_id = u.id
    WHERE aa.major_id = ? AND u.role = 'agent' AND u.account_status = 'active' AND u.id <> ?
    LIMIT 1
    `,
    [target.majorId, userId],
  );
  if (conflictRows[0]) {
    return {
      ok: false,
      message: `该学校专业当前已有生效代理：${conflictRows[0].fullName || conflictRows[0].username}。请先停用旧代理。`,
    };
  }
  return { ok: true };
}

async function hasInterviewAccess(userId) {
  const rows = await query(
    `
    SELECT 1
    FROM orders
    WHERE user_id = ?
      AND status IN ('paid_pending_agent', 'unlocked')
    ORDER BY id DESC
    LIMIT 1
    `,
    [userId],
  );
  return Boolean(rows[0]);
}

async function getEnabledMajorForUser(userId) {
  const rows = await query(
    `
    SELECT m.id
    FROM user_profiles p
    JOIN majors m ON m.id = p.major_id
    WHERE p.user_id = ? AND m.is_enabled = 1
    LIMIT 1
    `,
    [userId],
  );
  return rows[0]?.id || null;
}

async function ensureInterviewAccess(req, res) {
  if (req.auth.role !== "student") {
    return true;
  }
  const enabledMajorId = await getEnabledMajorForUser(req.auth.sub);
  if (!enabledMajorId) {
    res.status(403).json({ message: "当前报考专业已停用，暂时不能新建模拟面试。" });
    return false;
  }
  const allowed = await hasInterviewAccess(req.auth.sub);
  if (!allowed) {
    res.status(403).json({ message: "购买资料并完成支付后，才能继续使用模拟面试功能。" });
    return false;
  }
  return true;
}

async function canAgentManageProduct(agentUserId, productId) {
  const rows = await query(
    `
    SELECT 1
    FROM material_products mp
    JOIN agent_assignments aa ON aa.major_id = mp.major_id AND aa.agent_user_id = ?
    WHERE mp.id = ?
    LIMIT 1
    `,
    [agentUserId, productId],
  );
  return Boolean(rows[0]);
}

function buildOrderNo() {
  return `ORD${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

function buildTransactionNo() {
  return `WX${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

function wechatEnabled() {
  return Boolean(wechatConfig.appId && wechatConfig.appSecret);
}

function wechatPaymentEnabled() {
  return isPaymentConfigured(wechatConfig);
}

function toFen(amount) {
  return Math.round(Number(amount || 0) * 100);
}

function normalizeDateTime(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function getOrderForPayment(orderId) {
  const rows = await query(
    `
    SELECT
      o.id,
      o.order_no AS orderNo,
      o.user_id AS userId,
      o.major_id AS majorId,
      o.amount,
      o.status,
      mp.title AS productTitle,
      mp.wechat_enabled AS wechatEnabled
    FROM orders o
    JOIN material_products mp ON mp.id = o.product_id
    WHERE o.id = ?
    LIMIT 1
    `,
    [orderId],
  );
  return rows[0] || null;
}

async function listOrders({ role, userId }) {
  const params = [];
  let where = "";
  if (role === "student") {
    where = "WHERE o.user_id = ?";
    params.push(userId);
  } else if (role === "agent") {
    where = "WHERE o.agent_user_id = ?";
    params.push(userId);
  }

  const rows = await query(
    `
    SELECT
      o.id,
      o.order_no AS orderNo,
      o.user_id AS userId,
      o.product_id AS productId,
      o.amount,
      o.status,
      o.paid_at AS paidAt,
      o.confirmed_at AS confirmedAt,
      o.unlocked_at AS unlockedAt,
      o.created_at AS createdAt,
      mp.title AS productTitle,
      s.name AS schoolName,
      m.name AS majorName,
      m.code AS majorCode,
      up.full_name AS studentName,
      up.phone AS studentPhone,
      agentProfile.full_name AS agentName
    FROM orders o
    JOIN material_products mp ON mp.id = o.product_id
    JOIN schools s ON s.id = o.school_id
    JOIN majors m ON m.id = o.major_id
    LEFT JOIN user_profiles up ON up.user_id = o.user_id
    LEFT JOIN user_profiles agentProfile ON agentProfile.user_id = o.agent_user_id
    ${where}
    ORDER BY o.id DESC
    `,
    params,
  );
  return rows;
}

async function getLatestPaymentTransaction(orderId) {
  const rows = await query(
    `
    SELECT
      id,
      transaction_no AS transactionNo,
      amount,
      status,
      payload_json AS payloadJson,
      paid_at AS paidAt
    FROM payment_transactions
    WHERE order_id = ?
    ORDER BY id DESC
    LIMIT 1
    `,
    [orderId],
  );
  if (!rows[0]) return null;
  const item = rows[0];
  let payload = null;
  if (item.payloadJson) {
    try {
      payload = typeof item.payloadJson === "string" ? JSON.parse(item.payloadJson) : item.payloadJson;
    } catch (_error) {
      payload = null;
    }
  }
  return { ...item, payload };
}

async function upsertInitiatedPaymentTransaction(order, paymentPayload) {
  const existing = await getLatestPaymentTransaction(order.id);
  const transactionNo = existing?.transactionNo || `INIT-${order.orderNo}`;
  if (existing) {
    await query(
      `
      UPDATE payment_transactions
      SET transaction_no = ?, amount = ?, status = 'initiated', payload_json = ?, paid_at = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
      `,
      [transactionNo, order.amount, JSON.stringify(paymentPayload), existing.id],
    );
    return transactionNo;
  }

  await query(
    `
    INSERT INTO payment_transactions (order_id, channel, transaction_no, amount, status, payload_json)
    VALUES (?, 'wechat', ?, ?, 'initiated', ?)
    `,
    [order.id, transactionNo, order.amount, JSON.stringify(paymentPayload)],
  );
  return transactionNo;
}

async function markOrderPaid(orderId, transactionNo, amountFen, payload, paidAt) {
  const existing = await getLatestPaymentTransaction(orderId);
  const amount = Number((Number(amountFen || 0) / 100).toFixed(2));
  const paidDate = normalizeDateTime(paidAt) || new Date();

  if (existing) {
    await query(
      `
      UPDATE payment_transactions
      SET transaction_no = ?, amount = ?, status = 'success', payload_json = ?, paid_at = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
      `,
      [transactionNo || existing.transactionNo, amount || existing.amount, JSON.stringify(payload || {}), paidDate, existing.id],
    );
  } else {
    await query(
      `
      INSERT INTO payment_transactions (order_id, channel, transaction_no, amount, status, payload_json, paid_at)
      VALUES (?, 'wechat', ?, ?, 'success', ?, ?)
      `,
      [orderId, transactionNo || buildTransactionNo(), amount, JSON.stringify(payload || {}), paidDate],
    );
  }

  await query(
    `
    UPDATE orders
    SET status = 'paid_pending_agent', paid_at = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND status = 'pending_payment'
    `,
    [paidDate, orderId],
  );
}

async function markPaymentClosed(orderId, payload) {
  const existing = await getLatestPaymentTransaction(orderId);
  if (!existing) return;
  await query(
    `
    UPDATE payment_transactions
    SET status = 'closed', payload_json = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [JSON.stringify(payload || {}), existing.id],
  );
}

async function syncProductCoverAsset(productId) {
  const coverRows = await query(
    "SELECT id FROM material_assets WHERE product_id = ? AND asset_type = 'preview' ORDER BY sort_order ASC, id ASC LIMIT 1",
    [productId],
  );
  await query(
    "UPDATE material_products SET cover_asset_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [coverRows[0]?.id || null, productId],
  );
}

function resolveRoleLabel(role) {
  if (role === "admin") return "管理员";
  if (role === "agent") return "学校代理人";
  return "学生";
}

app.get("/api/catalog/schools", async (_req, res) => {
  const rows = await query(
    "SELECT id, name, short_name AS shortName, is_enabled AS isEnabled, sort_order AS sortOrder FROM schools WHERE is_enabled = 1 ORDER BY sort_order ASC, id ASC",
  );
  return res.json({ schools: rows });
});

app.get("/api/catalog/schools/:id/majors", async (req, res) => {
  const rows = await query(
    `
    SELECT id, school_id AS schoolId, name, code, is_enabled AS isEnabled, sort_order AS sortOrder
    FROM majors
    WHERE school_id = ? AND is_enabled = 1
    ORDER BY sort_order ASC, id ASC
    `,
    [req.params.id],
  );
  return res.json({ majors: rows });
});

app.post("/api/auth/register", async (req, res) => {
  const { username, password, fullName, phone, schoolId, majorId } = req.body || {};
  if (!username || !password || !fullName || !phone || !schoolId || !majorId) {
    return res.status(400).json({ message: "注册请填写账号、密码、姓名、手机号、学校和专业代码。" });
  }
  const schoolRows = await query("SELECT id FROM schools WHERE id = ? AND is_enabled = 1 LIMIT 1", [schoolId]);
  const majorRows = await query("SELECT id FROM majors WHERE id = ? AND school_id = ? AND is_enabled = 1 LIMIT 1", [majorId, schoolId]);
  if (!schoolRows[0] || !majorRows[0]) {
    return res.status(400).json({ message: "学校或专业信息无效。" });
  }

  const usernameExists = await query("SELECT id FROM users WHERE username = ? LIMIT 1", [username.trim()]);
  if (usernameExists.length) {
    return res.status(409).json({ message: "该账号已存在。" });
  }
  const phoneExists = await query("SELECT user_id FROM user_profiles WHERE phone = ? LIMIT 1", [phone.trim()]);
  if (phoneExists.length) {
    return res.status(409).json({ message: "该手机号已被注册。" });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const result = await query(
    "INSERT INTO users (username, password_hash, role, can_manage_users) VALUES (?, ?, 'student', 0)",
    [username.trim(), passwordHash],
  );
  const userId = result.insertId;
  await query(
    `
    INSERT INTO user_profiles (user_id, full_name, phone, school_id, major_id, wechat_bound)
    VALUES (?, ?, ?, ?, ?, 0)
    `,
    [userId, fullName.trim(), phone.trim(), schoolId, majorId],
  );

  const user = await getUserById(userId);
  return res.json({
    message: "注册成功。",
    token: signToken(user),
    user: sanitizeRichUser(user),
  });
});

app.post("/api/auth/agent-register", async (req, res) => {
  const { username, password, fullName, phone, schoolId, majorId } = req.body || {};
  if (!username || !password || !fullName || !phone || !schoolId || !majorId) {
    return res.status(400).json({ message: "代理申请请填写账号、密码、姓名、手机号、学校和专业。" });
  }
  const schoolRows = await query("SELECT id FROM schools WHERE id = ? AND is_enabled = 1 LIMIT 1", [schoolId]);
  const majorRows = await query("SELECT id FROM majors WHERE id = ? AND school_id = ? AND is_enabled = 1 LIMIT 1", [majorId, schoolId]);
  if (!schoolRows[0] || !majorRows[0]) {
    return res.status(400).json({ message: "只能申请当前已激活的学校专业。" });
  }
  const activeAgentRows = await query(
    `
    SELECT u.id
    FROM agent_assignments aa
    JOIN users u ON u.id = aa.agent_user_id
    WHERE aa.major_id = ? AND u.role = 'agent' AND u.account_status = 'active'
    LIMIT 1
    `,
    [majorId],
  );
  if (activeAgentRows[0]) {
    return res.status(409).json({ message: "该学校专业当前已有生效代理，请联系管理员处理接管。" });
  }
  const usernameExists = await query("SELECT id FROM users WHERE username = ? LIMIT 1", [username.trim()]);
  if (usernameExists.length) {
    return res.status(409).json({ message: "该账号已存在。" });
  }
  const phoneExists = await query("SELECT user_id FROM user_profiles WHERE phone = ? LIMIT 1", [phone.trim()]);
  if (phoneExists.length) {
    return res.status(409).json({ message: "该手机号已被注册。" });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const result = await query(
    "INSERT INTO users (username, password_hash, role, can_manage_users, account_status, review_note) VALUES (?, ?, 'agent', 0, 'pending_review', '等待管理员审核')",
    [username.trim(), passwordHash],
  );
  await query(
    `
    INSERT INTO user_profiles (user_id, full_name, phone, school_id, major_id)
    VALUES (?, ?, ?, ?, ?)
    `,
    [result.insertId, fullName.trim(), phone.trim(), schoolId, majorId],
  );
  await query(
    `
    INSERT INTO agent_assignments (agent_user_id, school_id, major_id, is_primary)
    VALUES (?, ?, ?, 1)
    ON DUPLICATE KEY UPDATE school_id = VALUES(school_id), major_id = VALUES(major_id), is_primary = 1
    `,
    [result.insertId, schoolId, majorId],
  );
  return res.json({ message: "代理申请已提交，等待管理员审核通过后才能登录。" });
});

app.post("/api/auth/login", async (req, res) => {
  const { identifier, password, schoolId, majorId } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ message: "请输入账号/手机号和密码。" });
  }

  const user = await getUserByIdentifier(String(identifier).trim());
  if (!user) {
    return res.status(401).json({ message: "账号或密码错误。" });
  }
  const matched = await bcrypt.compare(password, user.password_hash);
  if (!matched) {
    return res.status(401).json({ message: "账号或密码错误。" });
  }

  if (user.role === "student") {
    if (!schoolId || !majorId) {
      return res.status(400).json({ message: "学生登录需要先选择学校和专业。" });
    }
    if (String(user.school_id) !== String(schoolId) || String(user.major_id) !== String(majorId)) {
      return res.status(403).json({ message: "该学生账号不属于当前选择的学校专业。" });
    }
  }

  if (user.role === "agent") {
    if (user.account_status !== "active") {
      return res.status(403).json({ message: user.account_status === "pending_review" ? "代理申请还在审核中，暂时不能登录。" : "当前代理账号已停用，请联系管理员。" });
    }
    if (!schoolId || !majorId) {
      return res.status(400).json({ message: "代理人登录需要先选择学校和专业。" });
    }
    if (String(user.assignment_school_id) !== String(schoolId) || String(user.assignment_major_id) !== String(majorId)) {
      return res.status(403).json({ message: "该代理账号没有当前学校专业的访问权限。" });
    }
    const assignment = await getAgentPrimaryAssignment(user.id);
    if (!assignment?.majorEnabled) {
      return res.status(403).json({ message: "当前学校专业已停用，代理账号暂不可登录。" });
    }
  }

  return res.json({
    token: signToken(user),
    user: sanitizeRichUser(user),
  });
});

app.get("/api/auth/me", authRequired, async (req, res) => {
  const user = await getUserById(req.auth.sub);
  if (!user) {
    return res.status(404).json({ message: "用户不存在。" });
  }
  return res.json({ user: sanitizeRichUser(user) });
});

app.get("/api/auth/wechat/config", (_req, res) => {
  return res.json({
    enabled: wechatEnabled(),
    appId: wechatConfig.appId || "",
  });
});

app.post("/api/auth/wechat/bind", authRequired, async (req, res) => {
  const { openid, unionid } = req.body || {};
  if (!openid) {
    return res.status(400).json({ message: "请提供 openid。" });
  }
  await query(
    `
    UPDATE user_profiles
    SET wx_openid = ?, wx_unionid = ?, wechat_bound = 1, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ?
    `,
    [String(openid).trim(), String(unionid || "").trim(), req.auth.sub],
  );
  const user = await getUserById(req.auth.sub);
  return res.json({
    message: wechatEnabled() ? "微信绑定信息已更新。" : "当前为本地演示绑定，正式上线请配置微信开放能力。",
    user: sanitizeRichUser(user),
  });
});

app.post("/api/auth/wechat/login", async (_req, res) => {
  return res.status(501).json({
    message: wechatEnabled() ? "微信登录接口预留，当前版本未接入真实授权回调。" : "当前环境未配置微信登录参数。",
  });
});

app.get("/api/questions", authRequired, async (req, res) => {
  if (!(await ensureInterviewAccess(req, res))) {
    return;
  }
  const user = req.currentUser || (await getUserById(req.auth.sub));
  const scopeSchoolId = user.assignment_school_id || user.school_id;
  const scopeMajorId = user.assignment_major_id || user.major_id;
  const payload = await getStagePayload(scopeSchoolId, scopeMajorId);
  return res.json(payload);
});

app.get("/api/products", authRequired, async (req, res) => {
  const user = await getUserById(req.auth.sub);
  const where = [];
  const params = [];

  if (req.auth.role === "student") {
    where.push("mp.school_id = ?");
    where.push("mp.major_id = ?");
    where.push("mp.status = 'approved'");
    params.push(user.school_id, user.major_id);
  }

  if (req.auth.role === "agent") {
    where.push("EXISTS (SELECT 1 FROM agent_assignments aa WHERE aa.major_id = mp.major_id AND aa.agent_user_id = ?)");
    params.push(req.auth.sub);
  }

  if (req.query.schoolId) {
    where.push("mp.school_id = ?");
    params.push(req.query.schoolId);
  }
  if (req.query.majorId) {
    where.push("mp.major_id = ?");
    params.push(req.query.majorId);
  }

  const rows = await query(
    `
    SELECT
      mp.id,
      mp.school_id AS schoolId,
      mp.major_id AS majorId,
      mp.title,
      mp.subtitle,
      mp.description,
      mp.selling_points AS sellingPoints,
      mp.target_students AS targetStudents,
      mp.material_outline AS materialOutline,
      mp.service_notes AS serviceNotes,
      mp.faq_items AS faqItems,
      mp.detail_sort_config AS detailSortConfig,
      mp.price,
      mp.status,
      mp.wechat_enabled AS wechatEnabled,
      mp.cover_asset_id AS coverAssetId,
      mp.submitted_by AS submittedBy,
      mp.submitted_at AS submittedAt,
      mp.approved_by AS approvedBy,
      mp.approved_at AS approvedAt,
      mp.rejected_by AS rejectedBy,
      mp.rejected_at AS rejectedAt,
      mp.review_comment AS reviewComment,
      s.name AS schoolName,
      m.name AS majorName,
      m.code AS majorCode,
      cover.asset_url AS coverUrl,
      uploader.username AS uploaderUsername,
      uploaderProfile.full_name AS uploaderName,
      reviewer.username AS reviewerUsername,
      reviewerProfile.full_name AS reviewerName,
      (
        SELECT COUNT(*)
        FROM material_assets ma
        WHERE ma.product_id = mp.id AND ma.asset_type = 'preview'
      ) AS previewCount,
      (
        SELECT COUNT(*)
        FROM material_assets ma
        WHERE ma.product_id = mp.id AND ma.asset_type = 'paid'
      ) AS paidCount,
      (
        SELECT o.status
        FROM orders o
        WHERE o.product_id = mp.id AND o.user_id = ?
        ORDER BY o.id DESC
        LIMIT 1
      ) AS myOrderStatus
    FROM material_products mp
    JOIN schools s ON s.id = mp.school_id
    JOIN majors m ON m.id = mp.major_id
    LEFT JOIN material_assets cover ON cover.id = mp.cover_asset_id
    LEFT JOIN users uploader ON uploader.id = COALESCE(mp.submitted_by, mp.created_by)
    LEFT JOIN user_profiles uploaderProfile ON uploaderProfile.user_id = uploader.id
    LEFT JOIN users reviewer ON reviewer.id = COALESCE(mp.approved_by, mp.rejected_by)
    LEFT JOIN user_profiles reviewerProfile ON reviewerProfile.user_id = reviewer.id
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY s.sort_order ASC, m.sort_order ASC, mp.id ASC
    `,
    [req.auth.sub, ...params],
  );
  return res.json({ products: rows.map(hydrateProduct) });
});

app.get("/api/products/:id", authRequired, async (req, res) => {
  const user = await getUserById(req.auth.sub);
  const rows = await query(
    `
    SELECT
      mp.id,
      mp.school_id AS schoolId,
      mp.major_id AS majorId,
      mp.title,
      mp.subtitle,
      mp.description,
      mp.selling_points AS sellingPoints,
      mp.target_students AS targetStudents,
      mp.material_outline AS materialOutline,
      mp.service_notes AS serviceNotes,
      mp.faq_items AS faqItems,
      mp.detail_sort_config AS detailSortConfig,
      mp.price,
      mp.status,
      mp.wechat_enabled AS wechatEnabled,
      mp.cover_asset_id AS coverAssetId,
      mp.submitted_by AS submittedBy,
      mp.submitted_at AS submittedAt,
      mp.approved_by AS approvedBy,
      mp.approved_at AS approvedAt,
      mp.rejected_by AS rejectedBy,
      mp.rejected_at AS rejectedAt,
      mp.review_comment AS reviewComment,
      s.name AS schoolName,
      m.name AS majorName,
      m.code AS majorCode,
      cover.asset_url AS coverUrl,
      uploader.username AS uploaderUsername,
      uploaderProfile.full_name AS uploaderName,
      reviewer.username AS reviewerUsername,
      reviewerProfile.full_name AS reviewerName
    FROM material_products mp
    JOIN schools s ON s.id = mp.school_id
    JOIN majors m ON m.id = mp.major_id
    LEFT JOIN material_assets cover ON cover.id = mp.cover_asset_id
    LEFT JOIN users uploader ON uploader.id = COALESCE(mp.submitted_by, mp.created_by)
    LEFT JOIN user_profiles uploaderProfile ON uploaderProfile.user_id = uploader.id
    LEFT JOIN users reviewer ON reviewer.id = COALESCE(mp.approved_by, mp.rejected_by)
    LEFT JOIN user_profiles reviewerProfile ON reviewerProfile.user_id = reviewer.id
    WHERE mp.id = ?
    LIMIT 1
    `,
    [req.params.id],
  );
  const product = rows[0];
  if (!product) {
    return res.status(404).json({ message: "资料包不存在。" });
  }
  if (req.auth.role === "student") {
    if (product.status !== "approved" || String(product.schoolId) !== String(user.school_id) || String(product.majorId) !== String(user.major_id)) {
      return res.status(404).json({ message: "资料包不存在。" });
    }
  }
  if (req.auth.role === "agent" && !(await canAgentManageProduct(req.auth.sub, product.id))) {
    return res.status(404).json({ message: "资料包不存在。" });
  }
  return res.json({ product: hydrateProduct(product) });
});

app.get("/api/products/:id/assets", authRequired, async (req, res) => {
  const productRows = await query("SELECT id, school_id AS schoolId, major_id AS majorId, status FROM material_products WHERE id = ? LIMIT 1", [req.params.id]);
  const product = productRows[0];
  if (!product) {
    return res.status(404).json({ message: "资料包不存在。" });
  }

  let assetTypeSql = "AND asset_type = 'preview'";
  if (req.auth.role === "admin") {
    assetTypeSql = "";
  } else if (req.auth.role === "agent" && (await canAgentManageProduct(req.auth.sub, product.id))) {
    assetTypeSql = "";
  } else if (req.auth.role === "student") {
    const user = await getUserById(req.auth.sub);
    if (String(product.schoolId) !== String(user.school_id) || String(product.majorId) !== String(user.major_id)) {
      return res.status(403).json({ message: "只能查看自己报考学校专业对应的资料图片。" });
    }
    const orderRows = await query(
      `
      SELECT status
      FROM orders
      WHERE user_id = ? AND product_id = ?
      ORDER BY id DESC
      LIMIT 1
      `,
      [req.auth.sub, product.id],
    );
    const status = orderRows[0]?.status || "";
    if (status === "unlocked") {
      assetTypeSql = "";
    } else if (product.status !== "approved") {
      return res.status(404).json({ message: "资料包不存在。" });
    }
  }

  const assets = await query(
    `
    SELECT id, product_id AS productId, title, asset_url AS assetUrl, asset_type AS assetType, sort_order AS sortOrder
    FROM material_assets
    WHERE product_id = ?
    ${assetTypeSql}
    ORDER BY sort_order ASC, id ASC
    `,
    [product.id],
  );

  return res.json({ assets });
});

app.post("/api/orders", authRequired, roleRequired("student"), async (req, res) => {
  const { productId } = req.body || {};
  if (!productId) {
    return res.status(400).json({ message: "请选择要购买的资料包。" });
  }
  const user = await getUserById(req.auth.sub);
  const enabledMajorId = await getEnabledMajorForUser(req.auth.sub);
  if (!enabledMajorId) {
    return res.status(403).json({ message: "当前报考专业已停用，暂时不能新建订单。" });
  }
  const productRows = await query(
    "SELECT id, school_id AS schoolId, major_id AS majorId, price, status FROM material_products WHERE id = ? LIMIT 1",
    [productId],
  );
  const product = productRows[0];
  if (!product || product.status !== "approved") {
    return res.status(404).json({ message: "资料包不存在或未上架。" });
  }
  if (String(product.schoolId) !== String(user.school_id) || String(product.majorId) !== String(user.major_id)) {
    return res.status(403).json({ message: "学生只能购买自己报考学校专业对应的资料。" });
  }

  const existing = await query(
    `
    SELECT id, order_no AS orderNo, status
    FROM orders
    WHERE user_id = ? AND product_id = ? AND status IN ('pending_payment', 'paid_pending_agent', 'unlocked')
    ORDER BY id DESC
    LIMIT 1
    `,
    [req.auth.sub, productId],
  );
  if (existing[0]) {
    return res.json({ message: "已存在进行中的订单。", order: existing[0] });
  }

  const agentUserId = await getPrimaryAgentForMajor(product.majorId);
  const orderNo = buildOrderNo();
  const result = await query(
    `
    INSERT INTO orders (order_no, user_id, product_id, school_id, major_id, agent_user_id, amount, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_payment')
    `,
    [orderNo, req.auth.sub, productId, product.schoolId, product.majorId, agentUserId, product.price],
  );

  return res.json({
    message: "订单已创建。",
    order: {
      id: result.insertId,
      orderNo,
      status: "pending_payment",
      amount: Number(product.price),
    },
  });
});

app.get("/api/orders", authRequired, async (req, res) => {
  const rows = await listOrders({ role: req.auth.role, userId: req.auth.sub });
  return res.json({ orders: rows });
});

app.post("/api/orders/:id/pay", authRequired, roleRequired("student"), async (req, res) => {
  const order = await getOrderForPayment(req.params.id);
  if (!order) {
    return res.status(404).json({ message: "订单不存在。" });
  }
  if (String(order.userId) !== String(req.auth.sub)) {
    return res.status(403).json({ message: "不能支付他人的订单。" });
  }
  if (!order.wechatEnabled) {
    return res.status(400).json({ message: "当前资料包未开启微信支付。" });
  }
  if (order.status !== "pending_payment") {
    return res.json({ message: "当前订单无需重复支付。", order });
  }

  const missingFields = buildMissingPaymentFields(wechatConfig);
  if (missingFields.length) {
    const transactionNo = `MOCK-${Date.now()}`;
    await markOrderPaid(order.id, transactionNo, toFen(order.amount), { mock: true, reason: "wechat_not_configured" }, nowIso());
    const latestRows = await query(
      "SELECT id, order_no AS orderNo, amount, status, paid_at AS paidAt FROM orders WHERE id = ? LIMIT 1",
      [order.id],
    );
    return res.json({
      message: "当前使用模拟支付，订单已支付成功，等待代理确认。",
      simulated: true,
      missingFields,
      payment: {
        channel: "wechat",
        mode: "mock",
      },
      order: latestRows[0],
    });
  }

  const existing = await getLatestPaymentTransaction(order.id);
  let codeUrl = existing?.payload?.codeUrl || "";
  let qrCodeDataUrl = existing?.payload?.qrCodeDataUrl || "";
  let expiresAt = existing?.payload?.expiresAt || "";

  if (expiresAt && Number.isFinite(new Date(expiresAt).getTime()) && new Date(expiresAt).getTime() <= Date.now()) {
    codeUrl = "";
    qrCodeDataUrl = "";
    expiresAt = "";
  }

  if (!codeUrl) {
    const payment = await createNativeOrder(wechatConfig, {
      description: order.productTitle,
      outTradeNo: order.orderNo,
      totalFen: toFen(order.amount),
      attach: order.id,
    });
    codeUrl = payment.codeUrl;
    expiresAt = payment.expiresAt;
    qrCodeDataUrl = await generateQrCodeDataUrl(codeUrl);
    await upsertInitiatedPaymentTransaction(order, {
      mode: "native",
      codeUrl,
      qrCodeDataUrl,
      expiresAt,
      createdAt: nowIso(),
    });
  }

  return res.json({
    message: "请使用微信扫码完成支付。",
    payment: {
      channel: "wechat",
      mode: "native",
      codeUrl,
      qrCodeDataUrl,
      expiresAt,
      pollUrl: `/api/orders/${order.id}/pay/status`,
    },
    order: {
      id: order.id,
      orderNo: order.orderNo,
      amount: order.amount,
      status: order.status,
    },
  });
});

app.get("/api/orders/:id/pay/status", authRequired, roleRequired("student"), async (req, res) => {
  const order = await getOrderForPayment(req.params.id);
  if (!order) {
    return res.status(404).json({ message: "订单不存在。" });
  }
  if (String(order.userId) !== String(req.auth.sub)) {
    return res.status(403).json({ message: "不能查询他人的订单。" });
  }

  if (order.status !== "pending_payment") {
    return res.json({
      order: {
        id: order.id,
        orderNo: order.orderNo,
        amount: order.amount,
        status: order.status,
      },
      paymentStatus: {
        mode: "native",
        tradeState: order.status === "paid_pending_agent" || order.status === "unlocked" ? "SUCCESS" : order.status.toUpperCase(),
      },
    });
  }

  if (!wechatPaymentEnabled()) {
    return res.json({
      order: {
        id: order.id,
        orderNo: order.orderNo,
        amount: order.amount,
        status: order.status,
      },
      paymentStatus: {
        mode: "unconfigured",
        tradeState: "NOT_CONFIGURED",
      },
    });
  }

  try {
    const result = await queryOrderByOutTradeNo(wechatConfig, order.orderNo);
    const tradeState = result?.trade_state || "NOTPAY";

    if (tradeState === "SUCCESS") {
      await markOrderPaid(order.id, result.transaction_id, result.amount?.payer_total || toFen(order.amount), result, result.success_time);
    } else if (tradeState === "CLOSED") {
      await markPaymentClosed(order.id, result);
    }

    const latestRows = await query(
      "SELECT id, order_no AS orderNo, amount, status, paid_at AS paidAt FROM orders WHERE id = ? LIMIT 1",
      [order.id],
    );

    return res.json({
      order: latestRows[0],
      paymentStatus: {
        mode: "native",
        tradeState,
        transactionId: result?.transaction_id || "",
        bankType: result?.bank_type || "",
        successTime: result?.success_time || null,
      },
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      message: error.message || "查询微信支付状态失败。",
    });
  }
});

app.post("/api/payments/wechat/notify", async (req, res) => {
  const rawBody = req.rawBody || JSON.stringify(req.body || {});
  try {
    if (!wechatPaymentEnabled()) {
      return res.status(400).json({ code: "FAIL", message: "微信支付未配置。" });
    }
    const { resource } = parseWechatNotification(wechatConfig, req.headers, rawBody);
    if (!resource?.out_trade_no) {
      return res.status(400).json({ code: "FAIL", message: "回调缺少商户订单号。" });
    }

    const orderRows = await query(
      "SELECT id, amount, status FROM orders WHERE order_no = ? LIMIT 1",
      [resource.out_trade_no],
    );
    const order = orderRows[0];
    if (!order) {
      return res.status(404).json({ code: "FAIL", message: "订单不存在。" });
    }

    if (resource.trade_state === "SUCCESS") {
      await markOrderPaid(
        order.id,
        resource.transaction_id,
        resource.amount?.payer_total || resource.amount?.total || toFen(order.amount),
        resource,
        resource.success_time,
      );
    } else if (resource.trade_state === "CLOSED") {
      await markPaymentClosed(order.id, resource);
    }

    return res.json({ code: "SUCCESS", message: "成功" });
  } catch (error) {
    return res.status(400).json({
      code: "FAIL",
      message: error.message || "支付回调处理失败。",
    });
  }
});

app.get("/api/agent/orders", authRequired, roleRequired("agent"), async (req, res) => {
  const rows = await listOrders({ role: "agent", userId: req.auth.sub });
  return res.json({ orders: rows });
});

app.post("/api/agent/orders/:id/confirm", authRequired, roleRequired("agent"), async (req, res) => {
  const rows = await query(
    "SELECT id, agent_user_id AS agentUserId, status FROM orders WHERE id = ? LIMIT 1",
    [req.params.id],
  );
  const order = rows[0];
  if (!order) {
    return res.status(404).json({ message: "订单不存在。" });
  }
  if (String(order.agentUserId) !== String(req.auth.sub)) {
    return res.status(403).json({ message: "该订单不属于当前代理人。" });
  }
  if (order.status !== "paid_pending_agent") {
    return res.status(400).json({ message: "当前订单不处于待代理确认状态。" });
  }
  await query(
    `
    UPDATE orders
    SET status = 'unlocked', confirmed_at = NOW(), unlocked_at = NOW(), updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [req.params.id],
  );
  return res.json({ message: "订单已确认，资料已向学生解锁。" });
});

app.get("/api/agent/summary", authRequired, roleRequired("agent"), async (req, res) => {
  const rows = await query(
    `
    SELECT
      (
        SELECT COUNT(DISTINCT up.user_id)
        FROM user_profiles up
        JOIN agent_assignments aa1 ON aa1.major_id = up.major_id
        WHERE aa1.agent_user_id = ?
      ) AS registeredCount,
      (
        SELECT COUNT(*)
        FROM orders o1
        WHERE o1.agent_user_id = ?
      ) AS orderCount,
      (
        SELECT COUNT(*)
        FROM orders o2
        WHERE o2.agent_user_id = ?
          AND o2.status IN ('paid_pending_agent', 'unlocked')
      ) AS paidCount,
      (
        SELECT COALESCE(SUM(o3.amount), 0)
        FROM orders o3
        WHERE o3.agent_user_id = ?
          AND o3.status IN ('paid_pending_agent', 'unlocked')
      ) AS paidAmount
    FROM agent_assignments aa
    WHERE aa.agent_user_id = ?
    LIMIT 1
    `,
    [req.auth.sub, req.auth.sub, req.auth.sub, req.auth.sub, req.auth.sub],
  );
  return res.json({ summary: rows[0] || { registeredCount: 0, orderCount: 0, paidCount: 0, paidAmount: 0 } });
});

app.get("/api/agent/products", authRequired, roleRequired("agent"), async (req, res) => {
  const rows = await query(
    `
    SELECT
      mp.id,
      mp.school_id AS schoolId,
      mp.major_id AS majorId,
      mp.title,
      mp.subtitle,
      mp.description,
      mp.selling_points AS sellingPoints,
      mp.target_students AS targetStudents,
      mp.material_outline AS materialOutline,
      mp.service_notes AS serviceNotes,
      mp.faq_items AS faqItems,
      mp.detail_sort_config AS detailSortConfig,
      mp.price,
      mp.status,
      mp.wechat_enabled AS wechatEnabled,
      mp.submitted_by AS submittedBy,
      mp.submitted_at AS submittedAt,
      mp.approved_by AS approvedBy,
      mp.approved_at AS approvedAt,
      mp.rejected_by AS rejectedBy,
      mp.rejected_at AS rejectedAt,
      mp.review_comment AS reviewComment,
      s.name AS schoolName,
      m.name AS majorName,
      m.code AS majorCode,
      cover.asset_url AS coverUrl,
      uploader.username AS uploaderUsername,
      uploaderProfile.full_name AS uploaderName,
      reviewer.username AS reviewerUsername,
      reviewerProfile.full_name AS reviewerName,
      (
        SELECT COUNT(*)
        FROM material_assets ma
        WHERE ma.product_id = mp.id AND ma.asset_type = 'preview'
      ) AS previewCount,
      (
        SELECT COUNT(*)
        FROM material_assets ma
        WHERE ma.product_id = mp.id AND ma.asset_type = 'paid'
      ) AS paidCount
    FROM material_products mp
    JOIN agent_assignments aa ON aa.major_id = mp.major_id AND aa.agent_user_id = ?
    JOIN schools s ON s.id = mp.school_id
    JOIN majors m ON m.id = mp.major_id
    LEFT JOIN material_assets cover ON cover.id = mp.cover_asset_id
    LEFT JOIN users uploader ON uploader.id = COALESCE(mp.submitted_by, mp.created_by)
    LEFT JOIN user_profiles uploaderProfile ON uploaderProfile.user_id = uploader.id
    LEFT JOIN users reviewer ON reviewer.id = COALESCE(mp.approved_by, mp.rejected_by)
    LEFT JOIN user_profiles reviewerProfile ON reviewerProfile.user_id = reviewer.id
    ORDER BY mp.id ASC
    `,
    [req.auth.sub],
  );
  return res.json({ products: rows.map(hydrateProduct) });
});

app.post("/api/agent/products", authRequired, roleRequired("agent"), async (req, res) => {
  const payload = normalizeProductPayload(req.body || {});
  const assignment = await getAgentPrimaryAssignment(req.auth.sub);
  if (!assignment) {
    return res.status(400).json({ message: "当前代理还没有绑定学校和专业。" });
  }
  const existing = await query("SELECT id FROM material_products WHERE major_id = ? LIMIT 1", [assignment.majorId]);
  if (existing[0]) {
    return res.status(409).json({ message: "当前专业已经存在资料卡片，请直接编辑。" });
  }
  const nextTitle = payload.title || "复试资料卡片";
  const result = await query(
    `
    INSERT INTO material_products (
      school_id, major_id, title, subtitle, description, selling_points, target_students,
      material_outline, service_notes, faq_items, detail_sort_config,
      price, status, wechat_enabled, created_by, updated_by
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)
    `,
    [
      assignment.schoolId,
      assignment.majorId,
      nextTitle,
      payload.subtitle,
      payload.description,
      JSON.stringify(payload.sellingPoints),
      payload.targetStudents,
      JSON.stringify(payload.materialOutline),
      JSON.stringify(payload.serviceNotes),
      JSON.stringify(payload.faqItems),
      JSON.stringify(payload.detailSortConfig),
      payload.price,
      payload.wechatEnabled,
      req.auth.sub,
      req.auth.sub,
    ],
  );
  return res.json({ message: "资料已创建为草稿，可继续编辑并提交审核。", productId: result.insertId });
});

app.put("/api/agent/products/:id", authRequired, roleRequired("agent"), async (req, res) => {
  const payload = normalizeProductPayload(req.body || {});
  if (!(await canAgentManageProduct(req.auth.sub, req.params.id))) {
    return res.status(403).json({ message: "当前代理无权编辑该资料包。" });
  }
  const existingRows = await query("SELECT status, title, review_comment AS reviewComment FROM material_products WHERE id = ? LIMIT 1", [req.params.id]);
  const currentStatus = existingRows[0]?.status || "draft";
  const nextStatus = currentStatus === "archived" ? "archived" : "draft";
  await query(
    `
    UPDATE material_products
    SET title = ?, subtitle = ?, description = ?, selling_points = ?, target_students = ?, material_outline = ?, service_notes = ?, faq_items = ?, detail_sort_config = ?, price = ?, wechat_enabled = ?, status = ?, approved_by = NULL, approved_at = NULL, updated_by = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [
      payload.title || existingRows[0]?.title || "复试资料卡片",
      payload.subtitle,
      payload.description,
      JSON.stringify(payload.sellingPoints),
      payload.targetStudents,
      JSON.stringify(payload.materialOutline),
      JSON.stringify(payload.serviceNotes),
      JSON.stringify(payload.faqItems),
      JSON.stringify(payload.detailSortConfig),
      payload.price,
      payload.wechatEnabled,
      nextStatus,
      req.auth.sub,
      req.params.id,
    ],
  );
  return res.json({ message: "资料已保存为草稿，可继续修改后提交审核。" });
});

app.post("/api/agent/products/:id/archive", authRequired, roleRequired("agent"), async (req, res) => {
  if (!(await canAgentManageProduct(req.auth.sub, req.params.id))) {
    return res.status(403).json({ message: "当前代理无权归档该资料包。" });
  }
  await query(
    `
    UPDATE material_products
    SET status = 'archived',
        updated_by = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [req.auth.sub, req.params.id],
  );
  return res.json({ message: "资料已归档。" });
});

app.post("/api/agent/products/:id/submit", authRequired, roleRequired("agent"), async (req, res) => {
  if (!(await canAgentManageProduct(req.auth.sub, req.params.id))) {
    return res.status(403).json({ message: "当前代理无权提交该资料包。" });
  }
  await query(
    `
    UPDATE material_products
    SET status = 'pending_review',
        submitted_by = ?,
        submitted_at = CURRENT_TIMESTAMP,
        approved_by = NULL,
        approved_at = NULL,
        rejected_by = NULL,
        rejected_at = NULL,
        review_comment = '',
        updated_by = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [req.auth.sub, req.auth.sub, req.params.id],
  );
  return res.json({ message: "资料已提交审核，学生端会在管理员审核通过后显示。" });
});

app.delete("/api/agent/products/:id", authRequired, roleRequired("agent"), async (req, res) => {
  if (!(await canAgentManageProduct(req.auth.sub, req.params.id))) {
    return res.status(403).json({ message: "当前代理无权删除该资料包。" });
  }
  await query("DELETE FROM material_products WHERE id = ?", [req.params.id]);
  return res.json({ message: "资料卡片已删除。" });
});

app.post("/api/agent/products/:id/assets", authRequired, roleRequired("agent"), async (req, res) => {
  const { title, assetUrl, assetType } = req.body || {};
  if (!(await canAgentManageProduct(req.auth.sub, req.params.id))) {
    return res.status(403).json({ message: "当前代理无权维护该资料包图片。" });
  }
  if (!assetUrl || !assetType) {
    return res.status(400).json({ message: "请提供图片内容和图片类型。" });
  }
  const orderRows = await query(
    "SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextOrder FROM material_assets WHERE product_id = ?",
    [req.params.id],
  );
  const nextOrder = orderRows[0]?.nextOrder || 1;
  await query(
    `
    INSERT INTO material_assets (product_id, title, asset_url, asset_type, sort_order)
    VALUES (?, ?, ?, ?, ?)
    `,
    [req.params.id, String(title || "").trim() || "资料图片", assetUrl, assetType === "paid" ? "paid" : "preview", nextOrder],
  );
  const coverRows = await query(
    "SELECT id FROM material_assets WHERE product_id = ? AND asset_type = 'preview' ORDER BY sort_order ASC, id ASC LIMIT 1",
    [req.params.id],
  );
  if (coverRows[0]) {
    await query("UPDATE material_products SET cover_asset_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [coverRows[0].id, req.params.id]);
  }
  return res.json({ message: "资料图片已上传。" });
});

app.post("/api/agent/assets/:id/set-cover", authRequired, roleRequired("agent"), async (req, res) => {
  const rows = await query(
    `
    SELECT ma.id, ma.product_id AS productId, ma.asset_type AS assetType
    FROM material_assets ma
    JOIN material_products mp ON mp.id = ma.product_id
    JOIN agent_assignments aa ON aa.major_id = mp.major_id AND aa.agent_user_id = ?
    WHERE ma.id = ?
    LIMIT 1
    `,
    [req.auth.sub, req.params.id],
  );
  const asset = rows[0];
  if (!asset) {
    return res.status(404).json({ message: "图片不存在或无权设置。" });
  }
  if (asset.assetType !== "preview") {
    return res.status(400).json({ message: "只有预览图可以设置为封面。" });
  }
  await query(
    "UPDATE material_products SET cover_asset_id = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [asset.id, req.auth.sub, asset.productId],
  );
  return res.json({ message: "封面图片已更新。" });
});

app.delete("/api/agent/assets/:id", authRequired, roleRequired("agent"), async (req, res) => {
  const rows = await query(
    `
    SELECT ma.id, ma.product_id AS productId
    FROM material_assets ma
    JOIN material_products mp ON mp.id = ma.product_id
    JOIN agent_assignments aa ON aa.major_id = mp.major_id AND aa.agent_user_id = ?
    WHERE ma.id = ?
    LIMIT 1
    `,
    [req.auth.sub, req.params.id],
  );
  if (!rows[0]) {
    return res.status(404).json({ message: "图片不存在或无权删除。" });
  }
  await query("DELETE FROM material_assets WHERE id = ?", [req.params.id]);
  await syncProductCoverAsset(rows[0].productId);
  return res.json({ message: "图片已删除。" });
});

app.get("/api/users", authRequired, adminRequired, async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.schoolId) {
    where.push("COALESCE(aa.school_id, p.school_id) = ?");
    params.push(req.query.schoolId);
  }
  if (req.query.majorId) {
    where.push("COALESCE(aa.major_id, p.major_id) = ?");
    params.push(req.query.majorId);
  }
  if (req.query.role) {
    where.push("u.role = ?");
    params.push(req.query.role);
  }
  if (req.query.status) {
    where.push("u.account_status = ?");
    params.push(req.query.status);
  }
  const rows = await query(
    `
    SELECT
      u.id,
      u.username,
      u.role,
      u.can_manage_users,
      u.account_status,
      u.review_note,
      u.created_at,
      u.updated_at,
      p.full_name,
      p.phone,
      p.school_id,
      p.major_id,
      s.name AS school_name,
      m.name AS major_name,
      m.code AS major_code,
      aa.school_id AS assignment_school_id,
      aa.major_id AS assignment_major_id,
      aas.name AS assignment_school_name,
      aam.name AS assignment_major_name,
      aam.code AS assignment_major_code
    FROM users u
    LEFT JOIN user_profiles p ON p.user_id = u.id
    LEFT JOIN schools s ON s.id = p.school_id
    LEFT JOIN majors m ON m.id = p.major_id
    LEFT JOIN agent_assignments aa ON aa.agent_user_id = u.id AND aa.is_primary = 1
    LEFT JOIN schools aas ON aas.id = aa.school_id
    LEFT JOIN majors aam ON aam.id = aa.major_id
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY COALESCE(aas.sort_order, s.sort_order), COALESCE(aam.sort_order, m.sort_order), u.role, u.id ASC
    `,
    params,
  );
  return res.json({
    users: rows.map((row) => ({
      id: row.id,
      username: row.username,
      role: row.role,
      roleLabel: resolveRoleLabel(row.role),
      canManageUsers: Boolean(row.can_manage_users),
      accountStatus: row.account_status || "active",
      reviewNote: row.review_note || "",
      fullName: row.full_name || "",
      phone: row.phone || "",
      schoolId: row.assignment_school_id || row.school_id || null,
      schoolName: row.assignment_school_name || row.school_name || "",
      majorId: row.assignment_major_id || row.major_id || null,
      majorName: row.assignment_major_name || row.major_name || "",
      majorCode: row.assignment_major_code || row.major_code || "",
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
  });
});

app.get("/api/agent/students", authRequired, roleRequired("agent"), async (req, res) => {
  const assignment = await getAgentPrimaryAssignment(req.auth.sub);
  if (!assignment?.majorId) {
    return res.json({ students: [] });
  }
  const rows = await query(
    `
    SELECT u.username, p.full_name AS fullName
    FROM users u
    JOIN user_profiles p ON p.user_id = u.id
    WHERE u.role = 'student' AND p.major_id = ?
    ORDER BY u.id ASC
    `,
    [assignment.majorId],
  );
  return res.json({ students: rows });
});

app.post("/api/users", authRequired, adminRequired, async (req, res) => {
  const { username, password, role, fullName, phone, schoolId, majorId } = req.body || {};
  if (!username || !password || !role || !fullName || !phone) {
    return res.status(400).json({ message: "请填写账号、密码、姓名、手机号和角色。" });
  }
  const normalizedRole = ["admin", "agent", "student"].includes(role) ? role : "student";
  if (normalizedRole !== "admin" && (!schoolId || !majorId)) {
    return res.status(400).json({ message: "代理人和学生必须绑定学校、专业和专业代码。" });
  }
  if (normalizedRole !== "admin") {
    const majorRows = await query("SELECT id FROM majors WHERE id = ? AND school_id = ? AND is_enabled = 1 LIMIT 1", [majorId, schoolId]);
    if (!majorRows[0]) {
      return res.status(400).json({ message: "只能绑定当前已激活的学校专业。" });
    }
  }

  const usernameExists = await query("SELECT id FROM users WHERE username = ? LIMIT 1", [username.trim()]);
  if (usernameExists.length) {
    return res.status(409).json({ message: "该账号已存在。" });
  }
  const phoneExists = await query("SELECT user_id FROM user_profiles WHERE phone = ? LIMIT 1", [phone.trim()]);
  if (phoneExists.length) {
    return res.status(409).json({ message: "该手机号已存在。" });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const result = await query(
    "INSERT INTO users (username, password_hash, role, can_manage_users, account_status, created_by) VALUES (?, ?, ?, ?, ?, ?)",
    [username.trim(), passwordHash, normalizedRole, normalizedRole === "admin" ? 1 : 0, "active", req.auth.sub],
  );

  await query(
    `
    INSERT INTO user_profiles (user_id, full_name, phone, school_id, major_id)
    VALUES (?, ?, ?, ?, ?)
    `,
    [result.insertId, fullName.trim(), phone.trim(), schoolId || null, majorId || null],
  );

  if (normalizedRole === "agent") {
    await query(
      `
      INSERT INTO agent_assignments (agent_user_id, school_id, major_id, is_primary)
      VALUES (?, ?, ?, 1)
      ON DUPLICATE KEY UPDATE is_primary = 1
      `,
      [result.insertId, schoolId, majorId],
    );
  }

  return res.json({ message: "用户创建成功。" });
});

app.put("/api/users/:id/role", authRequired, adminRequired, async (req, res) => {
  const { role } = req.body || {};
  const normalizedRole = ["admin", "agent", "student"].includes(role) ? role : "student";
  const rows = await query("SELECT id, username FROM users WHERE id = ? LIMIT 1", [req.params.id]);
  const targetUser = rows[0];
  if (!targetUser) {
    return res.status(404).json({ message: "用户不存在。" });
  }
  await query(
    "UPDATE users SET role = ?, can_manage_users = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [normalizedRole, normalizedRole === "admin" ? 1 : 0, req.params.id],
  );
  return res.json({ message: "角色更新成功。" });
});

app.put("/api/users/:id/status", authRequired, adminRequired, async (req, res) => {
  const { status, reviewNote } = req.body || {};
  const normalizedStatus = ["active", "pending_review", "disabled"].includes(status) ? status : "active";
  const rows = await query("SELECT id, role FROM users WHERE id = ? LIMIT 1", [req.params.id]);
  const user = rows[0];
  if (!user) {
    return res.status(404).json({ message: "用户不存在。" });
  }
  if (user.role === "agent" && normalizedStatus === "active") {
    const activationCheck = await canActivateAgent(req.params.id);
    if (!activationCheck.ok) {
      return res.status(409).json({ message: activationCheck.message });
    }
  }
  await query(
    "UPDATE users SET account_status = ?, review_note = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [normalizedStatus, String(reviewNote || "").trim(), req.params.id],
  );
  return res.json({ message: user.role === "agent" ? "代理状态已更新。" : "用户状态已更新。" });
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

app.delete("/api/users/:id", authRequired, adminRequired, async (req, res) => {
  const rows = await query("SELECT id, username FROM users WHERE id = ? LIMIT 1", [req.params.id]);
  const targetUser = rows[0];
  if (!targetUser) {
    return res.status(404).json({ message: "用户不存在。" });
  }
  if (String(targetUser.id) === String(req.auth.sub)) {
    return res.status(400).json({ message: "不能删除当前登录账号。" });
  }
  if (targetUser.username === adminSeedUsername()) {
    return res.status(400).json({ message: "默认管理员账号不能删除。" });
  }
  await query("DELETE FROM users WHERE id = ?", [req.params.id]);
  return res.json({ message: "用户已删除。" });
});

function adminSeedUsername() {
  return process.env.ADMIN_USERNAME || "liuyiqing";
}

app.get("/api/admin/schools", authRequired, adminRequired, async (_req, res) => {
  const rows = await query(
    "SELECT id, name, short_name AS shortName, is_enabled AS isEnabled, sort_order AS sortOrder, created_at AS createdAt, updated_at AS updatedAt FROM schools ORDER BY sort_order ASC, id ASC",
  );
  return res.json({ schools: rows });
});

app.post("/api/admin/schools", authRequired, adminRequired, async (req, res) => {
  const { name, shortName, isEnabled } = req.body || {};
  if (!name) {
    return res.status(400).json({ message: "学校名称不能为空。" });
  }
  const next = await query("SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextOrder FROM schools");
  await query(
    `
    INSERT INTO schools (name, short_name, is_enabled, sort_order)
    VALUES (?, ?, ?, ?)
    `,
    [String(name).trim(), String(shortName || "").trim(), isEnabled === false ? 0 : 1, next[0]?.nextOrder || 1],
  );
  return res.json({ message: "学校已创建。" });
});

app.put("/api/admin/schools/:id", authRequired, adminRequired, async (req, res) => {
  const { name, shortName, isEnabled } = req.body || {};
  await query(
    `
    UPDATE schools
    SET name = ?, short_name = ?, is_enabled = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [String(name || "").trim(), String(shortName || "").trim(), isEnabled ? 1 : 0, req.params.id],
  );
  return res.json({ message: "学校已更新。" });
});

app.get("/api/admin/majors", authRequired, adminRequired, async (req, res) => {
  const params = [];
  let where = "";
  if (req.query.schoolId) {
    where = "WHERE m.school_id = ?";
    params.push(req.query.schoolId);
  }
  const rows = await query(
    `
    SELECT
      m.id,
      m.school_id AS schoolId,
      m.name,
      m.code,
      m.is_enabled AS isEnabled,
      m.sort_order AS sortOrder,
      s.name AS schoolName,
      (
        SELECT u.id
        FROM agent_assignments aa
        JOIN users u ON u.id = aa.agent_user_id AND u.role = 'agent'
        WHERE aa.major_id = m.id
        ORDER BY (u.account_status = 'active') DESC, aa.is_primary DESC, aa.id ASC
        LIMIT 1
      ) AS agentUserId,
      (
        SELECT u.username
        FROM agent_assignments aa
        JOIN users u ON u.id = aa.agent_user_id AND u.role = 'agent'
        WHERE aa.major_id = m.id
        ORDER BY (u.account_status = 'active') DESC, aa.is_primary DESC, aa.id ASC
        LIMIT 1
      ) AS agentUsername,
      (
        SELECT p.full_name
        FROM agent_assignments aa
        JOIN users u ON u.id = aa.agent_user_id AND u.role = 'agent'
        LEFT JOIN user_profiles p ON p.user_id = u.id
        WHERE aa.major_id = m.id
        ORDER BY (u.account_status = 'active') DESC, aa.is_primary DESC, aa.id ASC
        LIMIT 1
      ) AS agentFullName,
      (
        SELECT u.account_status
        FROM agent_assignments aa
        JOIN users u ON u.id = aa.agent_user_id AND u.role = 'agent'
        WHERE aa.major_id = m.id
        ORDER BY (u.account_status = 'active') DESC, aa.is_primary DESC, aa.id ASC
        LIMIT 1
      ) AS agentStatus,
      m.created_at AS createdAt,
      m.updated_at AS updatedAt
    FROM majors m
    JOIN schools s ON s.id = m.school_id
    ${where}
    ORDER BY s.sort_order ASC, m.sort_order ASC, m.id ASC
    `,
    params,
  );
  return res.json({ majors: rows });
});

app.post("/api/admin/majors", authRequired, adminRequired, async (req, res) => {
  const { schoolId, name, code, isEnabled } = req.body || {};
  if (!schoolId || !name || !code) {
    return res.status(400).json({ message: "请填写学校、专业名称和专业代码。" });
  }
  const next = await query("SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextOrder FROM majors WHERE school_id = ?", [schoolId]);
  await query(
    `
    INSERT INTO majors (school_id, name, code, is_enabled, sort_order)
    VALUES (?, ?, ?, ?, ?)
    `,
    [schoolId, String(name).trim(), String(code).trim(), isEnabled === false ? 0 : 1, next[0]?.nextOrder || 1],
  );
  return res.json({ message: "专业已创建。" });
});

app.put("/api/admin/majors/:id", authRequired, adminRequired, async (req, res) => {
  const { schoolId, name, code, isEnabled } = req.body || {};
  await query(
    `
    UPDATE majors
    SET school_id = ?, name = ?, code = ?, is_enabled = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [schoolId, String(name || "").trim(), String(code || "").trim(), isEnabled ? 1 : 0, req.params.id],
  );
  if (!isEnabled) {
    await query(
      `
      UPDATE users u
      JOIN agent_assignments aa ON aa.agent_user_id = u.id
      SET u.account_status = 'disabled',
          u.review_note = '当前绑定专业已停用，请联系管理员重新分配',
          u.updated_at = CURRENT_TIMESTAMP
      WHERE aa.major_id = ? AND u.role = 'agent'
      `,
      [req.params.id],
    );
  }
  return res.json({ message: "专业已更新。" });
});

app.get("/api/admin/products", authRequired, adminRequired, async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.schoolId) {
    where.push("mp.school_id = ?");
    params.push(req.query.schoolId);
  }
  if (req.query.majorId) {
    where.push("mp.major_id = ?");
    params.push(req.query.majorId);
  }
  const rows = await query(
    `
    SELECT
      mp.id,
      mp.school_id AS schoolId,
      mp.major_id AS majorId,
      mp.title,
      mp.subtitle,
      mp.description,
      mp.selling_points AS sellingPoints,
      mp.target_students AS targetStudents,
      mp.material_outline AS materialOutline,
      mp.service_notes AS serviceNotes,
      mp.faq_items AS faqItems,
      mp.detail_sort_config AS detailSortConfig,
      mp.price,
      mp.status,
      mp.wechat_enabled AS wechatEnabled,
      mp.cover_asset_id AS coverAssetId,
      mp.submitted_by AS submittedBy,
      mp.submitted_at AS submittedAt,
      mp.approved_by AS approvedBy,
      mp.approved_at AS approvedAt,
      mp.rejected_by AS rejectedBy,
      mp.rejected_at AS rejectedAt,
      mp.review_comment AS reviewComment,
      s.name AS schoolName,
      m.name AS majorName,
      m.code AS majorCode,
      cover.asset_url AS coverUrl,
      uploader.username AS uploaderUsername,
      uploaderProfile.full_name AS uploaderName,
      reviewer.username AS reviewerUsername,
      reviewerProfile.full_name AS reviewerName,
      (
        SELECT COUNT(*)
        FROM material_assets ma
        WHERE ma.product_id = mp.id AND ma.asset_type = 'preview'
      ) AS previewCount,
      (
        SELECT COUNT(*)
        FROM material_assets ma
        WHERE ma.product_id = mp.id AND ma.asset_type = 'paid'
      ) AS paidCount
    FROM material_products mp
    JOIN schools s ON s.id = mp.school_id
    JOIN majors m ON m.id = mp.major_id
    LEFT JOIN material_assets cover ON cover.id = mp.cover_asset_id
    LEFT JOIN users uploader ON uploader.id = COALESCE(mp.submitted_by, mp.created_by)
    LEFT JOIN user_profiles uploaderProfile ON uploaderProfile.user_id = uploader.id
    LEFT JOIN users reviewer ON reviewer.id = COALESCE(mp.approved_by, mp.rejected_by)
    LEFT JOIN user_profiles reviewerProfile ON reviewerProfile.user_id = reviewer.id
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY s.sort_order ASC, m.sort_order ASC, mp.id ASC
    `,
    params,
  );
  return res.json({ products: rows.map(hydrateProduct) });
});

app.post("/api/admin/products", authRequired, adminRequired, async (req, res) => {
  const payload = normalizeProductPayload(req.body || {});
  if (!payload.schoolId || !payload.majorId || !payload.title) {
    return res.status(400).json({ message: "请填写学校、专业和资料标题。" });
  }
  const existing = await query("SELECT id FROM material_products WHERE major_id = ? LIMIT 1", [payload.majorId]);
  if (existing[0]) {
    return res.status(409).json({ message: "该专业已存在资料包，请直接编辑。" });
  }
  await query(
    `
    INSERT INTO material_products (
      school_id, major_id, title, subtitle, description, selling_points, target_students,
      material_outline, service_notes, faq_items, detail_sort_config,
      price, status, wechat_enabled, created_by, updated_by, approved_by, approved_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      payload.schoolId,
      payload.majorId,
      payload.title,
      payload.subtitle,
      payload.description,
      JSON.stringify(payload.sellingPoints),
      payload.targetStudents,
      JSON.stringify(payload.materialOutline),
      JSON.stringify(payload.serviceNotes),
      JSON.stringify(payload.faqItems),
      JSON.stringify(payload.detailSortConfig),
      payload.price,
      payload.status,
      payload.wechatEnabled,
      req.auth.sub,
      req.auth.sub,
      payload.status === "approved" ? req.auth.sub : null,
      payload.status === "approved" ? nowIso() : null,
    ],
  );
  return res.json({ message: "资料包已创建。" });
});

app.put("/api/admin/products/:id", authRequired, adminRequired, async (req, res) => {
  const payload = normalizeProductPayload(req.body || {});
  await query(
    `
    UPDATE material_products
    SET school_id = ?, major_id = ?, title = ?, subtitle = ?, description = ?, selling_points = ?, target_students = ?, material_outline = ?, service_notes = ?, faq_items = ?, detail_sort_config = ?, price = ?, status = ?, wechat_enabled = ?, review_comment = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [
      payload.schoolId,
      payload.majorId,
      payload.title,
      payload.subtitle,
      payload.description,
      JSON.stringify(payload.sellingPoints),
      payload.targetStudents,
      JSON.stringify(payload.materialOutline),
      JSON.stringify(payload.serviceNotes),
      JSON.stringify(payload.faqItems),
      JSON.stringify(payload.detailSortConfig),
      payload.price,
      payload.status,
      payload.wechatEnabled,
      payload.reviewComment,
      req.auth.sub,
      req.params.id,
    ],
  );
  return res.json({ message: "资料包已更新。" });
});

app.delete("/api/admin/products/:id", authRequired, adminRequired, async (req, res) => {
  const rows = await query("SELECT id, status FROM material_products WHERE id = ? LIMIT 1", [req.params.id]);
  const product = rows[0];
  if (!product) {
    return res.status(404).json({ message: "资料包不存在。" });
  }
  if (product.status !== "rejected") {
    return res.status(400).json({ message: "只有已驳回的资料才允许管理员删除。" });
  }
  await query("DELETE FROM material_products WHERE id = ?", [req.params.id]);
  return res.json({ message: "驳回资料已删除，代理可重新上传后再提交审核。" });
});

app.post("/api/admin/products/:id/approve", authRequired, adminRequired, async (req, res) => {
  const rows = await query("SELECT id FROM material_products WHERE id = ? LIMIT 1", [req.params.id]);
  if (!rows[0]) {
    return res.status(404).json({ message: "资料包不存在。" });
  }
  await query(
    `
    UPDATE material_products
    SET status = 'approved',
        approved_by = ?,
        approved_at = CURRENT_TIMESTAMP,
        rejected_by = NULL,
        rejected_at = NULL,
        review_comment = '',
        updated_by = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [req.auth.sub, req.auth.sub, req.params.id],
  );
  return res.json({ message: "资料已审批通过，学生端现在可以查看。" });
});

app.post("/api/admin/products/:id/reject", authRequired, adminRequired, async (req, res) => {
  const reviewComment = String(req.body?.reviewComment || "").trim();
  const rows = await query("SELECT id FROM material_products WHERE id = ? LIMIT 1", [req.params.id]);
  if (!rows[0]) {
    return res.status(404).json({ message: "资料包不存在。" });
  }
  await query(
    `
    UPDATE material_products
    SET status = 'rejected',
        approved_by = NULL,
        approved_at = NULL,
        rejected_by = ?,
        rejected_at = CURRENT_TIMESTAMP,
        review_comment = ?,
        updated_by = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [req.auth.sub, reviewComment, req.auth.sub, req.params.id],
  );
  return res.json({ message: "资料已驳回，代理可继续编辑后重新提交。" });
});

app.post("/api/admin/products/:id/assets", authRequired, adminRequired, async (req, res) => {
  const { title, assetUrl, assetType } = req.body || {};
  if (!assetUrl || !assetType) {
    return res.status(400).json({ message: "请提供图片内容和类型。" });
  }
  const next = await query("SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextOrder FROM material_assets WHERE product_id = ?", [req.params.id]);
  await query(
    `
    INSERT INTO material_assets (product_id, title, asset_url, asset_type, sort_order)
    VALUES (?, ?, ?, ?, ?)
    `,
    [req.params.id, String(title || "").trim() || "资料图片", assetUrl, assetType === "paid" ? "paid" : "preview", next[0]?.nextOrder || 1],
  );
  const coverRows = await query(
    "SELECT id FROM material_assets WHERE product_id = ? AND asset_type = 'preview' ORDER BY sort_order ASC, id ASC LIMIT 1",
    [req.params.id],
  );
  if (coverRows[0]) {
    await query("UPDATE material_products SET cover_asset_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [coverRows[0].id, req.params.id]);
  }
  return res.json({ message: "资料图片已上传。" });
});

app.post("/api/admin/assets/:id/set-cover", authRequired, adminRequired, async (req, res) => {
  const rows = await query(
    `
    SELECT id, product_id AS productId, asset_type AS assetType
    FROM material_assets
    WHERE id = ?
    LIMIT 1
    `,
    [req.params.id],
  );
  const asset = rows[0];
  if (!asset) {
    return res.status(404).json({ message: "图片不存在。" });
  }
  if (asset.assetType !== "preview") {
    return res.status(400).json({ message: "只有预览图可以设置为封面。" });
  }
  await query(
    "UPDATE material_products SET cover_asset_id = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [asset.id, req.auth.sub, asset.productId],
  );
  return res.json({ message: "封面图片已更新。" });
});

app.delete("/api/admin/assets/:id", authRequired, adminRequired, async (req, res) => {
  const rows = await query("SELECT id, product_id AS productId FROM material_assets WHERE id = ? LIMIT 1", [req.params.id]);
  if (!rows[0]) {
    return res.status(404).json({ message: "图片不存在。" });
  }
  await query("DELETE FROM material_assets WHERE id = ?", [req.params.id]);
  await syncProductCoverAsset(rows[0].productId);
  return res.json({ message: "图片已删除。" });
});

app.get("/api/admin/orders", authRequired, adminRequired, async (_req, res) => {
  const rows = await listOrders({ role: "admin", userId: null });
  return res.json({ orders: rows });
});

app.get("/api/admin/summary", authRequired, adminRequired, async (_req, res) => {
  const [schoolRow] = await query("SELECT COUNT(*) AS count FROM schools");
  const [majorRow] = await query("SELECT COUNT(*) AS count FROM majors");
  const [studentRow] = await query("SELECT COUNT(*) AS count FROM users WHERE role = 'student'");
  const [agentRow] = await query("SELECT COUNT(*) AS count FROM users WHERE role = 'agent'");
  const [orderRow] = await query("SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS amount FROM orders WHERE status IN ('paid_pending_agent', 'unlocked')");
  return res.json({
    summary: {
      schoolCount: schoolRow?.count || 0,
      majorCount: majorRow?.count || 0,
      studentCount: studentRow?.count || 0,
      agentCount: agentRow?.count || 0,
      paidOrderCount: orderRow?.count || 0,
      paidAmount: Number(orderRow?.amount || 0),
    },
  });
});

app.get("/api/admin/questions", authRequired, adminRequired, async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.schoolId) {
    where.push("q.school_id = ?");
    params.push(req.query.schoolId);
  }
  if (req.query.majorId) {
    where.push("q.major_id = ?");
    params.push(req.query.majorId);
  }
  if (req.query.stageId) {
    where.push("q.stage_id = ?");
    params.push(req.query.stageId);
  }
  if (req.query.keyword) {
    where.push("(q.question LIKE ? OR q.category LIKE ? OR q.subtitle LIKE ?)");
    const keyword = `%${req.query.keyword}%`;
    params.push(keyword, keyword, keyword);
  }
  const rows = await query(
    `
    SELECT
      q.id,
      q.school_id AS schoolId,
      q.major_id AS majorId,
      q.stage_id AS stageId,
      q.category,
      q.question,
      q.subtitle,
      q.answer,
      q.sort_order AS sortOrder,
      s.title AS stageTitle,
      sch.name AS schoolName,
      m.name AS majorName,
      m.code AS majorCode
    FROM questions q
    JOIN stage_configs s ON s.id = q.stage_id
    JOIN schools sch ON sch.id = q.school_id
    JOIN majors m ON m.id = q.major_id
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY sch.sort_order ASC, m.sort_order ASC, s.sort_order ASC, q.sort_order ASC, q.id ASC
    `,
    params,
  );
  return res.json({ questions: rows });
});

app.post("/api/admin/questions", authRequired, adminRequired, async (req, res) => {
  const { schoolId, majorId, stageId, category, question, subtitle, answer } = req.body || {};
  if (!schoolId || !majorId || !stageId || !category || !question || !subtitle || !answer) {
    return res.status(400).json({ message: "学校、专业、阶段、分类、题目、说明和答案都不能为空。" });
  }
  const stageRows = await query("SELECT id FROM stage_configs WHERE id = ? LIMIT 1", [stageId]);
  if (!stageRows[0]) {
    return res.status(400).json({ message: "所选阶段不存在。" });
  }
  const majorRows = await query("SELECT id FROM majors WHERE id = ? AND school_id = ? AND is_enabled = 1 LIMIT 1", [majorId, schoolId]);
  if (!majorRows[0]) {
    return res.status(400).json({ message: "学校和专业不匹配，或当前专业未激活。" });
  }
  const orderRows = await query("SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextOrder FROM questions WHERE stage_id = ? AND major_id = ?", [stageId, majorId]);
  const nextOrder = orderRows[0]?.nextOrder || 1;
  const id = `${schoolId}_${majorId}_${stageId}_${Date.now()}`;
  await query(
    "INSERT INTO questions (id, school_id, major_id, stage_id, category, question, subtitle, answer, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [id, schoolId, majorId, stageId, category.trim(), question.trim(), subtitle.trim(), answer.trim(), nextOrder],
  );
  return res.json({ message: "题目创建成功。" });
});

app.put("/api/admin/questions/:id", authRequired, adminRequired, async (req, res) => {
  const { schoolId, majorId, stageId, category, question, subtitle, answer } = req.body || {};
  if (!schoolId || !majorId || !stageId || !category || !question || !subtitle || !answer) {
    return res.status(400).json({ message: "学校、专业、阶段、分类、题目、说明和答案都不能为空。" });
  }
  const majorRows = await query("SELECT id FROM majors WHERE id = ? AND school_id = ? AND is_enabled = 1 LIMIT 1", [majorId, schoolId]);
  if (!majorRows[0]) {
    return res.status(400).json({ message: "学校和专业不匹配，或当前专业未激活。" });
  }
  await query(
    `
    UPDATE questions
    SET school_id = ?, major_id = ?, stage_id = ?, category = ?, question = ?, subtitle = ?, answer = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [schoolId, majorId, stageId, category.trim(), question.trim(), subtitle.trim(), answer.trim(), req.params.id],
  );
  return res.json({ message: "题目更新成功。" });
});

app.delete("/api/admin/questions/:id", authRequired, adminRequired, async (req, res) => {
  await query("DELETE FROM questions WHERE id = ?", [req.params.id]);
  return res.json({ message: "题目已删除。" });
});

app.get("/api/agent/questions", authRequired, roleRequired("agent"), async (req, res) => {
  const assignment = await getAgentPrimaryAssignment(req.auth.sub);
  if (!assignment?.majorId) {
    return res.json({ questions: [] });
  }
  const where = ["q.major_id = ?"];
  const params = [assignment.majorId];
  if (req.query.stageId) {
    where.push("q.stage_id = ?");
    params.push(req.query.stageId);
  }
  if (req.query.keyword) {
    where.push("(q.question LIKE ? OR q.category LIKE ? OR q.subtitle LIKE ?)");
    const keyword = `%${req.query.keyword}%`;
    params.push(keyword, keyword, keyword);
  }
  const rows = await query(
    `
    SELECT
      q.id,
      q.school_id AS schoolId,
      q.major_id AS majorId,
      q.stage_id AS stageId,
      q.category,
      q.question,
      q.subtitle,
      q.answer,
      q.sort_order AS sortOrder,
      s.title AS stageTitle,
      sch.name AS schoolName,
      m.name AS majorName,
      m.code AS majorCode
    FROM questions q
    JOIN stage_configs s ON s.id = q.stage_id
    JOIN schools sch ON sch.id = q.school_id
    JOIN majors m ON m.id = q.major_id
    WHERE ${where.join(" AND ")}
    ORDER BY s.sort_order ASC, q.sort_order ASC, q.id ASC
    `,
    params,
  );
  return res.json({ questions: rows });
});

app.post("/api/agent/questions", authRequired, roleRequired("agent"), async (req, res) => {
  const assignment = await getAgentPrimaryAssignment(req.auth.sub);
  const { stageId, category, question, subtitle, answer } = req.body || {};
  if (!assignment?.majorId || !stageId || !category || !question || !subtitle || !answer) {
    return res.status(400).json({ message: "题目阶段、分类、题目、说明和答案都不能为空。" });
  }
  const orderRows = await query("SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextOrder FROM questions WHERE stage_id = ? AND major_id = ?", [stageId, assignment.majorId]);
  const nextOrder = orderRows[0]?.nextOrder || 1;
  const id = `${assignment.schoolId}_${assignment.majorId}_${stageId}_${Date.now()}`;
  await query(
    "INSERT INTO questions (id, school_id, major_id, stage_id, category, question, subtitle, answer, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [id, assignment.schoolId, assignment.majorId, stageId, category.trim(), question.trim(), subtitle.trim(), answer.trim(), nextOrder],
  );
  return res.json({ message: "题目创建成功。" });
});

app.post("/api/agent/questions/import", authRequired, roleRequired("agent"), async (req, res) => {
  const assignment = await getAgentPrimaryAssignment(req.auth.sub);
  const { stageId, rawText, uploadedFile, useAiCleaning } = req.body || {};
  const importedText = await extractImportedQuestionText(uploadedFile, rawText);
  const items = cleanImportedQuestionText(importedText, stageId, Boolean(useAiCleaning));
  if (!assignment?.majorId || !items.length) {
    return res.status(400).json({ message: "请上传可识别的题库内容，并选择所属阶段。" });
  }
  const baseRows = await query("SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM questions WHERE major_id = ? AND stage_id = ?", [assignment.majorId, stageId]);
  let nextOrder = Number(baseRows[0]?.maxOrder || 0);
  for (const item of items) {
    nextOrder += 1;
    await query(
      "INSERT INTO questions (id, school_id, major_id, stage_id, category, question, subtitle, answer, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [`${assignment.schoolId}_${assignment.majorId}_${item.stageId}_${Date.now()}_${nextOrder}`, assignment.schoolId, assignment.majorId, item.stageId, item.category, item.question, item.subtitle, item.answer, nextOrder],
    );
  }
  return res.json({
    message: `已导入 ${items.length} 道题目${useAiCleaning ? "，并按 AI 清洗模式做了结构化拆分" : ""}。`,
    importedCount: items.length,
  });
});

app.put("/api/agent/questions/:id", authRequired, roleRequired("agent"), async (req, res) => {
  const assignment = await getAgentPrimaryAssignment(req.auth.sub);
  const { stageId, category, question, subtitle, answer } = req.body || {};
  const rows = await query("SELECT id FROM questions WHERE id = ? AND major_id = ? LIMIT 1", [req.params.id, assignment?.majorId || 0]);
  if (!rows[0]) {
    return res.status(404).json({ message: "题目不存在或无权编辑。" });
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

app.delete("/api/agent/questions/:id", authRequired, roleRequired("agent"), async (req, res) => {
  const assignment = await getAgentPrimaryAssignment(req.auth.sub);
  const rows = await query("SELECT id FROM questions WHERE id = ? AND major_id = ? LIMIT 1", [req.params.id, assignment?.majorId || 0]);
  if (!rows[0]) {
    return res.status(404).json({ message: "题目不存在或无权删除。" });
  }
  await query("DELETE FROM questions WHERE id = ?", [req.params.id]);
  return res.json({ message: "题目已删除。" });
});

app.post("/api/admin/questions/import", authRequired, adminRequired, async (req, res) => {
  const { schoolId, majorId, stageId, rawText, uploadedFile, useAiCleaning } = req.body || {};
  const majorRows = await query("SELECT id FROM majors WHERE id = ? AND school_id = ? AND is_enabled = 1 LIMIT 1", [majorId, schoolId]);
  if (!majorRows[0]) {
    return res.status(400).json({ message: "请选择当前已激活的学校专业。" });
  }
  const importedText = await extractImportedQuestionText(uploadedFile, rawText);
  const items = cleanImportedQuestionText(importedText, stageId, Boolean(useAiCleaning));
  if (!schoolId || !majorId || !stageId || !items.length) {
    return res.status(400).json({ message: "请选择学校、专业、阶段，并提供可识别的题库内容。" });
  }
  const baseRows = await query("SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM questions WHERE major_id = ? AND stage_id = ?", [majorId, stageId]);
  let nextOrder = Number(baseRows[0]?.maxOrder || 0);
  for (const item of items) {
    nextOrder += 1;
    await query(
      "INSERT INTO questions (id, school_id, major_id, stage_id, category, question, subtitle, answer, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [`${schoolId}_${majorId}_${item.stageId}_${Date.now()}_${nextOrder}`, schoolId, majorId, item.stageId, item.category, item.question, item.subtitle, item.answer, nextOrder],
    );
  }
  return res.json({
    message: `已导入 ${items.length} 道题目${useAiCleaning ? "，并按 AI 清洗模式做了结构化拆分" : ""}。`,
    importedCount: items.length,
  });
});

app.post("/api/mock/interviews", authRequired, async (req, res) => {
  if (!(await ensureInterviewAccess(req, res))) {
    return;
  }
  const user = await getUserById(req.auth.sub);
  const body = req.body || {};
  const legacyCandidate = body.candidate || {};
  const normalizedProfile = body.profile || {
    candidateName: legacyCandidate.name || "",
    candidateSchool: legacyCandidate.school || user.school_name || "",
    candidateMajor: legacyCandidate.major || user.major_name || "",
    candidateTarget: legacyCandidate.target || user.major_code || "",
  };
  const normalizedState =
    body.state ||
    {
      stageResults: body.stageResults || [],
      summary: body.summary || {},
      candidate: legacyCandidate,
    };
  const normalizedTimerMs =
    body.timerMs !== undefined
      ? body.timerMs
      : body.summary?.durationMinutes
        ? Number(body.summary.durationMinutes) * 60 * 1000
        : 0;
  const normalizedWeightedScore =
    body.weightedScore !== undefined
      ? body.weightedScore
      : body.summary?.overallScore || 0;
  const normalizedReport = body.report || body.reportMarkdown || "";

  if (!normalizedState) {
    return res.status(400).json({ message: "缺少模拟面试状态数据。" });
  }
  const result = await query(
    `
    INSERT INTO mock_interviews (user_id, school_id, major_id, candidate_name, candidate_school, candidate_major, candidate_target, timer_ms, weighted_score, state_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      req.auth.sub,
      user.school_id || null,
      user.major_id || null,
      String(normalizedProfile?.candidateName || user.full_name || "").trim(),
      String(normalizedProfile?.candidateSchool || user.school_name || "").trim(),
      String(normalizedProfile?.candidateMajor || user.major_name || "").trim(),
      String(normalizedProfile?.candidateTarget || user.major_code || "").trim(),
      Number(normalizedTimerMs || 0),
      Number(normalizedWeightedScore || 0),
      JSON.stringify(normalizedState),
    ],
  );
  if (normalizedReport) {
    await query(
      "INSERT INTO mock_reports (interview_id, user_id, report_markdown) VALUES (?, ?, ?)",
      [result.insertId, req.auth.sub, String(normalizedReport)],
    );
  }
  return res.json({ message: "模拟记录已保存。", interviewId: result.insertId });
});

app.get("/api/mock/interviews", authRequired, async (req, res) => {
  if (!(await ensureInterviewAccess(req, res))) {
    return;
  }
  const rows = await query(
    `
    SELECT
      mi.id,
      mi.candidate_name AS candidateName,
      mi.candidate_target AS candidateTarget,
      mi.timer_ms AS timerMs,
      mi.weighted_score AS weightedScore,
      mi.created_at AS createdAt,
      mr.report_markdown AS report
    FROM mock_interviews mi
    LEFT JOIN mock_reports mr ON mr.interview_id = mi.id
    WHERE mi.user_id = ?
    ORDER BY mi.id DESC
    `,
    [req.auth.sub],
  );
  return res.json({ interviews: rows });
});

app.get("/api/config", authRequired, (_req, res) => {
  return res.json({
    aiConfigEnabled: true,
    wechatEnabled: wechatEnabled(),
    wechatConfigured: Boolean(wechatPaymentEnabled()),
    wechatPaymentMissingFields: buildMissingPaymentFields(wechatConfig),
  });
});

app.get("/healthz", async (_req, res) => {
  try {
    await query("SELECT 1 AS ok");
    return res.json({
      ok: true,
      service: "zjnu-retest-console",
      database: dbConfig.database,
      timestamp: nowIso(),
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

app.get("/register", (_req, res) => {
  res.sendFile(path.join(publicDir, "register.html"));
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
