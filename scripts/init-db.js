const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");
const { getDbConfig, getAdminSeedConfig } = require("../server/config");

const dbConfig = getDbConfig();
const adminSeedConfig = getAdminSeedConfig();

const seedSchools = [
  {
    name: "浙江师范大学",
    shortName: "浙师大",
    majors: [
      { name: "计算机技术", code: "085404" },
      { name: "计算机科学与技术", code: "081200" },
    ],
  },
  {
    name: "杭州电子科技大学",
    shortName: "杭电",
    majors: [
      { name: "计算机技术", code: "085404" },
      { name: "软件工程", code: "083500" },
    ],
  },
  {
    name: "宁波大学",
    shortName: "宁大",
    majors: [
      { name: "电子信息", code: "085400" },
      { name: "计算机科学与技术", code: "081200" },
    ],
  },
];

function buildAssetSvg(label, bg, accent) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg}" />
          <stop offset="100%" stop-color="${accent}" />
        </linearGradient>
      </defs>
      <rect width="1200" height="900" fill="url(#g)" />
      <rect x="72" y="72" width="1056" height="756" rx="40" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.35)" />
      <text x="96" y="180" fill="#ffffff" font-size="42" font-family="Arial, sans-serif">复试资料预览</text>
      <text x="96" y="260" fill="#ffffff" font-size="78" font-family="Arial, sans-serif" font-weight="700">${label}</text>
      <text x="96" y="348" fill="#fdfdfd" font-size="30" font-family="Arial, sans-serif">多校复试资料平台 · Preview / Paid Asset</text>
      <rect x="96" y="420" width="280" height="110" rx="20" fill="rgba(255,255,255,0.18)" />
      <rect x="404" y="420" width="280" height="110" rx="20" fill="rgba(255,255,255,0.12)" />
      <rect x="712" y="420" width="280" height="110" rx="20" fill="rgba(255,255,255,0.12)" />
      <rect x="96" y="580" width="896" height="24" rx="12" fill="rgba(255,255,255,0.24)" />
      <rect x="96" y="640" width="744" height="24" rx="12" fill="rgba(255,255,255,0.24)" />
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function toJsonText(value) {
  return JSON.stringify(value ?? null);
}

async function ensureColumn(connection, dbName, tableName, columnName, definition) {
  const [rows] = await connection.query(
    `
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = ?
      AND table_name = ?
      AND column_name = ?
    LIMIT 1
    `,
    [dbName, tableName, columnName],
  );
  if (rows.length) {
    return;
  }
  await connection.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${definition}`);
}

async function seedCatalog(connection) {
  const schoolIdMap = new Map();
  const majorIdMap = new Map();

  for (let index = 0; index < seedSchools.length; index += 1) {
    const school = seedSchools[index];
    await connection.query(
      `
      INSERT INTO schools (name, short_name, is_enabled, sort_order)
      VALUES (?, ?, 1, ?)
      ON DUPLICATE KEY UPDATE
        short_name = VALUES(short_name),
        is_enabled = 1,
        sort_order = VALUES(sort_order),
        updated_at = CURRENT_TIMESTAMP
      `,
      [school.name, school.shortName, index + 1],
    );

    const [schoolRows] = await connection.query("SELECT id FROM schools WHERE name = ? LIMIT 1", [school.name]);
    const schoolId = schoolRows[0].id;
    schoolIdMap.set(school.name, schoolId);

    for (let majorIndex = 0; majorIndex < school.majors.length; majorIndex += 1) {
      const major = school.majors[majorIndex];
      await connection.query(
        `
        INSERT INTO majors (school_id, name, code, is_enabled, sort_order)
        VALUES (?, ?, ?, 1, ?)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          is_enabled = 1,
          sort_order = VALUES(sort_order),
          updated_at = CURRENT_TIMESTAMP
        `,
        [schoolId, major.name, major.code, majorIndex + 1],
      );
      const [majorRows] = await connection.query(
        "SELECT id FROM majors WHERE school_id = ? AND code = ? LIMIT 1",
        [schoolId, major.code],
      );
      majorIdMap.set(`${school.name}:${major.code}`, majorRows[0].id);
    }
  }

  return { schoolIdMap, majorIdMap };
}

async function seedUsers(connection, schoolIdMap, majorIdMap) {
  const passwordHash = await bcrypt.hash(adminSeedConfig.password, 10);
  await connection.query(
    `
    INSERT INTO users (username, password_hash, role, can_manage_users, account_status)
    VALUES (?, ?, 'admin', 1, 'active')
    ON DUPLICATE KEY UPDATE
      password_hash = VALUES(password_hash),
      role = 'admin',
      can_manage_users = 1,
      account_status = 'active',
      updated_at = CURRENT_TIMESTAMP
    `,
    [adminSeedConfig.username, passwordHash],
  );

  const [adminRows] = await connection.query("SELECT id FROM users WHERE username = ? LIMIT 1", [adminSeedConfig.username]);
  const adminId = adminRows[0].id;
  await connection.query(
    `
    INSERT INTO user_profiles (user_id, full_name, phone)
    VALUES (?, ?, ?)
    ON DUPLICATE KEY UPDATE
      full_name = VALUES(full_name),
      phone = VALUES(phone),
      updated_at = CURRENT_TIMESTAMP
    `,
    [adminId, "系统管理员", "18800000000"],
  );

  const agentPassword = await bcrypt.hash("agent123456", 10);
  await connection.query(
    `
    INSERT INTO users (username, password_hash, role, can_manage_users, account_status, created_by)
    VALUES ('zjnu_agent', ?, 'agent', 0, 'active', ?)
    ON DUPLICATE KEY UPDATE
      password_hash = VALUES(password_hash),
      role = 'agent',
      can_manage_users = 0,
      account_status = 'active',
      updated_at = CURRENT_TIMESTAMP
    `,
    [agentPassword, adminId],
  );
  const [agentRows] = await connection.query("SELECT id FROM users WHERE username = 'zjnu_agent' LIMIT 1");
  const agentId = agentRows[0].id;
  const zjnuSchoolId = schoolIdMap.get("浙江师范大学");
  const zjnuMajorId = majorIdMap.get("浙江师范大学:085404");

  await connection.query(
    `
    INSERT INTO user_profiles (user_id, full_name, phone, school_id, major_id)
    VALUES (?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      full_name = VALUES(full_name),
      phone = VALUES(phone),
      school_id = VALUES(school_id),
      major_id = VALUES(major_id),
      updated_at = CURRENT_TIMESTAMP
    `,
    [agentId, "浙师大计算机代理", "18800000001", zjnuSchoolId, zjnuMajorId],
  );
  await connection.query(
    `
    INSERT INTO agent_assignments (agent_user_id, school_id, major_id, is_primary)
    VALUES (?, ?, ?, 1)
    ON DUPLICATE KEY UPDATE
      is_primary = 1
    `,
    [agentId, zjnuSchoolId, zjnuMajorId],
  );

  const studentPassword = await bcrypt.hash("student123456", 10);
  await connection.query(
    `
    INSERT INTO users (username, password_hash, role, can_manage_users, account_status, created_by)
    VALUES ('demo_student', ?, 'student', 0, 'active', ?)
    ON DUPLICATE KEY UPDATE
      password_hash = VALUES(password_hash),
      role = 'student',
      can_manage_users = 0,
      account_status = 'active',
      updated_at = CURRENT_TIMESTAMP
    `,
    [studentPassword, adminId],
  );
  const [studentRows] = await connection.query("SELECT id FROM users WHERE username = 'demo_student' LIMIT 1");
  const studentId = studentRows[0].id;
  await connection.query(
    `
    INSERT INTO user_profiles (user_id, full_name, phone, school_id, major_id)
    VALUES (?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      full_name = VALUES(full_name),
      phone = VALUES(phone),
      school_id = VALUES(school_id),
      major_id = VALUES(major_id),
      updated_at = CURRENT_TIMESTAMP
    `,
    [studentId, "示例学生", "18800000002", zjnuSchoolId, zjnuMajorId],
  );

  return { adminId, agentId, studentId };
}

async function seedProducts(connection, adminId, schoolIdMap, majorIdMap) {
  const catalogProducts = [
    {
      schoolName: "浙江师范大学",
      majorCode: "085404",
      title: "浙江师范大学计算机技术复试资料包",
      description: "包含复试流程、英语口语、专业课高频问答、项目追问模板和随机问答题单。",
      subtitle: "适合专硕复试冲刺，覆盖材料预览、模拟问答与老师点评流程。",
      sellingPoints: ["英语口语高频题与参考表达", "专业课定义题、对比题重点整理", "模拟面试记录与自动报告输出"],
      targetStudents: "适合报考浙江师范大学计算机技术专业，考前需要快速梳理复试结构、答题重点和项目表达的学生。",
      materialOutline: ["复试流程与评分维度", "英语口语与自我介绍模板", "专业课高频概念题与对比题", "项目追问与随机问答清单"],
      serviceNotes: ["可先看预览图，购买后查看完整资料", "支持模拟面试记录与报告生成", "支付成功后需等待代理确认解锁"],
      faqItems: [
        { question: "资料适合哪类考生？", answer: "适合考前冲刺阶段，希望快速建立完整复试答题框架的学生。" },
        { question: "购买后能看到什么？", answer: "可查看完整资料图片，并结合系统完成模拟面试与报告复盘。" },
      ],
      price: 199,
      theme: ["#173b7a", "#4ea8de"],
    },
    {
      schoolName: "浙江师范大学",
      majorCode: "081200",
      title: "浙江师范大学计算机学硕复试资料包",
      description: "面向计算机科学与技术学硕，突出专业基础与项目表达训练。",
      subtitle: "学硕方向更强调基础扎实与逻辑表达，适合系统性复习。",
      sellingPoints: ["突出计算机基础知识体系", "适合定义题、原理题、项目追问训练", "支持按阶段进行模拟复试"],
      targetStudents: "适合报考浙江师范大学计算机科学与技术学硕，需要加强基础理论和项目表达的学生。",
      materialOutline: ["学硕复试重点概览", "操作系统、网络、组成原理核心概念", "项目介绍模板与科研兴趣表达", "随机问答与应变训练"],
      serviceNotes: ["资料结构适合 15 到 20 分钟模拟复试", "支持老师现场点评后自动生成复盘报告"],
      faqItems: [
        { question: "和专硕资料有什么区别？", answer: "这套更强调基础理论和学术表达，题目结构更贴近学硕复试。" },
      ],
      price: 219,
      theme: ["#185a9d", "#43cea2"],
    },
    {
      schoolName: "杭州电子科技大学",
      majorCode: "085404",
      title: "杭电计算机技术复试资料包",
      description: "突出复试真题风格、专业课高频概念题、项目追问和前沿热点。",
      subtitle: "偏工程化表达与高频概念问答，适合复试前集中训练。",
      sellingPoints: ["专业课高频扩展题较多", "支持项目追问和热点问答训练", "商品详情按模块展示，便于快速查阅"],
      targetStudents: "适合报考杭电计算机技术专业，想在复试前集中梳理重点并提升临场表达的学生。",
      materialOutline: ["高频概念题与概念对比题", "英语口语与随机问答", "项目介绍与个人贡献表达", "考前 48 小时冲刺建议"],
      serviceNotes: ["预览图用于确认资料风格与结构", "购买后可配合平台模拟面试使用"],
      faqItems: [
        { question: "可以只看预览吗？", answer: "可以，未购买时只能查看预览图和商品详情模块。" },
      ],
      price: 239,
      theme: ["#4b1248", "#f0c27b"],
    },
  ];

  for (let index = 0; index < catalogProducts.length; index += 1) {
    const item = catalogProducts[index];
    const schoolId = schoolIdMap.get(item.schoolName);
    const majorId = majorIdMap.get(`${item.schoolName}:${item.majorCode}`);
    if (!schoolId || !majorId) continue;
    const [agentRows] = await connection.query(
      `
      SELECT aa.agent_user_id AS agentUserId
      FROM agent_assignments aa
      JOIN users u ON u.id = aa.agent_user_id AND u.role = 'agent'
      WHERE aa.major_id = ?
      ORDER BY aa.is_primary DESC, aa.id ASC
      LIMIT 1
      `,
      [majorId],
    );
    const uploaderId = agentRows[0]?.agentUserId || adminId;

    await connection.query(
      `
      INSERT INTO material_products (
        school_id, major_id, title, subtitle, description, selling_points, target_students,
        material_outline, service_notes, faq_items, detail_sort_config,
        price, status, wechat_enabled, created_by, updated_by,
        submitted_by, submitted_at, approved_by, approved_at, review_comment
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 1, ?, ?, ?, CURRENT_TIMESTAMP, ?, CURRENT_TIMESTAMP, '')
      ON DUPLICATE KEY UPDATE
        title = VALUES(title),
        subtitle = VALUES(subtitle),
        description = VALUES(description),
        selling_points = VALUES(selling_points),
        target_students = VALUES(target_students),
        material_outline = VALUES(material_outline),
        service_notes = VALUES(service_notes),
        faq_items = VALUES(faq_items),
        detail_sort_config = VALUES(detail_sort_config),
        price = VALUES(price),
        status = 'approved',
        wechat_enabled = 1,
        submitted_by = VALUES(submitted_by),
        submitted_at = CURRENT_TIMESTAMP,
        approved_by = VALUES(approved_by),
        approved_at = CURRENT_TIMESTAMP,
        review_comment = '',
        updated_by = VALUES(updated_by),
        updated_at = CURRENT_TIMESTAMP
      `,
      [
        schoolId,
        majorId,
        item.title,
        item.subtitle || "",
        item.description,
        toJsonText(item.sellingPoints || []),
        item.targetStudents || "",
        toJsonText(item.materialOutline || []),
        toJsonText(item.serviceNotes || []),
        toJsonText(item.faqItems || []),
        toJsonText(["description", "sellingPoints", "targetStudents", "materialOutline", "serviceNotes", "faqItems", "assets"]),
        item.price,
        uploaderId,
        adminId,
        uploaderId,
        adminId,
      ],
    );

    const [productRows] = await connection.query(
      "SELECT id FROM material_products WHERE school_id = ? AND major_id = ? LIMIT 1",
      [schoolId, majorId],
    );
    const productId = productRows[0].id;
    const previewUrl = buildAssetSvg(`${item.title} · 预览`, item.theme[0], item.theme[1]);
    const paidUrl = buildAssetSvg(`${item.title} · 全量`, item.theme[1], item.theme[0]);

    await connection.query(
      `
      INSERT INTO material_assets (product_id, title, asset_url, asset_type, sort_order)
      VALUES (?, ?, ?, 'preview', 1)
      ON DUPLICATE KEY UPDATE
        asset_url = VALUES(asset_url),
        updated_at = CURRENT_TIMESTAMP
      `,
      [productId, "资料预览图 01", previewUrl],
    );
    await connection.query(
      `
      INSERT INTO material_assets (product_id, title, asset_url, asset_type, sort_order)
      VALUES (?, ?, ?, 'paid', 2)
      ON DUPLICATE KEY UPDATE
        asset_url = VALUES(asset_url),
        updated_at = CURRENT_TIMESTAMP
      `,
      [productId, "资料全量图 01", paidUrl],
    );

    const [coverRows] = await connection.query(
      "SELECT id FROM material_assets WHERE product_id = ? AND asset_type = 'preview' ORDER BY id ASC LIMIT 1",
      [productId],
    );
    if (coverRows[0]) {
      await connection.query(
        "UPDATE material_products SET cover_asset_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [coverRows[0].id, productId],
      );
    }
  }
}

async function seedQuestionData(connection) {
  const questionBank = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "question-bank.json"), "utf8"));
  const stageConfigs = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "stage-configs.json"), "utf8"));
  const [majorRows] = await connection.query(
    `
    SELECT m.id, m.school_id AS schoolId
    FROM majors m
    JOIN schools s ON s.id = m.school_id
    WHERE s.is_enabled = 1 AND m.is_enabled = 1
    ORDER BY s.sort_order ASC, m.sort_order ASC, m.id ASC
    `,
  );

  for (let i = 0; i < stageConfigs.length; i += 1) {
    const stage = stageConfigs[i];
    await connection.query(
      `
      INSERT INTO stage_configs (id, stage_index, title, description, question_count, issue_tags, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        stage_index = VALUES(stage_index),
        title = VALUES(title),
        description = VALUES(description),
        question_count = VALUES(question_count),
        issue_tags = VALUES(issue_tags),
        sort_order = VALUES(sort_order)
      `,
      [stage.id, stage.index, stage.title, stage.description, stage.count, JSON.stringify(stage.issueTags || []), i + 1],
    );
  }

  await connection.query("DELETE FROM questions");
  for (const major of majorRows) {
    for (const stageId of Object.keys(questionBank)) {
      const items = questionBank[stageId];
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        await connection.query(
          `
          INSERT INTO questions (id, school_id, major_id, stage_id, category, question, subtitle, answer, sort_order)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [`${major.schoolId}_${major.id}_${item.id}`, major.schoolId, major.id, stageId, item.category, item.question, item.subtitle, item.answer, i + 1],
        );
      }
    }
  }
}

async function main() {
  const connection = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    charset: "utf8mb4",
    multipleStatements: true,
  });

  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await connection.query(`USE \`${dbConfig.database}\``);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT PRIMARY KEY AUTO_INCREMENT,
      username VARCHAR(64) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('admin', 'agent', 'student') NOT NULL DEFAULT 'student',
      can_manage_users TINYINT(1) NOT NULL DEFAULT 0,
      account_status ENUM('active', 'pending_review', 'disabled') NOT NULL DEFAULT 'active',
      review_note TEXT NULL,
      created_by INT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  await connection.query(`
    ALTER TABLE users
    MODIFY COLUMN role ENUM('admin', 'user', 'agent', 'student') NOT NULL DEFAULT 'student'
  `);
  await connection.query(`
    UPDATE users
    SET role = CASE
      WHEN role = 'user' THEN 'student'
      ELSE role
    END
  `);
  await connection.query(`
    ALTER TABLE users
    MODIFY COLUMN role ENUM('admin', 'agent', 'student') NOT NULL DEFAULT 'student'
  `);
  await ensureColumn(connection, dbConfig.database, "users", "account_status", "ENUM('active', 'pending_review', 'disabled') NOT NULL DEFAULT 'active' AFTER `can_manage_users`");
  await ensureColumn(connection, dbConfig.database, "users", "review_note", "TEXT NULL AFTER `account_status`");
  await connection.query(`
    UPDATE users
    SET account_status = 'active'
    WHERE account_status IS NULL OR account_status = ''
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS schools (
      id INT PRIMARY KEY AUTO_INCREMENT,
      name VARCHAR(128) NOT NULL UNIQUE,
      short_name VARCHAR(64) NOT NULL DEFAULT '',
      is_enabled TINYINT(1) NOT NULL DEFAULT 1,
      sort_order INT NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS majors (
      id INT PRIMARY KEY AUTO_INCREMENT,
      school_id INT NOT NULL,
      name VARCHAR(128) NOT NULL,
      code VARCHAR(32) NOT NULL,
      is_enabled TINYINT(1) NOT NULL DEFAULT 1,
      sort_order INT NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uk_school_major_code (school_id, code),
      CONSTRAINT fk_majors_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id INT PRIMARY KEY,
      full_name VARCHAR(128) NOT NULL DEFAULT '',
      phone VARCHAR(32) NOT NULL UNIQUE,
      school_id INT NULL,
      major_id INT NULL,
      wx_openid VARCHAR(128) NOT NULL DEFAULT '',
      wx_unionid VARCHAR(128) NOT NULL DEFAULT '',
      wechat_bound TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_profiles_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL,
      CONSTRAINT fk_profiles_major FOREIGN KEY (major_id) REFERENCES majors(id) ON DELETE SET NULL
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS agent_assignments (
      id INT PRIMARY KEY AUTO_INCREMENT,
      agent_user_id INT NOT NULL,
      school_id INT NOT NULL,
      major_id INT NOT NULL,
      is_primary TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uk_agent_major (agent_user_id, major_id),
      CONSTRAINT fk_agent_user FOREIGN KEY (agent_user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_agent_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
      CONSTRAINT fk_agent_major FOREIGN KEY (major_id) REFERENCES majors(id) ON DELETE CASCADE
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS material_products (
      id INT PRIMARY KEY AUTO_INCREMENT,
      school_id INT NOT NULL,
      major_id INT NOT NULL,
      title VARCHAR(255) NOT NULL,
      subtitle VARCHAR(255) NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      selling_points LONGTEXT NULL,
      target_students TEXT NULL,
      material_outline LONGTEXT NULL,
      service_notes LONGTEXT NULL,
      faq_items LONGTEXT NULL,
      detail_sort_config LONGTEXT NULL,
      price DECIMAL(10,2) NOT NULL DEFAULT 0,
      status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
      wechat_enabled TINYINT(1) NOT NULL DEFAULT 1,
      cover_asset_id INT NULL,
      created_by INT NULL,
      updated_by INT NULL,
      submitted_by INT NULL,
      submitted_at DATETIME NULL,
      approved_by INT NULL,
      approved_at DATETIME NULL,
      rejected_by INT NULL,
      rejected_at DATETIME NULL,
      review_comment TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uk_product_major (major_id),
      CONSTRAINT fk_product_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
      CONSTRAINT fk_product_major FOREIGN KEY (major_id) REFERENCES majors(id) ON DELETE CASCADE
    )
  `);

  await ensureColumn(connection, dbConfig.database, "material_products", "subtitle", "VARCHAR(255) NOT NULL DEFAULT '' AFTER `title`");
  await ensureColumn(connection, dbConfig.database, "material_products", "selling_points", "LONGTEXT NULL AFTER `description`");
  await ensureColumn(connection, dbConfig.database, "material_products", "target_students", "TEXT NULL AFTER `selling_points`");
  await ensureColumn(connection, dbConfig.database, "material_products", "material_outline", "LONGTEXT NULL AFTER `target_students`");
  await ensureColumn(connection, dbConfig.database, "material_products", "service_notes", "LONGTEXT NULL AFTER `material_outline`");
  await ensureColumn(connection, dbConfig.database, "material_products", "faq_items", "LONGTEXT NULL AFTER `service_notes`");
  await ensureColumn(connection, dbConfig.database, "material_products", "detail_sort_config", "LONGTEXT NULL AFTER `faq_items`");
  await ensureColumn(connection, dbConfig.database, "material_products", "submitted_by", "INT NULL AFTER `updated_by`");
  await ensureColumn(connection, dbConfig.database, "material_products", "submitted_at", "DATETIME NULL AFTER `submitted_by`");
  await ensureColumn(connection, dbConfig.database, "material_products", "approved_by", "INT NULL AFTER `submitted_at`");
  await ensureColumn(connection, dbConfig.database, "material_products", "approved_at", "DATETIME NULL AFTER `approved_by`");
  await ensureColumn(connection, dbConfig.database, "material_products", "rejected_by", "INT NULL AFTER `approved_at`");
  await ensureColumn(connection, dbConfig.database, "material_products", "rejected_at", "DATETIME NULL AFTER `rejected_by`");
  await ensureColumn(connection, dbConfig.database, "material_products", "review_comment", "TEXT NULL AFTER `rejected_at`");
  await connection.query(`
    ALTER TABLE material_products
    MODIFY COLUMN status ENUM('draft', 'published', 'pending_review', 'approved', 'rejected', 'archived') NOT NULL DEFAULT 'draft'
  `);
  await connection.query(`
    UPDATE material_products
    SET status = 'approved'
    WHERE status = 'published'
  `);
  await connection.query(`
    ALTER TABLE material_products
    MODIFY COLUMN status ENUM('draft', 'pending_review', 'approved', 'rejected', 'archived') NOT NULL DEFAULT 'draft'
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS material_assets (
      id INT PRIMARY KEY AUTO_INCREMENT,
      product_id INT NOT NULL,
      title VARCHAR(255) NOT NULL DEFAULT '',
      asset_url LONGTEXT NOT NULL,
      asset_type ENUM('preview', 'paid') NOT NULL DEFAULT 'preview',
      sort_order INT NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_asset_product FOREIGN KEY (product_id) REFERENCES material_products(id) ON DELETE CASCADE
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id INT PRIMARY KEY AUTO_INCREMENT,
      order_no VARCHAR(64) NOT NULL UNIQUE,
      user_id INT NOT NULL,
      product_id INT NOT NULL,
      school_id INT NOT NULL,
      major_id INT NOT NULL,
      agent_user_id INT NULL,
      amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      status ENUM('pending_payment', 'paid_pending_agent', 'unlocked', 'closed', 'refunded') NOT NULL DEFAULT 'pending_payment',
      paid_at DATETIME NULL,
      confirmed_at DATETIME NULL,
      unlocked_at DATETIME NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_order_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_order_product FOREIGN KEY (product_id) REFERENCES material_products(id) ON DELETE CASCADE,
      CONSTRAINT fk_order_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
      CONSTRAINT fk_order_major FOREIGN KEY (major_id) REFERENCES majors(id) ON DELETE CASCADE
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS payment_transactions (
      id INT PRIMARY KEY AUTO_INCREMENT,
      order_id INT NOT NULL,
      channel VARCHAR(32) NOT NULL DEFAULT 'wechat',
      transaction_no VARCHAR(128) NOT NULL UNIQUE,
      amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      status ENUM('initiated', 'success', 'failed', 'closed') NOT NULL DEFAULT 'initiated',
      payload_json JSON NULL,
      paid_at DATETIME NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_payment_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS mock_interviews (
      id INT PRIMARY KEY AUTO_INCREMENT,
      user_id INT NOT NULL,
      school_id INT NULL,
      major_id INT NULL,
      candidate_name VARCHAR(128) NOT NULL DEFAULT '',
      candidate_school VARCHAR(128) NOT NULL DEFAULT '',
      candidate_major VARCHAR(128) NOT NULL DEFAULT '',
      candidate_target VARCHAR(128) NOT NULL DEFAULT '',
      timer_ms INT NOT NULL DEFAULT 0,
      weighted_score DECIMAL(10,2) NOT NULL DEFAULT 0,
      state_json LONGTEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_mock_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_mock_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL,
      CONSTRAINT fk_mock_major FOREIGN KEY (major_id) REFERENCES majors(id) ON DELETE SET NULL
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS mock_reports (
      id INT PRIMARY KEY AUTO_INCREMENT,
      interview_id INT NOT NULL,
      user_id INT NOT NULL,
      report_markdown LONGTEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_report_interview FOREIGN KEY (interview_id) REFERENCES mock_interviews(id) ON DELETE CASCADE,
      CONSTRAINT fk_report_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS stage_configs (
      id VARCHAR(32) PRIMARY KEY,
      stage_index VARCHAR(32) NOT NULL,
      title VARCHAR(128) NOT NULL,
      description TEXT NOT NULL,
      question_count INT NOT NULL,
      issue_tags JSON NOT NULL,
      sort_order INT NOT NULL
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS questions (
      id VARCHAR(64) PRIMARY KEY,
      school_id INT NULL,
      major_id INT NULL,
      stage_id VARCHAR(32) NOT NULL,
      category VARCHAR(128) NOT NULL,
      question TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      answer LONGTEXT NOT NULL,
      sort_order INT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_questions_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
      CONSTRAINT fk_questions_major FOREIGN KEY (major_id) REFERENCES majors(id) ON DELETE CASCADE,
      CONSTRAINT fk_questions_stage FOREIGN KEY (stage_id) REFERENCES stage_configs(id) ON DELETE CASCADE
    )
  `);
  await ensureColumn(connection, dbConfig.database, "questions", "school_id", "INT NULL AFTER `id`");
  await ensureColumn(connection, dbConfig.database, "questions", "major_id", "INT NULL AFTER `school_id`");
  await ensureColumn(connection, dbConfig.database, "questions", "created_at", "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP");
  await ensureColumn(
    connection,
    dbConfig.database,
    "questions",
    "updated_at",
    "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP",
  );

  const { schoolIdMap, majorIdMap } = await seedCatalog(connection);
  const { adminId } = await seedUsers(connection, schoolIdMap, majorIdMap);
  await seedProducts(connection, adminId, schoolIdMap, majorIdMap);
  await seedQuestionData(connection);

  await connection.end();
  console.log("Database initialized successfully.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
