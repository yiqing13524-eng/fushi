const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");
const { getDbConfig, getAdminSeedConfig } = require("../server/config");

const dbConfig = getDbConfig();
const adminSeedConfig = getAdminSeedConfig();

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
      role ENUM('admin', 'user') NOT NULL DEFAULT 'user',
      can_manage_users TINYINT(1) NOT NULL DEFAULT 0,
      created_by INT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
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
      stage_id VARCHAR(32) NOT NULL,
      category VARCHAR(128) NOT NULL,
      question TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      answer LONGTEXT NOT NULL,
      sort_order INT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_questions_stage FOREIGN KEY (stage_id) REFERENCES stage_configs(id) ON DELETE CASCADE
    )
  `);
  await ensureColumn(connection, dbConfig.database, "questions", "created_at", "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP");
  await ensureColumn(
    connection,
    dbConfig.database,
    "questions",
    "updated_at",
    "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP",
  );

  const questionBank = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "question-bank.json"), "utf8"));
  const stageConfigs = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "stage-configs.json"), "utf8"));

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
  for (const stageId of Object.keys(questionBank)) {
    const items = questionBank[stageId];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      await connection.query(
        `
        INSERT INTO questions (id, stage_id, category, question, subtitle, answer, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [item.id, stageId, item.category, item.question, item.subtitle, item.answer, i + 1],
      );
    }
  }

  const passwordHash = await bcrypt.hash(adminSeedConfig.password, 10);
  await connection.query(
    `
    INSERT INTO users (username, password_hash, role, can_manage_users)
    VALUES (?, ?, 'admin', 1)
    ON DUPLICATE KEY UPDATE
      password_hash = VALUES(password_hash),
      role = 'admin',
      can_manage_users = 1
    `,
    [adminSeedConfig.username, passwordHash],
  );

  await connection.end();
  console.log("Database initialized successfully.");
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

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
