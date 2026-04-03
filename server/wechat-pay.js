const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const QRCode = require("qrcode");

const WECHAT_API_BASE = "https://api.mch.weixin.qq.com";

function normalizePem(raw = "") {
  return String(raw || "").replace(/\\n/g, "\n").trim();
}

function resolveReadableText(filePath = "") {
  if (!filePath) return "";
  const absolutePath = path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath);
  if (!fs.existsSync(absolutePath)) {
    return "";
  }
  return String(fs.readFileSync(absolutePath, "utf8")).trim();
}

function loadPrivateKeyPem(config) {
  return normalizePem(config.privateKeyPem) || normalizePem(resolveReadableText(config.privateKeyPath));
}

function loadPlatformVerifier(config) {
  const publicKeyPem = normalizePem(config.payPublicKeyPem) || normalizePem(resolveReadableText(config.payPublicKeyPath));
  if (publicKeyPem) {
    return {
      keyObject: crypto.createPublicKey(publicKeyPem),
      mode: "public_key",
      keyId: config.payPublicKeyId || "",
    };
  }

  const certPem = normalizePem(config.platformCertPem) || normalizePem(resolveReadableText(config.platformCertPath));
  if (certPem) {
    return {
      keyObject: crypto.createPublicKey(certPem),
      mode: "certificate",
      keyId: "",
    };
  }

  return null;
}

function buildMissingPaymentFields(config) {
  const missing = [];
  if (!config.appId) missing.push("WECHAT_APP_ID");
  if (!config.mchId) missing.push("WECHAT_MCH_ID");
  if (!config.notifyUrl) missing.push("WECHAT_NOTIFY_URL");
  if (!config.merchantSerialNo) missing.push("WECHAT_MERCHANT_SERIAL_NO");
  if (!config.apiV3Key) missing.push("WECHAT_API_V3_KEY");
  if (!loadPrivateKeyPem(config)) missing.push("WECHAT_PRIVATE_KEY_PATH/WECHAT_PRIVATE_KEY_PEM");
  if (!loadPlatformVerifier(config)) missing.push("WECHAT_PLATFORM_CERT_PATH/WECHAT_PLATFORM_CERT_PEM or WECHAT_PAY_PUBLIC_KEY_PATH/WECHAT_PAY_PUBLIC_KEY_PEM");
  return missing;
}

function isPaymentConfigured(config) {
  return buildMissingPaymentFields(config).length === 0;
}

function buildAuthorization(config, method, pathnameWithQuery, bodyString = "") {
  const privateKeyPem = loadPrivateKeyPem(config);
  const nonce = crypto.randomBytes(16).toString("hex");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const message = `${method}\n${pathnameWithQuery}\n${timestamp}\n${nonce}\n${bodyString}\n`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(message);
  signer.end();
  const signature = signer.sign(privateKeyPem, "base64");
  return `WECHATPAY2-SHA256-RSA2048 mchid="${config.mchId}",nonce_str="${nonce}",signature="${signature}",timestamp="${timestamp}",serial_no="${config.merchantSerialNo}"`;
}

async function requestWechat(config, method, pathnameWithQuery, payload) {
  const bodyString = payload === undefined ? "" : JSON.stringify(payload);
  const response = await fetch(`${WECHAT_API_BASE}${pathnameWithQuery}`, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: buildAuthorization(config, method, pathnameWithQuery, bodyString),
      "User-Agent": "zjnu-retest-console/1.0",
    },
    body: bodyString || undefined,
  });

  const rawText = await response.text();
  let json = null;
  try {
    json = rawText ? JSON.parse(rawText) : null;
  } catch (_error) {
    json = null;
  }

  if (!response.ok) {
    const message = json?.message || json?.detail || rawText || "微信支付请求失败。";
    const error = new Error(message);
    error.status = response.status;
    error.payload = json || rawText;
    throw error;
  }

  return json;
}

function formatExpireTime(date) {
  return new Date(date).toISOString().replace(/\.\d{3}Z$/, "Z");
}

async function generateQrCodeDataUrl(text) {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 300,
  });
}

async function createNativeOrder(config, { description, outTradeNo, totalFen, attach }) {
  const expiresAt = formatExpireTime(Date.now() + 10 * 60 * 1000);
  const payload = {
    appid: config.appId,
    mchid: config.mchId,
    description: String(description || "复试资料支付").slice(0, 120),
    out_trade_no: outTradeNo,
    notify_url: config.notifyUrl,
    time_expire: expiresAt,
    attach: String(attach || ""),
    amount: {
      total: Number(totalFen),
      currency: "CNY",
    },
  };
  const result = await requestWechat(config, "POST", "/v3/pay/transactions/native", payload);
  return {
    codeUrl: result?.code_url || "",
    expiresAt,
  };
}

async function queryOrderByOutTradeNo(config, outTradeNo) {
  const pathname = `/v3/pay/transactions/out-trade-no/${encodeURIComponent(outTradeNo)}?mchid=${encodeURIComponent(config.mchId)}`;
  return requestWechat(config, "GET", pathname);
}

function decryptNotificationResource(apiV3Key, resource) {
  if (!resource?.ciphertext || !resource?.nonce) {
    throw new Error("微信回调缺少加密资源。");
  }
  const encrypted = Buffer.from(resource.ciphertext, "base64");
  const authTag = encrypted.subarray(encrypted.length - 16);
  const ciphertext = encrypted.subarray(0, encrypted.length - 16);
  const decipher = crypto.createDecipheriv("aes-256-gcm", Buffer.from(apiV3Key, "utf8"), Buffer.from(resource.nonce, "utf8"));
  if (resource.associated_data) {
    decipher.setAAD(Buffer.from(resource.associated_data, "utf8"));
  }
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  return JSON.parse(plaintext);
}

function verifyNotificationSignature(config, headers, rawBody) {
  const signature = headers["wechatpay-signature"] || "";
  const timestamp = headers["wechatpay-timestamp"] || "";
  const nonce = headers["wechatpay-nonce"] || "";
  const serial = headers["wechatpay-serial"] || "";
  if (!signature || !timestamp || !nonce) {
    throw new Error("微信回调签名头缺失。");
  }

  const verifier = loadPlatformVerifier(config);
  if (!verifier) {
    throw new Error("未配置微信支付平台验签证书。");
  }
  if (verifier.mode === "public_key" && verifier.keyId && serial && verifier.keyId !== serial) {
    throw new Error("微信支付公钥 ID 与回调序列号不匹配。");
  }

  const message = `${timestamp}\n${nonce}\n${rawBody}\n`;
  const verify = crypto.createVerify("RSA-SHA256");
  verify.update(message);
  verify.end();
  const valid = verify.verify(verifier.keyObject, signature, "base64");
  if (!valid) {
    throw new Error("微信回调验签失败。");
  }
}

function parseWechatNotification(config, headers, rawBody) {
  verifyNotificationSignature(config, headers, rawBody);
  const payload = JSON.parse(rawBody || "{}");
  const resource = decryptNotificationResource(config.apiV3Key, payload.resource || {});
  return {
    raw: payload,
    resource,
  };
}

module.exports = {
  buildMissingPaymentFields,
  isPaymentConfigured,
  createNativeOrder,
  queryOrderByOutTradeNo,
  parseWechatNotification,
  generateQrCodeDataUrl,
};
