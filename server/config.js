const dotenv = require("dotenv");

dotenv.config();

function firstNonEmpty(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return String(value).trim();
    }
  }
  return "";
}

function firstNumber(fallback, ...values) {
  const selected = firstNonEmpty(...values);
  if (!selected) {
    return fallback;
  }
  const parsed = Number(selected);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getAppConfig() {
  return {
    nodeEnv: firstNonEmpty(process.env.NODE_ENV, "development"),
    port: firstNumber(3000, process.env.PORT),
    jwtSecret: firstNonEmpty(process.env.JWT_SECRET, "replace-me"),
  };
}

function getDbConfig() {
  return {
    host: firstNonEmpty(process.env.DB_HOST, process.env.MYSQLHOST, "127.0.0.1"),
    port: firstNumber(3306, process.env.DB_PORT, process.env.MYSQLPORT),
    user: firstNonEmpty(process.env.DB_USER, process.env.MYSQLUSER, "root"),
    password: firstNonEmpty(process.env.DB_PASSWORD, process.env.MYSQLPASSWORD, ""),
    database: firstNonEmpty(process.env.DB_NAME, process.env.MYSQLDATABASE, "zjnu_retest"),
    charset: "utf8mb4",
  };
}

function getAdminSeedConfig() {
  return {
    username: firstNonEmpty(process.env.ADMIN_USERNAME, "liuyiqing"),
    password: firstNonEmpty(process.env.ADMIN_PASSWORD, "Lyq19560651306"),
  };
}

module.exports = {
  getAppConfig,
  getDbConfig,
  getAdminSeedConfig,
};
