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

function getWechatConfig() {
  return {
    appId: firstNonEmpty(process.env.WECHAT_APP_ID),
    appSecret: firstNonEmpty(process.env.WECHAT_APP_SECRET),
    mchId: firstNonEmpty(process.env.WECHAT_MCH_ID),
    mchKey: firstNonEmpty(process.env.WECHAT_MCH_KEY),
    apiV3Key: firstNonEmpty(process.env.WECHAT_API_V3_KEY, process.env.WECHAT_MCH_KEY),
    notifyUrl: firstNonEmpty(process.env.WECHAT_NOTIFY_URL),
    merchantSerialNo: firstNonEmpty(process.env.WECHAT_MERCHANT_SERIAL_NO),
    privateKeyPath: firstNonEmpty(process.env.WECHAT_PRIVATE_KEY_PATH),
    privateKeyPem: firstNonEmpty(process.env.WECHAT_PRIVATE_KEY_PEM),
    platformCertPath: firstNonEmpty(process.env.WECHAT_PLATFORM_CERT_PATH),
    platformCertPem: firstNonEmpty(process.env.WECHAT_PLATFORM_CERT_PEM),
    payPublicKeyPath: firstNonEmpty(process.env.WECHAT_PAY_PUBLIC_KEY_PATH),
    payPublicKeyPem: firstNonEmpty(process.env.WECHAT_PAY_PUBLIC_KEY_PEM),
    payPublicKeyId: firstNonEmpty(process.env.WECHAT_PAY_PUBLIC_KEY_ID),
  };
}

module.exports = {
  getAppConfig,
  getDbConfig,
  getAdminSeedConfig,
  getWechatConfig,
};
