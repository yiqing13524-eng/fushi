const STORAGE_KEY = "zjnu-retest-simulator";
const TOKEN_KEY = "zjnu-retest-token";
const USER_KEY = "zjnu-retest-user";
const VIEW_KEY = "zjnu-retest-view";
const TIMER_INTERVAL_MS = 1000;
const LIVE_REFRESH_INTERVAL_MS = 15000;
const TARGET_DURATION_MIN_MS = 15 * 60 * 1000;
const TARGET_DURATION_MAX_MS = 20 * 60 * 1000;
const DEFAULT_WEIGHTS = {
  english: 20,
  professional: 30,
  project: 25,
  random: 25,
};
const DEFAULT_AI_CONFIG = {
  baseUrl: "",
  apiKey: "",
  model: "",
};

const stageConfigs = [
  {
    id: "english",
    index: "Stage 01",
    title: "英语口语两道问题",
    description: "英语口语题，重点看表达完整度、语法和临场状态。",
    count: 2,
    issueTags: ["发音不稳", "语法错误", "词汇单一", "逻辑跳跃", "回答太短", "模板感强"],
  },
  {
    id: "professional",
    index: "Stage 02",
    title: "专业课问答两道问题",
    description: "专业课定义、原理和对比题，重点看理解深度与追问承接。",
    count: 2,
    issueTags: ["定义模糊", "原理不清", "对比不准", "举例不足", "术语错误", "追问失守"],
  },
  {
    id: "project",
    index: "Stage 03",
    title: "毕设项目提问",
    description: "围绕项目目标、技术选型、个人贡献和结果复盘展开。",
    count: 2,
    issueTags: ["项目目标不清", "技术选型弱", "个人贡献模糊", "细节说不深", "性能指标缺失", "复盘不足"],
  },
  {
    id: "random",
    index: "Stage 04",
    title: "随机问答",
    description: "覆盖 AI 热点、本科经历、科研兴趣和综合素质。",
    count: 2,
    issueTags: ["热点储备浅", "观点空泛", "经历叙述散", "缺少反思", "延展不足", "应变较弱"],
  },
];

const questionBanks = {
  english: [],
  professional: [],
  project: [],
  random: [],
};

const issueSolutions = {
  发音不稳: "每天 15 分钟跟读英文自我介绍和常见题，重点纠正重音、连读和停顿。",
  语法错误: "把高频回答固定成 8 到 10 个安全句型，先求稳定再扩展表达。",
  词汇单一: "围绕自我介绍、项目、规划三类主题各准备一套替换表达，避免反复使用简单词。",
  逻辑跳跃: "训练“结论先行 + 两点展开 + 简短收束”的口头结构，每题强制分 3 段回答。",
  回答太短: "每道题至少准备“观点 + 例子 + 结果/感受”三个层次，避免一句话结束。",
  模板感强: "在模板基础上补个人项目、课程、比赛细节，让回答更像自己的经历。",
  定义模糊: "高频专业题按“定义、特点、区别、例子”整理成口述卡片，每天滚动复述。",
  原理不清: "把原理类题拆成流程图或时序过程，先讲为什么，再讲怎么做。",
  对比不准: "对成对概念建立表格，例如进程/线程、TCP/UDP、黑盒/白盒，练习对照回答。",
  举例不足: "每个核心知识点至少绑定一个生活或工程场景，回答时主动加例子。",
  术语错误: "复试前集中纠正常见术语，如调度单位、资源分配单位、共享锁/排他锁等。",
  追问失守: "模拟追问时强制练“先承认边界，再说已知，再尝试推理”，避免完全沉默。",
  项目目标不清: "项目介绍固定成“背景-目标-方案-结果”四句框架，第一句必须先说问题。",
  技术选型弱: "准备 2 到 3 组替代方案对比，说明为何选它而不是别的方案。",
  个人贡献模糊: "把“我负责了什么、做到什么程度、结果如何”写成项目陈述主轴。",
  细节说不深: "围绕数据库设计、接口流程、模型训练、性能优化各准备一个可深入细节。",
  性能指标缺失: "补做结果量化，至少准备响应时间、准确率、吞吐量、资源占用中的 1 到 2 项。",
  复盘不足: "每个项目都要准备“如果重做一次我会怎么优化”的复盘句。",
  热点储备浅: "按大模型、RAG、Agent、数据安全四个主题各准备 3 个核心观点。",
  观点空泛: "热点题按“现象-影响-问题-我的看法”结构回答，避免只说趋势。",
  经历叙述散: "比赛和项目经历统一改成 STAR 结构，先结果后过程。",
  缺少反思: "每段经历结尾补一句“这件事让我认识到……”，把经历转成成长证据。",
  延展不足: "面对随机题练习主动延伸到专业兴趣、读研目标和项目能力。",
  应变较弱: "进行限时口述训练，刻意制造打断和追问，训练重组表达能力。",
};

const noteKeywordRules = [
  { keywords: ["卡壳", "停顿", "磕巴", "不流畅"], issue: "应变较弱" },
  { keywords: ["发音", "口音"], issue: "发音不稳" },
  { keywords: ["语法"], issue: "语法错误" },
  { keywords: ["模板", "背诵"], issue: "模板感强" },
  { keywords: ["定义不清", "概念不清"], issue: "定义模糊" },
  { keywords: ["原理", "流程没说清"], issue: "原理不清" },
  { keywords: ["对比不清", "区别不清"], issue: "对比不准" },
  { keywords: ["没有例子", "例子不足"], issue: "举例不足" },
  { keywords: ["项目贡献不清", "不像自己做的"], issue: "个人贡献模糊" },
  { keywords: ["技术选型", "不会解释为什么"], issue: "技术选型弱" },
  { keywords: ["指标", "量化"], issue: "性能指标缺失" },
  { keywords: ["热点不了解", "ai 不熟"], issue: "热点储备浅" },
  { keywords: ["空泛", "泛泛而谈"], issue: "观点空泛" },
  { keywords: ["没反思"], issue: "缺少反思" },
];

const viewMeta = {
  overviewView: { title: "系统总览", subtitle: "查看角色归属、目录规模、订单状态和快捷入口。", badge: "总览模式" },
  materialsView: { title: "资料中心", subtitle: "学生查看资料预览和购买状态，代理维护本专业资料。", badge: "资料模式" },
  ordersView: { title: "订单中心", subtitle: "按角色查看订单状态、付款进度和代理确认流程。", badge: "订单模式" },
  interviewView: { title: "模拟面试", subtitle: "现场抽题、评分、记录老师点评并生成报告。", badge: "面试模式" },
  reportView: { title: "报告记录", subtitle: "整理当前报告并保存、回看历史模拟记录。", badge: "报告模式" },
  catalogView: { title: "学校专业与商品", subtitle: "管理员统一维护学校、专业代码和资料商品。", badge: "目录模式" },
  questionBankView: { title: "题库管理", subtitle: "按学校专业维护独立题库，支持卡片化编辑和文档导入。", badge: "题库模式" },
  usersView: { title: "用户管理", subtitle: "管理员分层管理代理与学生，代理只查看本专业学生。", badge: "用户模式" },
};

const roleViews = {
  admin: ["overviewView", "materialsView", "ordersView", "interviewView", "reportView", "catalogView", "questionBankView", "usersView"],
  agent: ["overviewView", "materialsView", "ordersView", "questionBankView", "usersView"],
  student: ["overviewView", "materialsView", "ordersView", "interviewView", "reportView"],
};

const viewRouteMap = {
  overviewView: "overview",
  materialsView: "materials",
  ordersView: "orders",
  interviewView: "interview",
  reportView: "report",
  catalogView: "catalog",
  questionBankView: "questions",
  usersView: "users",
};

let currentUser = readStoredUser();
let currentView = window.localStorage.getItem(VIEW_KEY) || "overviewView";
let timerInterval = null;
let activeSpeechKey = null;
let activeAiRequestKey = null;
let activeDictationKey = null;
let activeRecognition = null;
let editingQuestionId = null;
let paymentPollTimer = null;
let liveRefreshTimer = null;
let editingCatalogProductId = null;
let selectedProductId = null;
let selectedOrderId = null;

const catalogState = {
  schools: [],
  majorsBySchool: new Map(),
};

const appData = {
  products: [],
  orders: [],
  interviews: [],
  users: [],
  schools: [],
  majors: [],
  adminProducts: [],
  adminSummary: null,
  agentSummary: null,
  agentStudents: [],
  runtimeConfig: null,
};

const paymentState = {
  orderId: null,
  orderNo: "",
  amount: "",
  codeUrl: "",
  qrCodeDataUrl: "",
  expiresAt: "",
  tradeState: "",
};

const productAssetsCache = new Map();
const appState = loadState();

const appNav = document.querySelector("#appNav");
const currentUserLabel = document.querySelector("#currentUserLabel");
const logoutBtn = document.querySelector("#logoutBtn");
const workspaceTitle = document.querySelector("#workspaceTitle");
const workspaceSubtitle = document.querySelector("#workspaceSubtitle");
const workspaceModeBadge = document.querySelector("#workspaceModeBadge");
const viewSections = [...document.querySelectorAll(".workspace-view")];
const actionGroups = [...document.querySelectorAll(".action-group")];
const statsRow = document.querySelector("#statsRow");
const overviewQuickLinks = document.querySelector("#overviewQuickLinks");
const overviewTips = document.querySelector("#overviewTips");
const studentMaterialPanel = document.querySelector("#studentMaterialPanel");
const managementMaterialPanel = document.querySelector("#managementMaterialPanel");
const ordersSummary = document.querySelector("#ordersSummary");
const orderList = document.querySelector("#orderList");
const savedInterviewList = document.querySelector("#savedInterviewList");
const catalogSummaryList = document.querySelector("#catalogSummaryList");
const userList = document.querySelector("#userList");
const questionList = document.querySelector("#questionList");
const stagesRoot = document.querySelector("#stagesRoot");
const reportOutput = document.querySelector("#reportOutput");
const printReportPreview = document.querySelector("#printReportPreview");
const timerDisplay = document.querySelector("#timerDisplay");
const timerStatus = document.querySelector("#timerStatus");
const timerGuide = document.querySelector("#timerGuide");
const weightTotal = document.querySelector("#weightTotal");
const weightedScore = document.querySelector("#weightedScore");
const weightHint = document.querySelector("#weightHint");
const aiBaseUrlInput = document.querySelector("#aiBaseUrl");
const aiModelInput = document.querySelector("#aiModel");
const aiApiKeyInput = document.querySelector("#aiApiKey");
const aiConfigStatus = document.querySelector("#aiConfigStatus");
const navCatalog = document.querySelector("#navCatalog");
const navQuestionBank = document.querySelector("#navQuestionBank");
const navUsers = document.querySelector("#navUsers");
const productEditSelect = document.querySelector("#productEditSelect");
const paymentModal = document.querySelector("#paymentModal");
const paymentQrImage = document.querySelector("#paymentQrImage");
const paymentOrderLabel = document.querySelector("#paymentOrderLabel");
const paymentAmountLabel = document.querySelector("#paymentAmountLabel");
const paymentExpireLabel = document.querySelector("#paymentExpireLabel");
const paymentStatusLabel = document.querySelector("#paymentStatusLabel");
const paymentHintLabel = document.querySelector("#paymentHintLabel");
const closePaymentModalBtn = document.querySelector("#closePaymentModalBtn");
const refreshPaymentStatusBtn = document.querySelector("#refreshPaymentStatusBtn");
const copyPaymentCodeBtn = document.querySelector("#copyPaymentCodeBtn");
const interviewLockedPanel = document.querySelector("#interviewLockedPanel");
const reportLockedPanel = document.querySelector("#reportLockedPanel");
const controlPanel = document.querySelector("#interviewView .control-panel");
const stagePanel = document.querySelector("#interviewView .stage-panel");
const reportPanel = document.querySelector("#reportView .report-panel");
const materialPreviewModal = document.querySelector("#materialPreviewModal");
const materialPreviewContent = document.querySelector("#materialPreviewContent");
const closeMaterialPreviewBtn = document.querySelector("#closeMaterialPreviewBtn");
const productManageModal = document.querySelector("#productManageModal");
const closeProductManageBtn = document.querySelector("#closeProductManageBtn");
const productManageForm = document.querySelector("#productManageForm");
const productManageMessage = document.querySelector("#productManageMessage");
const manageSchoolMajorFields = document.querySelector("#manageSchoolMajorFields");
const manageProductMetaInfo = document.querySelector("#manageProductMetaInfo");
const manageProductPriceField = document.querySelector("#manageProductPriceField");
const manageProductStatusField = document.querySelector("#manageProductStatusField");
const manageWechatEnabledField = document.querySelector("#manageWechatEnabledField");
const manageReviewCommentField = document.querySelector("#manageReviewCommentField");
const manageProductSubtitleField = document.querySelector("#manageProductSubtitleField");
const manageAdminOnlyMetaFields = document.querySelector("#manageAdminOnlyMetaFields");
const manageProductDescriptionField = document.querySelector("#manageProductDescriptionField");
const manageSellingPointsField = document.querySelector("#manageSellingPointsField");
const manageTargetStudentsField = document.querySelector("#manageTargetStudentsField");
const manageMaterialOutlineField = document.querySelector("#manageMaterialOutlineField");
const manageServiceNotesField = document.querySelector("#manageServiceNotesField");
const manageFaqItemsField = document.querySelector("#manageFaqItemsField");
const submitProductReviewBtn = document.querySelector("#submitProductReviewBtn");
const approveProductBtn = document.querySelector("#approveProductBtn");
const rejectProductBtn = document.querySelector("#rejectProductBtn");
const deleteProductBtn = document.querySelector("#deleteProductBtn");
const archiveProductBtn = document.querySelector("#archiveProductBtn");
const openAssetManageFromProductBtn = document.querySelector("#openAssetManageFromProductBtn");
const saveProductBtn = document.querySelector("#saveProductBtn");
const assetManageModal = document.querySelector("#assetManageModal");
const closeAssetManageBtn = document.querySelector("#closeAssetManageBtn");
const assetManageForm = document.querySelector("#assetManageForm");
const assetManageMessage = document.querySelector("#assetManageMessage");
const manageAssetList = document.querySelector("#manageAssetList");
const overviewDetailModal = document.querySelector("#overviewDetailModal");
const overviewDetailContent = document.querySelector("#overviewDetailContent");
const closeOverviewDetailBtn = document.querySelector("#closeOverviewDetailBtn");
const questionManageModal = document.querySelector("#questionManageModal");
const questionImportModal = document.querySelector("#questionImportModal");
const closeQuestionManageBtn = document.querySelector("#closeQuestionManageBtn");
const closeQuestionImportBtn = document.querySelector("#closeQuestionImportBtn");
const openQuestionCreateBtn = document.querySelector("#openQuestionCreateBtn");
const openQuestionImportBtn = document.querySelector("#openQuestionImportBtn");
const questionForm = document.querySelector("#questionForm");
const questionImportForm = document.querySelector("#questionImportForm");
const questionSchool = document.querySelector("#questionSchool");
const questionMajor = document.querySelector("#questionMajor");
const questionImportSchool = document.querySelector("#questionImportSchool");
const questionImportMajor = document.querySelector("#questionImportMajor");
const questionImportFile = document.querySelector("#questionImportFile");

function accountStatusLabel(status) {
  return (
    {
      active: "正常",
      pending_review: "待审核",
      disabled: "停用",
    }[status] || status || "正常"
  );
}

function accountStatusClass(status) {
  return (
    {
      active: "status-approved",
      pending_review: "status-pending",
      disabled: "status-archived",
    }[status] || "status-draft"
  );
}

function readStoredUser() {
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_error) {
    return null;
  }
}

function getToken() {
  return window.localStorage.getItem(TOKEN_KEY) || "";
}

function clearAuthAndRedirect() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.location.href = "/";
}

async function apiFetch(url, options = {}) {
  const token = getToken();
  if (!token) {
    clearAuthAndRedirect();
    throw new Error("未登录。");
  }
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
    Authorization: `Bearer ${token}`,
  };
  const response = await fetch(url, { ...options, headers });
  if (response.status === 401) {
    clearAuthAndRedirect();
    throw new Error("登录已过期，请重新登录。");
  }
  const isJson = (response.headers.get("content-type") || "").includes("application/json");
  const payload = isJson ? await response.json() : await response.text();
  if (!response.ok) {
    throw new Error(payload.message || "请求失败。");
  }
  return payload;
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatCurrency(value) {
  return `¥${Number(value || 0).toFixed(2)}`;
}

function roleLabel(role) {
  if (role === "admin") return "管理员";
  if (role === "agent") return "学校代理人";
  return "学生";
}

function orderStatusLabel(status) {
  return (
    {
      pending_payment: "待支付",
      paid_pending_agent: "待代理确认",
      unlocked: "已解锁",
      closed: "已关闭",
      refunded: "已退款",
    }[status] || status
  );
}

function productReviewStatusLabel(status) {
  return (
    {
      draft: "草稿",
      pending_review: "待审核",
      approved: "已通过",
      rejected: "已驳回",
      archived: "已归档",
      published: "已通过",
    }[status] || status || "草稿"
  );
}

function productReviewStatusClass(status) {
  return (
    {
      draft: "status-draft",
      pending_review: "status-pending",
      approved: "status-approved",
      rejected: "status-rejected",
      archived: "status-archived",
      published: "status-approved",
    }[status] || "status-draft"
  );
}

function hasPurchasedInterviewAccess() {
  if (currentUser?.role !== "student") return true;
  return appData.orders.some((order) => ["paid_pending_agent", "unlocked"].includes(order.status));
}

function questionsLoaded() {
  return Object.values(questionBanks).some((items) => Array.isArray(items) && items.length);
}

async function ensureQuestionDataAvailable() {
  if (!hasPurchasedInterviewAccess()) return;
  if (questionsLoaded()) return;
  await loadQuestionData();
  ensureAllStagesReady();
}

function defaultViewForRole(role) {
  return role === "student" ? "materialsView" : "overviewView";
}

function routeNameForView(viewId) {
  return viewRouteMap[viewId] || "overview";
}

function viewIdForRoute(routeName) {
  return Object.entries(viewRouteMap).find(([, value]) => value === routeName)?.[0] || null;
}

function readRouteState() {
  const params = new URLSearchParams(window.location.search);
  return {
    viewId: viewIdForRoute(params.get("view")) || null,
    productId: params.get("productId") || null,
    orderId: params.get("orderId") || null,
  };
}

function syncRouteState() {
  const params = new URLSearchParams(window.location.search);
  params.set("view", routeNameForView(currentView));
  if (selectedProductId) {
    params.set("productId", String(selectedProductId));
  } else {
    params.delete("productId");
  }
  if (selectedOrderId) {
    params.set("orderId", String(selectedOrderId));
  } else {
    params.delete("orderId");
  }
  const queryString = params.toString();
  const nextUrl = queryString ? `${window.location.pathname}?${queryString}` : window.location.pathname;
  window.history.replaceState(null, "", nextUrl);
}

function getInitialView() {
  const routeState = readRouteState();
  const storedView = window.localStorage.getItem(VIEW_KEY);
  const candidate =
    routeState.viewId ||
    (currentUser?.role === "student" ? defaultViewForRole(currentUser?.role) : storedView) ||
    defaultViewForRole(currentUser?.role);
  return availableViews().includes(candidate) ? candidate : defaultViewForRole(currentUser?.role);
}

function shouldLiveRefresh(viewId) {
  const refreshMatrix = {
    student: ["materialsView", "ordersView", "overviewView"],
    agent: ["ordersView", "materialsView", "overviewView"],
    admin: ["ordersView", "overviewView", "catalogView"],
  };
  return (refreshMatrix[currentUser?.role] || []).includes(viewId);
}

function stopLiveRefresh() {
  if (liveRefreshTimer) {
    window.clearInterval(liveRefreshTimer);
    liveRefreshTimer = null;
  }
}

function startLiveRefresh() {
  stopLiveRefresh();
  if (!currentUser || !shouldLiveRefresh(currentView)) return;
  liveRefreshTimer = window.setInterval(async () => {
    if (document.hidden) return;
    try {
      await refreshViewData(currentView);
    } catch (error) {
      console.error(error);
    }
  }, LIVE_REFRESH_INTERVAL_MS);
}

function createDefaultState() {
  const state = {
    profile: {
      candidateName: "",
      candidateSchool: "",
      candidateMajor: "",
      candidateTarget: "",
    },
    stages: {},
    report: "",
    meta: {
      weights: { ...DEFAULT_WEIGHTS },
      timer: {
        elapsedMs: 0,
        startedAt: null,
        running: false,
      },
      aiConfig: { ...DEFAULT_AI_CONFIG },
    },
  };
  stageConfigs.forEach((stage) => {
    state.stages[stage.id] = [];
  });
  return state;
}

function loadState() {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return createDefaultState();
  try {
    const parsed = JSON.parse(raw);
    parsed.profile = { ...createDefaultState().profile, ...(parsed.profile || {}) };
    parsed.meta = parsed.meta || {};
    parsed.meta.weights = { ...DEFAULT_WEIGHTS, ...(parsed.meta.weights || {}) };
    parsed.meta.timer = {
      elapsedMs: Number(parsed.meta.timer?.elapsedMs || 0),
      startedAt: parsed.meta.timer?.startedAt || null,
      running: Boolean(parsed.meta.timer?.running),
    };
    parsed.meta.aiConfig = { ...DEFAULT_AI_CONFIG, ...(parsed.meta.aiConfig || {}) };
    parsed.stages = parsed.stages || {};
    stageConfigs.forEach((stage) => {
      parsed.stages[stage.id] = (parsed.stages[stage.id] || []).map((record) => normalizeRecord(record));
    });
    return parsed;
  } catch (_error) {
    return createDefaultState();
  }
}

function saveState() {
  appState.report = reportOutput.value;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
}

function normalizeRecord(record) {
  return {
    questionId: record.questionId,
    score: Number(record.score || 3),
    verdict: record.verdict || "中规中矩",
    issues: Array.isArray(record.issues) ? record.issues : [],
    teacherInput: record.teacherInput || "",
    aiWeaknesses: record.aiWeaknesses || "",
    aiSuggestions: record.aiSuggestions || "",
  };
}

async function hydrateSession() {
  const result = await apiFetch("/api/auth/me");
  currentUser = result.user;
  window.localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
}

async function loadRuntimeConfig() {
  appData.runtimeConfig = await apiFetch("/api/config");
}

async function loadCatalogData() {
  const response = await fetch("/api/catalog/schools");
  const schoolData = await response.json();
  if (!response.ok) {
    throw new Error(schoolData.message || "学校目录加载失败。");
  }
  catalogState.schools = schoolData.schools || [];
  await Promise.all(
    catalogState.schools.map(async (school) => {
      const majorResponse = await fetch(`/api/catalog/schools/${school.id}/majors`);
      const majorData = await majorResponse.json();
      if (!majorResponse.ok) {
        throw new Error(majorData.message || `专业目录加载失败：${school.name}`);
      }
      catalogState.majorsBySchool.set(String(school.id), majorData.majors || []);
    }),
  );
}

async function loadQuestionData() {
  const result = await apiFetch("/api/questions");
  stageConfigs.splice(0, stageConfigs.length, ...result.stageConfigs);
  Object.keys(questionBanks).forEach((key) => delete questionBanks[key]);
  Object.assign(questionBanks, result.questionBanks || {});
}

async function preloadAssets(products) {
  await Promise.all(
    (products || []).map(async (product) => {
      const result = await apiFetch(`/api/products/${product.id}/assets`);
      productAssetsCache.set(String(product.id), result.assets || []);
    }),
  );
}

async function refreshRoleData() {
  if (currentUser.role === "student") {
    const [productsResult, ordersResult] = await Promise.all([
      apiFetch("/api/products"),
      apiFetch("/api/orders"),
    ]);
    appData.products = productsResult.products || [];
    appData.orders = ordersResult.orders || [];
    if (hasPurchasedInterviewAccess()) {
      const interviewsResult = await apiFetch("/api/mock/interviews");
      appData.interviews = interviewsResult.interviews || [];
      await ensureQuestionDataAvailable();
    } else {
      appData.interviews = [];
    }
    await preloadAssets(appData.products);
    return;
  }

  if (currentUser.role === "agent") {
    const [productsResult, summaryResult, ordersResult, studentsResult] = await Promise.all([
      apiFetch("/api/agent/products"),
      apiFetch("/api/agent/summary"),
      apiFetch("/api/agent/orders"),
      apiFetch("/api/agent/students"),
    ]);
    appData.products = productsResult.products || [];
    appData.agentSummary = summaryResult.summary || null;
    appData.orders = ordersResult.orders || [];
    appData.agentStudents = studentsResult.students || [];
    appData.interviews = [];
    await ensureQuestionDataAvailable();
    await preloadAssets(appData.products);
    return;
  }

  const [summaryResult, schoolsResult, majorsResult, productsResult, ordersResult, usersResult, interviewsResult] = await Promise.all([
    apiFetch("/api/admin/summary"),
    apiFetch("/api/admin/schools"),
    apiFetch("/api/admin/majors"),
    apiFetch("/api/admin/products"),
    apiFetch("/api/admin/orders"),
    apiFetch("/api/users"),
    apiFetch("/api/mock/interviews"),
  ]);
  appData.adminSummary = summaryResult.summary || null;
  appData.schools = schoolsResult.schools || [];
  appData.majors = majorsResult.majors || [];
  appData.adminProducts = productsResult.products || [];
  appData.products = appData.adminProducts;
  appData.orders = ordersResult.orders || [];
  appData.users = usersResult.users || [];
  appData.interviews = interviewsResult.interviews || [];
  await ensureQuestionDataAvailable();
  await preloadAssets(appData.adminProducts);
}

function stopPaymentPolling() {
  if (paymentPollTimer) {
    window.clearInterval(paymentPollTimer);
    paymentPollTimer = null;
  }
}

function closePaymentModal() {
  stopPaymentPolling();
  paymentState.orderId = null;
  paymentState.orderNo = "";
  paymentState.amount = "";
  paymentState.codeUrl = "";
  paymentState.qrCodeDataUrl = "";
  paymentState.expiresAt = "";
  paymentState.tradeState = "";
  if (paymentModal) {
    paymentModal.hidden = true;
  }
}

function syncPaymentModal() {
  if (!paymentModal) return;
  paymentQrImage.src = paymentState.qrCodeDataUrl || "";
  paymentQrImage.hidden = !paymentState.qrCodeDataUrl;
  paymentOrderLabel.textContent = paymentState.orderNo ? `订单号：${paymentState.orderNo}` : "";
  paymentAmountLabel.textContent = paymentState.amount ? `金额：${formatCurrency(paymentState.amount)}` : "";
  paymentExpireLabel.textContent = paymentState.expiresAt
    ? `二维码有效期至：${new Date(paymentState.expiresAt).toLocaleString("zh-CN", { hour12: false })}`
    : "";
  const tradeState = paymentState.tradeState || "NOTPAY";
  const stateMap = {
    NOTPAY: "等待扫码支付",
    USERPAYING: "已扫码，等待支付确认",
    SUCCESS: "支付成功，等待代理确认",
    CLOSED: "支付单已关闭，请重新发起支付",
    REVOKED: "支付已撤销",
    PAYERROR: "支付失败，请重试",
  };
  paymentStatusLabel.textContent = stateMap[tradeState] || `支付状态：${tradeState}`;
  paymentHintLabel.textContent =
    tradeState === "SUCCESS"
      ? "微信支付已成功，系统已更新订单状态；代理确认后学生即可查看完整资料。"
      : "请使用微信扫描二维码完成付款，支付成功后页面会自动更新。";
}

async function refreshPaymentStatus(orderId = paymentState.orderId, { silent = false } = {}) {
  if (!orderId) return null;
  try {
    const result = await apiFetch(`/api/orders/${orderId}/pay/status`);
    paymentState.tradeState = result.paymentStatus?.tradeState || "";
    syncPaymentModal();
    if (result.order && result.order.status && result.order.status !== "pending_payment") {
      stopPaymentPolling();
      await refreshRoleData();
      render();
    }
    return result;
  } catch (error) {
    stopPaymentPolling();
    if (!silent) {
      window.alert(error.message);
    }
    throw error;
  }
}

function startPaymentPolling(orderId) {
  stopPaymentPolling();
  paymentPollTimer = window.setInterval(() => {
    refreshPaymentStatus(orderId, { silent: true }).catch(() => {});
  }, 3000);
}

async function openPaymentModal(orderId) {
  const result = await apiFetch(`/api/orders/${orderId}/pay`, { method: "POST" });
  if (result.simulated || result.payment?.mode === "mock") {
    await refreshRoleData();
    render();
    window.alert(result.message || "模拟支付成功，等待代理确认。");
    return;
  }
  paymentState.orderId = orderId;
  paymentState.orderNo = result.order?.orderNo || "";
  paymentState.amount = result.order?.amount || "";
  paymentState.codeUrl = result.payment?.codeUrl || "";
  paymentState.qrCodeDataUrl = result.payment?.qrCodeDataUrl || "";
  paymentState.expiresAt = result.payment?.expiresAt || "";
  paymentState.tradeState = "NOTPAY";
  syncPaymentModal();
  paymentModal.hidden = false;
  startPaymentPolling(orderId);
}

function availableViews() {
  return roleViews[currentUser?.role || "student"] || roleViews.student;
}

function updateSessionUi() {
  const views = new Set(availableViews());
  document.querySelectorAll(".nav-link").forEach((button) => {
    button.hidden = !views.has(button.dataset.view);
  });
  if (navCatalog) navCatalog.hidden = !views.has("catalogView");
  if (navQuestionBank) navQuestionBank.hidden = !views.has("questionBankView");
  if (navUsers) navUsers.hidden = !views.has("usersView");

  const schoolText = currentUser.majorCode ? ` · ${currentUser.schoolName} ${currentUser.majorName} ${currentUser.majorCode}` : "";
  currentUserLabel.textContent = `${currentUser.fullName || currentUser.username} · ${roleLabel(currentUser.role)}${schoolText}`;
}

function setActiveView(viewId) {
  const allowed = availableViews();
  if (!allowed.includes(viewId)) {
    viewId = defaultViewForRole(currentUser?.role);
  }
  currentView = viewId;
  window.localStorage.setItem(VIEW_KEY, currentView);
  viewSections.forEach((section) => {
    section.hidden = section.id !== currentView;
  });
  actionGroups.forEach((group) => {
    group.hidden = group.dataset.actionView !== currentView;
  });
  document.querySelectorAll(".nav-link").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === currentView);
  });
  const meta = viewMeta[currentView];
  workspaceTitle.textContent = meta.title;
  workspaceSubtitle.textContent = meta.subtitle;
  workspaceModeBadge.textContent = meta.badge;
  renderInterviewAccessState();
  syncRouteState();
  startLiveRefresh();
}

function fillSchoolMajorSelects() {
  const schoolSelects = [
    document.querySelector("#majorSchoolSelect"),
    document.querySelector("#productSchoolSelect"),
    document.querySelector("#newUserSchool"),
    document.querySelector("#userFilterSchool"),
    document.querySelector("#questionFilterSchool"),
    questionSchool,
    questionImportSchool,
  ].filter(Boolean);
  const schoolOptions = catalogState.schools.map((school) => `<option value="${school.id}">${school.name}</option>`).join("");
  schoolSelects.forEach((selectNode) => {
    const previousValue = selectNode.value;
    const includeAll = selectNode.id === "userFilterSchool" || selectNode.id === "questionFilterSchool";
    selectNode.innerHTML = `${includeAll ? `<option value="">全部学校</option>` : ""}${schoolOptions}`;
    if ([...selectNode.options].some((option) => option.value === previousValue)) {
      selectNode.value = previousValue;
    }
  });
  syncDependentMajorSelect(document.querySelector("#productSchoolSelect"), document.querySelector("#productMajorSelect"));
  syncDependentMajorSelect(document.querySelector("#newUserSchool"), document.querySelector("#newUserMajor"));
  syncDependentMajorSelect(document.querySelector("#userFilterSchool"), document.querySelector("#userFilterMajor"), { includeAll: true });
  syncDependentMajorSelect(document.querySelector("#questionFilterSchool"), document.querySelector("#questionFilterMajor"), { includeAll: true });
  syncDependentMajorSelect(questionSchool, questionMajor);
  syncDependentMajorSelect(questionImportSchool, questionImportMajor);

  const schoolCatalogOptions = (appData.schools.length ? appData.schools : catalogState.schools)
    .map((school) => `<option value="${school.id}">${school.name}</option>`)
    .join("");
  const schoolNode = document.querySelector("#majorSchoolSelect");
  if (schoolNode) {
    const previousValue = schoolNode.value;
    schoolNode.innerHTML = schoolCatalogOptions;
    if ([...schoolNode.options].some((option) => option.value === previousValue)) {
      schoolNode.value = previousValue;
    }
  }
}

function syncDependentMajorSelect(schoolSelect, majorSelect, { includeAll = false } = {}) {
  if (!schoolSelect || !majorSelect) return;
  const majors = catalogState.majorsBySchool.get(String(schoolSelect.value)) || [];
  const previousValue = majorSelect.value;
  majorSelect.innerHTML = `${includeAll ? `<option value="">全部专业</option>` : ""}${majors
    .map((major) => `<option value="${major.id}">${major.name}（${major.code}）</option>`)
    .join("")}`;
  if ([...majorSelect.options].some((option) => option.value === previousValue)) {
    majorSelect.value = previousValue;
  }
}

function fillQuestionStageOptions() {
  const questionStage = document.querySelector("#questionStage");
  const questionFilterStage = document.querySelector("#questionFilterStage");
  const questionImportStage = document.querySelector("#questionImportStage");
  if (questionStage) {
    questionStage.innerHTML = stageConfigs.map((stage) => `<option value="${stage.id}">${stage.title}</option>`).join("");
  }
  if (questionImportStage) {
    questionImportStage.innerHTML = stageConfigs.map((stage) => `<option value="${stage.id}">${stage.title}</option>`).join("");
  }
  if (questionFilterStage) {
    questionFilterStage.innerHTML = [`<option value="">全部阶段</option>`, ...stageConfigs.map((stage) => `<option value="${stage.id}">${stage.title}</option>`)].join("");
  }
}

function buildOverviewCards() {
  if (currentUser.role === "student") {
    const unlocked = appData.orders.filter((order) => order.status === "unlocked").length;
    return [
      { label: "当前身份", value: roleLabel(currentUser.role), detail: "当前登录身份为学生，可查看资料、购买订单、参加模拟面试。" },
      { label: "报考学校", value: currentUser.schoolName || "未配置", detail: `当前账号绑定的报考学校为：${currentUser.schoolName || "未配置"}。` },
      { label: "报考专业", value: `${currentUser.majorName || "未配置"} ${currentUser.majorCode || ""}`.trim() || "未配置", detail: `当前账号绑定的报考专业为：${`${currentUser.majorName || "未配置"} ${currentUser.majorCode || ""}`.trim() || "未配置"}。` },
      { label: "资料包数量", value: `${appData.products.length} 个`, detail: `当前可查看 ${appData.products.length} 个资料商品，点击后可进入资料中心查看详情和购买。`, jumpView: "materialsView", jumpLabel: "去资料中心" },
      { label: "已解锁订单", value: `${unlocked} 单`, detail: unlocked ? `当前已有 ${unlocked} 笔订单完成解锁，可直接查看完整资料。` : "当前还没有已解锁订单，完成支付并等待代理确认后会显示在这里。", jumpView: "ordersView", jumpLabel: "去订单中心" },
      { label: "已保存模拟", value: `${appData.interviews.length} 次`, detail: hasPurchasedInterviewAccess() ? `当前账号已保存 ${appData.interviews.length} 次模拟记录。` : "购买资料并完成支付后，模拟记录功能才会开放。", jumpView: hasPurchasedInterviewAccess() ? "reportView" : "materialsView", jumpLabel: hasPurchasedInterviewAccess() ? "去报告记录" : "去购买资料" },
    ];
  }

  if (currentUser.role === "agent") {
    return [
      { label: "当前身份", value: roleLabel(currentUser.role), detail: "当前登录身份为学校代理人，可管理负责专业的资料包和订单。" },
      { label: "负责学校", value: currentUser.agentAssignment?.schoolName || currentUser.schoolName || "未配置", detail: `当前代理负责学校：${currentUser.agentAssignment?.schoolName || currentUser.schoolName || "未配置"}。` },
      { label: "负责专业", value: `${currentUser.agentAssignment?.majorName || currentUser.majorName || ""} ${currentUser.agentAssignment?.majorCode || currentUser.majorCode || ""}`.trim() || "未配置", detail: `当前代理负责专业：${`${currentUser.agentAssignment?.majorName || currentUser.majorName || ""} ${currentUser.agentAssignment?.majorCode || currentUser.majorCode || ""}`.trim() || "未配置"}。` },
      { label: "本专业资料包", value: `${appData.products.length} 个`, detail: `当前负责专业下共有 ${appData.products.length} 个资料商品，可在资料中心查看、编辑和管理图片。`, jumpView: "materialsView", jumpLabel: "去资料中心" },
      { label: "注册人数", value: `${appData.agentSummary?.registeredCount || 0} 人`, detail: `当前专业下共注册 ${appData.agentSummary?.registeredCount || 0} 位学生。` },
      { label: "支付金额", value: formatCurrency(appData.agentSummary?.paidAmount || 0), detail: Number(appData.agentSummary?.paidAmount || 0) > 0 ? `当前代理名下已支付并进入待确认/已解锁状态的订单总金额为 ${formatCurrency(appData.agentSummary?.paidAmount || 0)}。` : "当前代理名下还没有已支付成功的订单，因此支付金额为 0。", jumpView: "ordersView", jumpLabel: "去订单中心" },
    ];
  }

  return [
    { label: "当前身份", value: roleLabel(currentUser.role), detail: "当前登录身份为管理员，可维护学校、专业、资料商品、题库和用户。" },
    { label: "学校数量", value: `${appData.adminSummary?.schoolCount || 0} 所`, detail: `平台当前共维护 ${appData.adminSummary?.schoolCount || 0} 所学校。`, jumpView: "catalogView", jumpLabel: "去目录管理" },
    { label: "专业数量", value: `${appData.adminSummary?.majorCount || 0} 个`, detail: `平台当前共维护 ${appData.adminSummary?.majorCount || 0} 个专业。`, jumpView: "catalogView", jumpLabel: "去目录管理" },
    { label: "学生数量", value: `${appData.adminSummary?.studentCount || 0} 人`, detail: `平台当前共有 ${appData.adminSummary?.studentCount || 0} 个学生账号。`, jumpView: "usersView", jumpLabel: "去用户管理" },
    { label: "代理数量", value: `${appData.adminSummary?.agentCount || 0} 人`, detail: `平台当前共有 ${appData.adminSummary?.agentCount || 0} 个代理账号。`, jumpView: "usersView", jumpLabel: "去用户管理" },
    { label: "成交金额", value: formatCurrency(appData.adminSummary?.paidAmount || 0), detail: `平台当前已支付成功的订单总金额为 ${formatCurrency(appData.adminSummary?.paidAmount || 0)}。`, jumpView: "ordersView", jumpLabel: "去订单中心" },
  ];
}

function renderOverview() {
  const cards = buildOverviewCards();
  statsRow.innerHTML = cards
    .map(
      (card) => `
        <button class="stat-card overview-stat-card" type="button" data-label="${escapeHtml(card.label)}" data-detail="${escapeHtml(card.detail || "")}" data-jump-view="${escapeHtml(card.jumpView || "")}" data-jump-label="${escapeHtml(card.jumpLabel || "")}">
          <p class="stat-label">${escapeHtml(card.label)}</p>
          <p class="stat-value">${escapeHtml(card.value)}</p>
        </button>
      `,
    )
    .join("");

  const quickViewIds =
    currentUser.role === "student"
      ? hasPurchasedInterviewAccess()
        ? ["materialsView", "ordersView", "interviewView", "reportView"]
        : ["materialsView", "ordersView"]
      : availableViews().filter((viewId) => viewId !== "overviewView").slice(0, 6);
  const links = quickViewIds
    .map(
      (viewId) => `
        <button class="quick-entry-card" data-jump-view="${viewId}" type="button">
          <strong>${escapeHtml(viewMeta[viewId].title)}</strong>
          <span>${escapeHtml(viewMeta[viewId].subtitle)}</span>
        </button>
      `,
    )
    .join("");
  overviewQuickLinks.innerHTML = links;

  const tips = [];
  if (currentUser.role === "student") {
    tips.push("优先从资料中心进入购买流程：先看资料详情，再创建订单并完成支付。");
    tips.push("支付成功后，订单会先进入“待代理确认”，确认后完整资料图自动开放。");
    tips.push(hasPurchasedInterviewAccess() ? "模拟面试和报告记录会保存在当前账号下，方便复盘。" : "购买资料并完成支付后，模拟面试与报告功能会自动开放。");
  } else if (currentUser.role === "agent") {
    tips.push("代理人只管理自己绑定学校专业的资料和订单，权限边界固定到专业维度。");
    tips.push("资料中心可以编辑资料包描述、价格、状态并继续上传预览图或已购可见图。");
    tips.push("订单中心里支付成功的订单需要由代理确认，确认后学生才能看到全量资料。");
  } else {
    tips.push("管理员统一维护学校、专业代码、资料商品、用户角色和全平台订单。");
    tips.push("学校、专业、商品是一整套目录关系，建议先建学校，再建专业，再建资料商品。");
    tips.push("题库管理继续保留，可作为平台的模拟面试服务能力。");
  }
  overviewTips.innerHTML = tips
    .map(
      (tip) => `
        <div class="tip-item">
          <span>${escapeHtml(tip)}</span>
        </div>
      `,
    )
    .join("");
}

function renderInterviewAccessState() {
  const locked = currentUser.role === "student" && !hasPurchasedInterviewAccess();
  if (interviewLockedPanel) interviewLockedPanel.hidden = !locked;
  if (controlPanel) controlPanel.hidden = locked;
  if (stagePanel) stagePanel.hidden = locked;
  if (reportLockedPanel) reportLockedPanel.hidden = !locked;
  if (reportPanel) reportPanel.hidden = locked;

  const interviewActions = document.querySelector('[data-action-view="interviewView"]');
  const reportActions = document.querySelector('[data-action-view="reportView"]');
  if (interviewActions && currentView === "interviewView") {
    interviewActions.hidden = locked;
  }
  if (reportActions && currentView === "reportView") {
    reportActions.hidden = locked;
  }
  const overviewInterviewButton = document.querySelector('[data-action-view="overviewView"] [data-jump-view="interviewView"]');
  if (overviewInterviewButton) {
    overviewInterviewButton.hidden = locked;
  }
}

function closeOverviewDetailModal() {
  if (overviewDetailModal) overviewDetailModal.hidden = true;
}

function openOverviewDetailModal({ label, detail, jumpView, jumpLabel }) {
  if (!overviewDetailModal || !overviewDetailContent) return;
  document.querySelector("#overviewDetailTitle").textContent = label || "卡片详情";
  overviewDetailContent.innerHTML = `
    <div class="manage-products-shell">
      <p class="user-meta">${escapeHtml(detail || "暂无详细说明。")}</p>
      ${jumpView ? `<div class="access-gate-actions"><button class="primary-btn" data-jump-view="${escapeHtml(jumpView)}" type="button">${escapeHtml(jumpLabel || "前往对应页面")}</button></div>` : ""}
    </div>
  `;
  overviewDetailModal.hidden = false;
}

function normalizeList(items) {
  return Array.isArray(items) ? items.filter(Boolean) : [];
}

function listToTextarea(items) {
  return normalizeList(items).join("\n");
}

function faqToTextarea(items) {
  return (Array.isArray(items) ? items : [])
    .map((item) => `${item.question || ""} | ${item.answer || ""}`.trim())
    .join("\n");
}

function parseListTextarea(value) {
  return String(value || "")
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseFaqTextarea(value) {
  return String(value || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [question, ...answerParts] = line.split("|");
      return {
        question: (question || "").trim(),
        answer: answerParts.join("|").trim(),
      };
    })
    .filter((item) => item.question || item.answer);
}

function getOrderForProduct(productId) {
  return appData.orders.find((item) => String(item.productId) === String(productId)) || null;
}

function getOrderById(orderId) {
  return appData.orders.find((item) => String(item.id) === String(orderId)) || null;
}

function getProductById(productId) {
  const candidates = [...(Array.isArray(appData.products) ? appData.products : []), ...(Array.isArray(appData.adminProducts) ? appData.adminProducts : [])];
  return candidates.find((item) => String(item.id) === String(productId)) || null;
}

function syncSelectedEntities() {
  const routeState = readRouteState();
  if (routeState.productId) {
    selectedProductId = String(routeState.productId);
  }
  if (routeState.orderId) {
    selectedOrderId = String(routeState.orderId);
  }

  if (selectedOrderId) {
    const linkedOrder = getOrderById(selectedOrderId);
    if (!linkedOrder) {
      selectedOrderId = null;
    } else if (linkedOrder.productId) {
      selectedProductId = String(linkedOrder.productId);
    }
  }

  const currentProducts = currentUser?.role === "admin" ? appData.adminProducts : appData.products;
  if (selectedProductId && currentProducts.length && !currentProducts.some((item) => String(item.id) === String(selectedProductId))) {
    selectedProductId = null;
  }

  if (!selectedOrderId && selectedProductId) {
    const linkedOrder = getOrderForProduct(selectedProductId);
    if (linkedOrder) {
      selectedOrderId = String(linkedOrder.id);
    }
  }
}

function selectProduct(productId, { linkOrder = true } = {}) {
  selectedProductId = productId ? String(productId) : null;
  if (linkOrder) {
    const linkedOrder = getOrderForProduct(selectedProductId);
    selectedOrderId = linkedOrder ? String(linkedOrder.id) : null;
  }
  syncRouteState();
}

function selectOrder(orderId, { linkProduct = true } = {}) {
  selectedOrderId = orderId ? String(orderId) : null;
  const linkedOrder = getOrderById(selectedOrderId);
  if (!linkedOrder) {
    selectedOrderId = null;
  } else if (linkProduct && linkedOrder.productId) {
    selectedProductId = String(linkedOrder.productId);
  }
  syncRouteState();
}

function resolveProductTargetView() {
  return "materialsView";
}

function openLinkedProduct(productId, { orderId = null } = {}) {
  selectProduct(productId, { linkOrder: !orderId });
  if (orderId) {
    selectOrder(orderId, { linkProduct: true });
  }
  if (currentUser.role === "admin") {
    editingCatalogProductId = Number(productId);
  }
  setActiveView(resolveProductTargetView());
  render();
}

function openLinkedOrder(orderId) {
  selectOrder(orderId, { linkProduct: true });
  setActiveView("ordersView");
  render();
}

function resolveProductStatusLabel(product, role = currentUser.role) {
  if (role === "student") {
    const order = getOrderForProduct(product.id);
    return order ? orderStatusLabel(order.status) : "可购买";
  }
  return productReviewStatusLabel(product.status);
}

function resolveStudentPurchaseHint(order) {
  if (!order) return "可先查看详情，确认后创建订单并支付。";
  if (order.status === "pending_payment") return "订单已创建，下一步直接完成支付。";
  if (order.status === "paid_pending_agent") return "已支付成功，等待代理确认后解锁完整资料。";
  if (order.status === "unlocked") return "这份资料已经解锁，可以直接查看完整内容。";
  if (order.status === "closed") return "订单已关闭，可重新下单。";
  if (order.status === "refunded") return "该订单已退款，如需继续查看可重新下单。";
  return "查看当前资料状态。";
}

function resolveStudentCardAction(order) {
  if (!order) return "立即购买";
  if (order.status === "pending_payment") return "继续支付";
  if (order.status === "paid_pending_agent") return "等待确认";
  if (order.status === "unlocked") return "已解锁";
  return "重新下单";
}

function trimPreviewText(value, maxLength = 46) {
  const normalized = String(value || "").trim();
  if (!normalized) return "";
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength)}...` : normalized;
}

function buildAssetSummary(product) {
  const previewCount = Number(product.previewCount || 0);
  const paidCount = Number(product.paidCount || 0);
  const segments = [];
  if (product.coverUrl) segments.push("已设封面");
  if (previewCount > 0) segments.push(`预览图 ${previewCount} 张`);
  if (paidCount > 0) segments.push(`已购图 ${paidCount} 张`);
  return segments.length ? segments.join(" · ") : "暂未上传预览图片";
}

function buildStudentMaterialCard(product, selected) {
  const highlights = normalizeList(product.sellingPoints).slice(0, 2);
  const order = getOrderForProduct(product.id);
  let primaryAction = `<button class="primary-btn create-order-btn" type="button" data-product-id="${product.id}">立即购买</button>`;
  if (order?.status === "pending_payment") {
    primaryAction = `<button class="primary-btn pay-order-btn" type="button" data-order-id="${order.id}">立即支付</button>`;
  } else if (order?.status === "paid_pending_agent") {
    primaryAction = `<button class="secondary-btn" type="button" disabled>等待代理确认</button>`;
  } else if (order?.status === "unlocked") {
    primaryAction = `<button class="secondary-btn view-linked-order-btn" type="button" data-order-id="${order.id}">查看订单</button>`;
  }
  return `
    <article class="material-list-card student-material-card ${selected ? "selected" : ""}">
      <div class="material-card-trigger">
        <div class="material-card-cover">
          ${product.coverUrl ? `<img src="${product.coverUrl}" alt="${escapeHtml(product.title)}" />` : `<div class="material-cover-placeholder">复试资料</div>`}
        </div>
        <div class="material-card-body">
          <div class="user-item-head">
            <strong>${escapeHtml(product.title)}</strong>
            <span class="badge category-badge">${escapeHtml(resolveProductStatusLabel(product, "student"))}</span>
          </div>
          <p class="user-meta">${escapeHtml(product.schoolName || "")} · ${escapeHtml(product.majorName || "")} ${escapeHtml(product.majorCode || "")}</p>
          <p class="material-subtitle">${escapeHtml(product.subtitle || product.description || "")}</p>
          <div class="material-mini-points">
            ${highlights.length ? highlights.map((point) => `<span>${escapeHtml(point)}</span>`).join("") : `<span>资料卡片</span>`}
          </div>
          <p class="material-supporting-note">适宜人群：${escapeHtml(trimPreviewText(product.targetStudents || "当前学校专业考生"))}</p>
          <p class="material-supporting-note">${escapeHtml(buildAssetSummary(product))}</p>
          <div class="material-card-footer">
            <strong>${formatCurrency(product.price)}</strong>
            <span>${escapeHtml(resolveStudentCardAction(order))}</span>
          </div>
        </div>
      </div>
      <div class="student-material-card-actions">
        <button class="ghost-btn preview-material-btn" type="button" data-product-id="${product.id}">查看预览</button>
        ${primaryAction}
        ${order ? `<button class="ghost-btn view-linked-order-btn" type="button" data-order-id="${order.id}">查看订单</button>` : ""}
      </div>
    </article>
  `;
}

function buildProductActionButtons(product, order, role = currentUser.role) {
  if (role !== "student") return "";
  let actionButton = `<button class="primary-btn create-order-btn" type="button" data-product-id="${product.id}">创建订单</button>`;
  if (order) {
    if (order.status === "pending_payment") {
      actionButton = `<button class="primary-btn pay-order-btn" type="button" data-order-id="${order.id}">立即支付</button>`;
    } else if (order.status === "paid_pending_agent") {
      actionButton = `<button class="secondary-btn" type="button" disabled>等待代理确认</button>`;
    } else if (order.status === "unlocked") {
      actionButton = `<button class="secondary-btn" type="button" disabled>已解锁完整资料</button>`;
    } else {
      actionButton = `<button class="ghost-btn create-order-btn" type="button" data-product-id="${product.id}">重新下单</button>`;
    }
  }
  return `
    <div class="material-actions">
      ${actionButton}
      ${order ? `<button class="secondary-btn view-linked-order-btn" type="button" data-order-id="${order.id}">查看订单</button>` : ""}
      <button class="ghost-btn bind-wechat-btn" type="button">${currentUser.wechatBound ? "已绑定微信" : "绑定微信（可选）"}</button>
    </div>
  `;
}

function buildAssetGrid(assets) {
  return normalizeList(assets)
    .map(
      (asset) => `
        <figure class="asset-preview">
          <img src="${asset.assetUrl}" alt="${escapeHtml(asset.title)}" />
          <figcaption>${escapeHtml(asset.title)} · ${asset.assetType === "paid" ? "已购可见" : "预览图"}</figcaption>
        </figure>
      `,
    )
    .join("");
}

function buildProductDetail(product, { role = currentUser.role, includeActions = true } = {}) {
  const assets = productAssetsCache.get(String(product.id)) || [];
  const order = getOrderForProduct(product.id);
  const points = normalizeList(product.sellingPoints);
  const outline = normalizeList(product.materialOutline);
  const services = normalizeList(product.serviceNotes);
  const faqs = Array.isArray(product.faqItems) ? product.faqItems : [];
  return `
    <article class="product-detail-sheet">
      <div class="product-hero">
        <div class="product-hero-cover">
          ${product.coverUrl ? `<img src="${product.coverUrl}" alt="${escapeHtml(product.title)}" />` : `<div class="material-cover-placeholder large">复试资料</div>`}
        </div>
        <div class="product-hero-content">
          <div class="product-hero-top">
            <div>
              <p class="eyebrow">Material Detail</p>
              <h3>${escapeHtml(product.title)}</h3>
              <p class="user-meta">${escapeHtml(product.schoolName || "")} · ${escapeHtml(product.majorName || "")} ${escapeHtml(product.majorCode || "")}</p>
            </div>
            <span class="badge stage-badge">${escapeHtml(resolveProductStatusLabel(product, role))}</span>
          </div>
          <p class="product-lead">${escapeHtml(product.subtitle || product.description || "")}</p>
          <div class="product-meta-row">
            <strong class="product-price">${formatCurrency(product.price)}</strong>
            <span>当前状态：${escapeHtml(resolveProductStatusLabel(product, role))}</span>
          </div>
          ${
            role === "student"
              ? `
                <div class="material-purchase-panel">
                  <div>
                    <p class="eyebrow">Purchase Flow</p>
                    <strong>购买资料优先</strong>
                    <p class="user-meta">${escapeHtml(resolveStudentPurchaseHint(order))}</p>
                  </div>
                  <div class="purchase-panel-meta">
                    <span>价格：${formatCurrency(product.price)}</span>
                    <span>订单状态：${escapeHtml(resolveProductStatusLabel(product, role))}</span>
                  </div>
                </div>
              `
              : ""
          }
          ${includeActions ? buildProductActionButtons(product, order, role) : ""}
        </div>
      </div>
      <div class="detail-module-grid">
        <section class="detail-module">
          <h4>商品简介</h4>
          <p>${escapeHtml(product.description || "暂无商品简介。")}</p>
        </section>
        <section class="detail-module">
          <h4>核心卖点</h4>
          ${points.length ? `<ul>${points.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : `<p>暂无核心卖点说明。</p>`}
        </section>
        <section class="detail-module">
          <h4>适合人群</h4>
          <p>${escapeHtml(product.targetStudents || "暂无适合人群说明。")}</p>
        </section>
        <section class="detail-module">
          <h4>资料目录</h4>
          ${outline.length ? `<ol>${outline.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>` : `<p>暂无资料目录说明。</p>`}
        </section>
        <section class="detail-module">
          <h4>服务说明</h4>
          ${services.length ? `<ul>${services.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : `<p>暂无服务说明。</p>`}
        </section>
        <section class="detail-module">
          <h4>常见问题</h4>
          ${
            faqs.length
              ? faqs
                  .map(
                    (item) => `
                      <div class="faq-item">
                        <strong>${escapeHtml(item.question || "问题")}</strong>
                        <p>${escapeHtml(item.answer || "暂无答案。")}</p>
                      </div>
                    `,
                  )
                  .join("")
              : `<p>暂无常见问题。</p>`
          }
        </section>
      </div>
      <section class="detail-module">
        <h4>资料预览</h4>
        <div class="asset-grid">${buildAssetGrid(assets) || `<p class="user-meta">暂无图片。</p>`}</div>
      </section>
    </article>
  `;
}

function renderStudentMaterials() {
  if (!appData.products.length) {
    studentMaterialPanel.innerHTML = `<p class="user-meta">当前学校专业还没有通过审核的资料卡片。</p>`;
    return;
  }
  if (!selectedProductId || !appData.products.some((item) => String(item.id) === String(selectedProductId))) {
    selectedProductId = String(appData.products[0].id);
  }
  studentMaterialPanel.innerHTML = `
    <div class="manage-products-shell">
      <div class="editor-pane-head">
        <div>
          <p class="eyebrow">Material Catalog</p>
          <h3>复试资料卡片</h3>
        </div>
        <p class="manage-panel-note">这里只展示已通过审核的资料卡片，购买和查看订单都直接在卡片上完成。</p>
      </div>
      <div class="manage-product-grid student-material-grid">
        ${appData.products.map((product) => buildStudentMaterialCard(product, String(product.id) === String(selectedProductId))).join("")}
      </div>
    </div>
  `;
}

function renderAgentAssetList(productId) {
  const assets = productAssetsCache.get(String(productId)) || [];
  const product = getManageProductById(productId);
  const coverAssetId = String(product?.coverAssetId || "");
  if (!manageAssetList) return;
  manageAssetList.innerHTML = assets.length
    ? assets
        .map(
          (asset) => `
            <article class="asset-admin-item">
              <img src="${asset.assetUrl}" alt="${escapeHtml(asset.title)}" />
              <div>
                <strong>${escapeHtml(asset.title)}</strong>
                <p class="user-meta">${asset.assetType === "paid" ? "已购可见图" : "预览图"}${String(asset.id) === coverAssetId ? " · 当前封面" : ""}</p>
              </div>
              <div class="asset-admin-actions">
                ${asset.assetType === "preview" ? (String(asset.id) === coverAssetId ? `<span class="badge category-badge">当前封面</span>` : `<button class="ghost-btn set-cover-asset-btn" type="button" data-asset-id="${asset.id}">设为封面</button>`) : ""}
                <button class="ghost-btn delete-asset-btn" type="button" data-asset-id="${asset.id}">删除</button>
              </div>
            </article>
          `,
        )
        .join("")
    : `<p class="user-meta">当前还没有上传图片。</p>`;
}

function resolveAgentReviewHint(product) {
  if (product.status === "pending_review") return "资料已提交审核，等待管理员处理";
  if (product.status === "approved") return "资料已审核通过，学生端可见";
  if (product.status === "rejected") return product.reviewComment ? `已驳回：${product.reviewComment}` : "资料已驳回，请修改后重新提交";
  if (product.status === "archived") return "资料已归档，学生端不可见";
  return "当前为草稿，可继续编辑后提交审核";
}

function buildManagementProductCard(product) {
  const roleTag = `${product.schoolName} · ${product.majorName} ${product.majorCode}`;
  const uploader = product.uploaderName || product.uploaderUsername || "待认领";
  const reviewer = product.reviewerName || product.reviewerUsername || "暂无";
  const statusLabel = productReviewStatusLabel(product.status);
  const statusClass = productReviewStatusClass(product.status);
  return `
    <article class="manage-product-card ${String(product.id) === String(selectedProductId) ? "selected" : ""}">
      <div class="manage-product-cover">
        ${product.coverUrl ? `<img src="${product.coverUrl}" alt="${escapeHtml(product.title)}" />` : `<div class="material-cover-placeholder">复试资料</div>`}
      </div>
      <div class="manage-product-body">
        <div class="user-item-head">
          <strong>${escapeHtml(product.title)}</strong>
          <span class="badge category-badge ${statusClass}">${escapeHtml(statusLabel)}</span>
        </div>
        <p class="user-meta">${escapeHtml(roleTag)}</p>
        <p class="material-subtitle">${escapeHtml(product.subtitle || product.description || "")}</p>
        <p class="material-supporting-note">适宜人群：${escapeHtml(trimPreviewText(product.targetStudents || "当前学校专业考生"))}</p>
        <p class="material-supporting-note">${escapeHtml(buildAssetSummary(product))}</p>
        <div class="manage-product-meta">
          <span>${formatCurrency(product.price)}</span>
          <span>${escapeHtml(currentUser.role === "admin" ? `上传代理：${uploader}` : resolveAgentReviewHint(product))}</span>
          ${currentUser.role === "admin" ? `<span>提交时间：${escapeHtml(formatOrderTime(product.submittedAt))}</span>` : ""}
          ${currentUser.role === "admin" ? `<span>审核人：${escapeHtml(reviewer)}</span>` : ""}
        </div>
        ${product.reviewComment ? `<div class="manage-review-inline ${statusClass}">${escapeHtml(product.reviewComment)}</div>` : ""}
      <div class="manage-product-actions">
          <button class="secondary-btn manage-edit-btn" type="button" data-product-id="${product.id}">编辑资料</button>
          ${currentUser.role === "agent" && product.status !== "pending_review" ? `<button class="secondary-btn manage-submit-btn" type="button" data-product-id="${product.id}">提交审核</button>` : ""}
          <button class="ghost-btn manage-assets-btn" type="button" data-product-id="${product.id}">管理图片</button>
          ${currentUser.role === "admin" && product.status === "rejected" ? `<button class="ghost-btn manage-delete-btn" type="button" data-product-id="${product.id}">删除资料</button>` : ""}
          ${currentUser.role === "agent" && product.status !== "archived" ? `<button class="ghost-btn manage-archive-btn" type="button" data-product-id="${product.id}">归档资料</button>` : ""}
          ${currentUser.role === "agent" ? `<button class="ghost-btn manage-delete-btn" type="button" data-product-id="${product.id}">删除资料</button>` : ""}
        </div>
      </div>
    </article>
  `;
}

function renderManagementMaterials() {
  const products = [...(currentUser.role === "admin" ? appData.adminProducts : appData.products)];
  if (currentUser.role === "admin") {
    const priority = {
      pending_review: 0,
      rejected: 1,
      draft: 2,
      approved: 3,
      archived: 4,
    };
    products.sort((a, b) => {
      const score = (priority[a.status] ?? 99) - (priority[b.status] ?? 99);
      if (score !== 0) return score;
      return String(a.title || "").localeCompare(String(b.title || ""), "zh-CN");
    });
  }
  if (!managementMaterialPanel) return;
  managementMaterialPanel.hidden = false;
  const createAction =
    currentUser.role === "agent"
      ? `<button class="primary-btn manage-create-btn" type="button">新增资料</button>`
      : `<div class="manage-panel-note">管理员在这里查看代理上传情况并完成审核。</div>`;
  managementMaterialPanel.innerHTML = `
    <div class="manage-products-shell">
      <div class="editor-pane-head">
        <div>
          <p class="eyebrow">${currentUser.role === "admin" ? "Product Workspace" : "Agent Workspace"}</p>
          <h3>${currentUser.role === "admin" ? "商品卡片管理" : "资料卡片管理"}</h3>
        </div>
        ${createAction}
      </div>
      <div class="manage-product-grid">
        ${
          products.length
            ? products.map((product) => buildManagementProductCard(product)).join("")
            : `<div class="tip-item"><span>${currentUser.role === "agent" ? "当前还没有资料卡片，先新建一条并提交审核。" : "当前还没有代理上传资料。"}</span></div>`
        }
      </div>
    </div>
  `;
}

function renderMaterials() {
  if (currentUser.role === "student") {
    studentMaterialPanel.hidden = false;
    managementMaterialPanel.hidden = true;
    renderStudentMaterials();
    return;
  }

  if (currentUser.role === "agent" || currentUser.role === "admin") {
    studentMaterialPanel.hidden = true;
    renderManagementMaterials();
    return;
  }

  studentMaterialPanel.hidden = false;
  managementMaterialPanel.hidden = true;
  studentMaterialPanel.innerHTML = `
    <div class="tip-item">
      <span>管理员不在这里直接维护商品，请切换到“学校专业与商品”页统一管理目录与资料包。</span>
    </div>
  `;
}

function formatOrderTime(value) {
  if (!value) return "未记录";
  return new Date(value).toLocaleString("zh-CN", { hour12: false });
}

function describeOrderStage(order) {
  if (order.status === "pending_payment") return "订单已创建，待学生完成支付。";
  if (order.status === "paid_pending_agent") return "支付已成功，当前等待代理确认后解锁资料。";
  if (order.status === "unlocked") return "订单已完成，资料已向学生解锁。";
  if (order.status === "closed") return "订单已关闭。";
  if (order.status === "refunded") return "订单已退款。";
  return "订单状态更新中。";
}

function buildOrderActions(order) {
  if (currentUser.role === "student") {
    if (order.status === "pending_payment") {
      return `<div class="question-item-actions order-card-actions"><button class="primary-btn pay-order-btn" type="button" data-order-id="${order.id}">立即支付</button></div>`;
    }
    if (order.status === "paid_pending_agent") {
      return `<div class="question-item-actions order-card-actions"><button class="secondary-btn" type="button" disabled>等待代理确认</button></div>`;
    }
    if (order.status === "unlocked") {
      return `<div class="question-item-actions order-card-actions"><button class="secondary-btn" type="button" disabled>已解锁</button></div>`;
    }
    return "";
  }
  const actions = [];
  const viewLabel = "查看资料包";
  actions.push(
    `<button class="secondary-btn view-order-product-btn" type="button" data-product-id="${order.productId}" data-order-id="${order.id}">${viewLabel}</button>`,
  );

  if (currentUser.role === "agent" && order.status === "paid_pending_agent") {
    actions.unshift(`<button class="primary-btn confirm-order-btn" type="button" data-order-id="${order.id}">确认解锁</button>`);
  }

  return `<div class="question-item-actions order-card-actions">${actions.join("")}</div>`;
}

function buildStudentOrderCard(order, selected) {
  const product = getProductById(order.productId) || {};
  const highlights = normalizeList(product.sellingPoints).slice(0, 2);
  return `
    <article class="material-list-card order-item student-order-card ${selected ? "selected" : ""}" data-order-id="${order.id}">
      <button class="material-card-trigger student-order-trigger" type="button" data-order-id="${order.id}">
        <div class="material-card-cover">
          ${
            product.coverUrl
              ? `<img src="${product.coverUrl}" alt="${escapeHtml(order.productTitle || product.title || "复试资料")}" />`
              : `<div class="material-cover-placeholder">复试资料</div>`
          }
        </div>
        <div class="material-card-body">
          <div class="user-item-head">
            <strong>${escapeHtml(order.productTitle || product.title || "资料商品")}</strong>
            <span class="badge category-badge">${escapeHtml(orderStatusLabel(order.status))}</span>
          </div>
          <p class="user-meta">${escapeHtml(order.schoolName || product.schoolName || "")} · ${escapeHtml(order.majorName || product.majorName || "")} ${escapeHtml(order.majorCode || product.majorCode || "")}</p>
          <p class="material-subtitle">${escapeHtml(product.subtitle || product.description || "查看当前资料的购买状态与解锁进度。")}</p>
          <div class="material-mini-points">
            ${highlights.length ? highlights.map((point) => `<span>${escapeHtml(point)}</span>`).join("") : `<span>${escapeHtml(describeOrderStage(order))}</span>`}
          </div>
          <div class="student-order-meta-row">
            <span>订单号：${escapeHtml(order.orderNo || "")}</span>
            <span>${formatCurrency(order.amount)}</span>
          </div>
        </div>
      </button>
      <div class="student-order-card-bottom">
        <p class="user-meta order-context-note">${escapeHtml(describeOrderStage(order))}</p>
        <div class="student-order-facts">
          <span>创建：${escapeHtml(formatOrderTime(order.createdAt))}</span>
          <span>支付：${escapeHtml(formatOrderTime(order.paidAt))}</span>
          <span>解锁：${escapeHtml(formatOrderTime(order.unlockedAt))}</span>
        </div>
        ${buildOrderActions(order)}
      </div>
    </article>
  `;
}

function renderOrders() {
  const rows = appData.orders || [];
  if (!rows.length) {
    selectedOrderId = null;
    syncRouteState();
  }
  let summaryCards = [];
  if (currentUser.role === "student") {
    summaryCards = [
      { label: "订单数", value: `${rows.length} 单` },
      { label: "已解锁", value: `${rows.filter((item) => item.status === "unlocked").length} 单` },
      { label: "待支付", value: `${rows.filter((item) => item.status === "pending_payment").length} 单` },
    ];
  } else if (currentUser.role === "agent") {
    summaryCards = [
      { label: "订单数", value: `${rows.length} 单` },
      { label: "待确认", value: `${rows.filter((item) => item.status === "paid_pending_agent").length} 单` },
      { label: "已解锁", value: `${rows.filter((item) => item.status === "unlocked").length} 单` },
      { label: "成交金额", value: formatCurrency(appData.agentSummary?.paidAmount || 0) },
    ];
  } else {
    summaryCards = [
      { label: "订单数", value: `${rows.length} 单` },
      { label: "待确认", value: `${rows.filter((item) => item.status === "paid_pending_agent").length} 单` },
      { label: "已解锁", value: `${rows.filter((item) => item.status === "unlocked").length} 单` },
      { label: "成交金额", value: formatCurrency(rows.filter((item) => ["paid_pending_agent", "unlocked"].includes(item.status)).reduce((sum, item) => sum + Number(item.amount || 0), 0)) },
    ];
  }

  ordersSummary.innerHTML = summaryCards
    .map(
      (card) => `
        <article class="stat-card">
          <p class="stat-label">${escapeHtml(card.label)}</p>
          <p class="stat-value">${escapeHtml(card.value)}</p>
        </article>
      `,
    )
    .join("");

  if (selectedOrderId && !rows.some((item) => String(item.id) === String(selectedOrderId))) {
    selectedOrderId = null;
  }
  if (!selectedOrderId && rows[0]) {
    selectedOrderId = String(rows[0].id);
  }

  if (currentUser.role === "student") {
    orderList.innerHTML = rows.length
      ? `
          <div class="student-order-list-shell">
            <div class="list-column-head">
              <div>
                <p class="eyebrow">My Orders</p>
                <h3>资料订单列表</h3>
              </div>
              <p class="panel-note">这里保留资料关键信息和订单动作，不再重复展示整页商品详情。</p>
            </div>
            <div class="material-list-stack student-order-list-stack">
              ${rows.map((order) => buildStudentOrderCard(order, String(order.id) === String(selectedOrderId))).join("")}
            </div>
          </div>
        `
      : `
          <div class="student-order-empty">
            <p class="eyebrow">No Orders</p>
            <h3>当前还没有资料订单</h3>
            <p class="user-meta">先去资料中心查看资料详情，再创建订单并完成支付。</p>
            <div class="access-gate-actions">
              <button class="primary-btn" data-jump-view="materialsView" type="button">去资料中心</button>
            </div>
          </div>
        `;
    return;
  }

  orderList.innerHTML = rows.length
    ? rows
        .map((order) => {
          const isSelected = String(order.id) === String(selectedOrderId);
          return `
            <article class="user-item order-item ${isSelected ? "selected" : ""}" data-order-id="${order.id}">
              <div class="user-item-head">
                <strong>${escapeHtml(order.productTitle || "")}</strong>
                <span class="badge category-badge">${escapeHtml(orderStatusLabel(order.status))}</span>
              </div>
              <p class="user-meta">订单号：${escapeHtml(order.orderNo || "")}</p>
              <p class="user-meta">专业：${escapeHtml(order.schoolName || "")} · ${escapeHtml(order.majorName || "")} ${escapeHtml(order.majorCode || "")}</p>
              ${order.studentName ? `<p class="user-meta">学生：${escapeHtml(order.studentName)} · ${escapeHtml(order.studentPhone || "")}</p>` : ""}
              ${order.agentName && currentUser.role === "admin" ? `<p class="user-meta">代理：${escapeHtml(order.agentName)}</p>` : ""}
              <div class="password-row">
                <span class="stat-label">金额：${formatCurrency(order.amount)}</span>
                <span class="stat-label">创建时间：${new Date(order.createdAt).toLocaleString("zh-CN", { hour12: false })}</span>
              </div>
              <p class="user-meta order-context-note">${escapeHtml(describeOrderStage(order))}</p>
              <div class="password-row">
                <span class="stat-label">支付时间：${escapeHtml(formatOrderTime(order.paidAt))}</span>
                <span class="stat-label">解锁时间：${escapeHtml(formatOrderTime(order.unlockedAt))}</span>
              </div>
              ${buildOrderActions(order)}
            </article>
          `;
        })
        .join("")
    : `
        <div class="tip-item">
          <span>${currentUser.role === "student" ? "当前还没有订单，先去资料中心挑选并购买复试资料。" : "当前没有订单记录。"}</span>
          ${currentUser.role === "student" ? `<button class="primary-btn" data-jump-view="materialsView" type="button">去资料中心</button>` : ""}
        </div>
      `;
}

function renderCatalog() {
  if (currentUser.role !== "admin") return;
  if (selectedProductId && appData.adminProducts.some((product) => String(product.id) === String(selectedProductId))) {
    editingCatalogProductId = Number(selectedProductId);
  }
  fillSchoolMajorSelects();
  const productOptions = appData.adminProducts
    .map((product) => `<option value="${product.id}">${product.title}</option>`)
    .join("");
  const productAssetProductSelect = document.querySelector("#productAssetProductSelect");
  if (productAssetProductSelect) {
    productAssetProductSelect.innerHTML = productOptions;
  }
  if (productEditSelect) {
    productEditSelect.innerHTML = [`<option value="">新增资料商品</option>`, ...appData.adminProducts.map((product) => `<option value="${product.id}">${product.title}</option>`)].join("");
    if (editingCatalogProductId) {
      productEditSelect.value = String(editingCatalogProductId);
    }
  }

  catalogSummaryList.innerHTML = [
    ...appData.schools.map(
      (school) => `
        <article class="question-item">
          <strong>${escapeHtml(school.name)}</strong>
          <p class="user-meta">简称：${escapeHtml(school.shortName || "未设置")}</p>
        </article>
      `,
    ),
    ...appData.majors.map(
      (major) => `
        <article class="question-item">
          <div class="user-item-head">
            <strong>${escapeHtml(major.schoolName)} · ${escapeHtml(major.name)}</strong>
            <span class="badge ${major.isEnabled ? "status-approved" : "status-archived"}">${major.isEnabled ? "已激活" : "已停用"}</span>
          </div>
          <p class="user-meta">专业代码：${escapeHtml(major.code)}</p>
          <p class="user-meta">当前代理：${escapeHtml(major.agentFullName || major.agentUsername || "未分配")}</p>
          <div class="question-item-actions">
            <button class="secondary-btn toggle-major-status-btn" type="button" data-major-id="${major.id}" data-enabled="${major.isEnabled ? "1" : "0"}">
              ${major.isEnabled ? "停用专业" : "激活专业"}
            </button>
          </div>
        </article>
      `,
    ),
    ...appData.adminProducts.map((product) => `<article class="question-item"><strong>${escapeHtml(product.title)}</strong><p class="user-meta">${escapeHtml(product.schoolName)} · ${escapeHtml(product.majorName)} ${escapeHtml(product.majorCode)} · ${formatCurrency(product.price)}</p><p class="user-meta">${escapeHtml(product.subtitle || product.description || "")}</p></article>`),
  ].join("");
  if (editingCatalogProductId) {
    hydrateCatalogProductForm(editingCatalogProductId);
  }
}

function renderUsers() {
  if (currentUser.role === "agent") {
    const createForm = document.querySelector("#createUserForm");
    if (createForm) createForm.hidden = true;
    const filters = ["#userSchoolFilterField", "#userMajorFilterField", "#userRoleFilterField", "#userStatusFilterField"];
    filters.forEach((selector) => {
      const node = document.querySelector(selector);
      if (node) node.hidden = true;
    });
    userList.innerHTML = appData.agentStudents.length
      ? appData.agentStudents
          .map(
            (student) => `
              <article class="user-item">
                <div class="user-item-head">
                  <strong>${escapeHtml(student.fullName || student.username)}</strong>
                  <span class="badge category-badge">学生</span>
                </div>
                <p class="user-meta">账号：${escapeHtml(student.username || "")}</p>
              </article>
            `,
          )
          .join("")
      : `<p class="user-meta">当前专业下还没有学生账号。</p>`;
    return;
  }
  if (currentUser.role !== "admin") return;
  const createForm = document.querySelector("#createUserForm");
  if (createForm) createForm.hidden = false;
  ["#userSchoolFilterField", "#userMajorFilterField", "#userRoleFilterField", "#userStatusFilterField"].forEach((selector) => {
    const node = document.querySelector(selector);
    if (node) node.hidden = false;
  });
  fillSchoolMajorSelects();
  const schoolId = document.querySelector("#userFilterSchool")?.value || "";
  const majorId = document.querySelector("#userFilterMajor")?.value || "";
  const role = document.querySelector("#userFilterRole")?.value || "";
  const status = document.querySelector("#userFilterStatus")?.value || "";
  const filteredUsers = appData.users.filter((user) => {
    if (schoolId && String(user.schoolId || "") !== String(schoolId)) return false;
    if (majorId && String(user.majorId || "") !== String(majorId)) return false;
    if (role && user.role !== role) return false;
    if (status && user.accountStatus !== status) return false;
    return true;
  });
  const grouped = new Map();
  filteredUsers.forEach((user) => {
    const key = `${user.schoolName || "未绑定学校"}::${user.majorName || "未绑定专业"}::${user.majorCode || ""}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        schoolName: user.schoolName || "未绑定学校",
        majorName: user.majorName || "未绑定专业",
        majorCode: user.majorCode || "",
        users: [],
      });
    }
    grouped.get(key).users.push(user);
  });
  userList.innerHTML = filteredUsers.length
    ? [...grouped.values()]
        .map(
          (group) => `
            <section class="question-item">
              <div class="user-item-head">
                <strong>${escapeHtml(group.schoolName)} · ${escapeHtml(group.majorName)} ${escapeHtml(group.majorCode)}</strong>
                <span class="badge category-badge">${group.users.length} 人</span>
              </div>
              <div class="user-list top-gap">
                ${group.users
                  .map(
                    (user) => `
                      <article class="user-item">
                        <div class="user-item-head">
                          <strong>${escapeHtml(user.fullName || user.username)}</strong>
                          <div class="question-item-actions">
                            <span class="badge category-badge">${escapeHtml(roleLabel(user.role))}</span>
                            <span class="badge ${accountStatusClass(user.accountStatus)}">${escapeHtml(accountStatusLabel(user.accountStatus))}</span>
                          </div>
                        </div>
                        <p class="user-meta">账号：${escapeHtml(user.username)} · 手机：${escapeHtml(user.phone || "")}</p>
                        <p class="user-meta">创建时间：${escapeHtml(new Date(user.createdAt).toLocaleString("zh-CN", { hour12: false }))}</p>
                        ${user.reviewNote ? `<p class="user-meta">审核备注：${escapeHtml(user.reviewNote)}</p>` : ""}
                        <div class="password-row">
                          <select class="role-select" data-user-id="${user.id}">
                            <option value="student" ${user.role === "student" ? "selected" : ""}>学生</option>
                            <option value="agent" ${user.role === "agent" ? "selected" : ""}>学校代理人</option>
                            <option value="admin" ${user.role === "admin" ? "selected" : ""}>管理员</option>
                          </select>
                          <select class="status-select" data-user-id="${user.id}">
                            <option value="active" ${user.accountStatus === "active" ? "selected" : ""}>正常</option>
                            <option value="pending_review" ${user.accountStatus === "pending_review" ? "selected" : ""}>待审核</option>
                            <option value="disabled" ${user.accountStatus === "disabled" ? "selected" : ""}>停用</option>
                          </select>
                          <button class="ghost-btn delete-user-btn" type="button" data-user-id="${user.id}" data-username="${escapeHtml(user.username)}">删除用户</button>
                        </div>
                        <div class="password-row">
                          <input class="review-note-input" type="text" value="${escapeHtml(user.reviewNote || "")}" placeholder="审核备注 / 驳回原因" />
                          <button class="secondary-btn save-status-btn" type="button" data-user-id="${user.id}">保存状态</button>
                        </div>
                        <div class="password-row">
                          <input class="reset-password-input" type="password" placeholder="输入新密码后重置" />
                          <button class="secondary-btn reset-password-btn" type="button" data-user-id="${user.id}">重置密码</button>
                        </div>
                      </article>
                    `,
                  )
                  .join("")}
              </div>
            </section>
          `,
        )
        .join("")
    : `<p class="user-meta">暂无匹配用户。</p>`;
}

function renderQuestionAdminList(questions) {
  questionList.innerHTML = questions.length
    ? questions
        .map(
          (item) => `
            <article
              class="question-item"
              data-id="${escapeHtml(item.id)}"
              data-school-id="${escapeHtml(item.schoolId)}"
              data-major-id="${escapeHtml(item.majorId)}"
              data-stage-id="${escapeHtml(item.stageId)}"
              data-category="${escapeHtml(item.category)}"
              data-question="${escapeHtml(item.question)}"
              data-subtitle="${escapeHtml(item.subtitle)}"
              data-answer="${escapeHtml(item.answer)}"
            >
              <div class="user-item-head">
                <div class="question-item-actions">
                  <span class="badge category-badge">${escapeHtml(item.schoolName || "")}</span>
                  <span class="badge category-badge">${escapeHtml(item.majorName || "")} ${escapeHtml(item.majorCode || "")}</span>
                  <span class="badge category-badge">${escapeHtml(item.stageTitle)}</span>
                  <span class="badge stage-badge">${escapeHtml(item.category)}</span>
                </div>
              </div>
              <h4>${escapeHtml(item.question)}</h4>
              <p class="user-meta">${escapeHtml(item.subtitle)}</p>
              <p class="user-meta">${escapeHtml(item.answer.slice(0, 120))}${item.answer.length > 120 ? "..." : ""}</p>
              <div class="question-item-actions">
                <button class="secondary-btn edit-question-btn" type="button">编辑</button>
                <button class="ghost-btn delete-question-btn" type="button">删除</button>
              </div>
            </article>
          `,
        )
        .join("")
    : `<p class="user-meta">没有匹配的题目。</p>`;
}

function getTeacherInput(record) {
  return (record.teacherInput || "").trim();
}

function gatherIssues(record) {
  const detected = new Set(record.issues || []);
  const combinedNotes = getTeacherInput(record);
  noteKeywordRules.forEach((rule) => {
    if (rule.keywords.some((keyword) => combinedNotes.includes(keyword))) {
      detected.add(rule.issue);
    }
  });
  if (record.score <= 2 && record.verdict === "危险") {
    detected.add("应变较弱");
  }
  return [...detected];
}

function getStageGuidance(stageId) {
  if (stageId === "english") {
    return {
      weakness: "当前英语题主要问题集中在表达稳定性、句式组织和回答展开度。",
      suggestion: "英语回答优先固定成三段结构：先结论，再补经历，最后收束到报考动机或成长。",
    };
  }
  if (stageId === "professional") {
    return {
      weakness: "当前专业课答题更像零散回忆，定义、原理、对比和例子之间还没有形成稳定结构。",
      suggestion: "专业课统一按“先定义、再原理、再区别、最后举例”作答，确保一追问也能接住。",
    };
  }
  if (stageId === "project") {
    return {
      weakness: "当前项目题的问题主要在项目叙述不够工程化，个人贡献和技术判断还需要说得更实。",
      suggestion: "项目题固定成“做什么、为什么这么做、你负责什么、效果如何、还能怎么优化”五句框架。",
    };
  }
  return {
    weakness: "当前随机问答的问题主要在观点组织和临场延展，容易出现有想法但说不成体系。",
    suggestion: "随机题建议按“观点、原因、例子、态度”四步回答，避免一上来就空泛表态。",
  };
}

function dedupeSentences(items) {
  const seen = new Set();
  return items.filter(Boolean).map((item) => item.trim()).filter((item) => {
    if (!item || seen.has(item)) return false;
    seen.add(item);
    return true;
  });
}

function buildAiFeedback(stageId, _question, record) {
  const issues = gatherIssues(record);
  const stageGuide = getStageGuidance(stageId);
  const teacherInput = getTeacherInput(record);
  const weaknessParts = [];
  const suggestionParts = [];

  if (record.score <= 2 || record.verdict === "危险") {
    weaknessParts.push("这道题已经暴露出明显失分风险，回答稳定性和追问承接能力都不够。");
    suggestionParts.push("考前不要再追求扩展，先把这类题练到能稳定答满核心三点。");
  } else if (record.score === 3) {
    weaknessParts.push("这道题基础还能答，但上限不高，老师一追问就容易出现深度不足。");
  } else {
    weaknessParts.push("这道题整体可用，但仍有继续压缩表达、提升完成度的空间。");
  }

  if (issues.length) {
    weaknessParts.push(`从你的记录看，主要短板集中在：${issues.join("、")}。`);
    issues.slice(0, 3).forEach((issue) => {
      suggestionParts.push(issueSolutions[issue] || `建议针对“${issue}”单独做高频模拟。`);
    });
  } else if (teacherInput) {
    weaknessParts.push(stageGuide.weakness);
    suggestionParts.push(stageGuide.suggestion);
  }

  if (teacherInput) {
    weaknessParts.push(`结合老师输入，这道题的现场观察为：${teacherInput}`);
    suggestionParts.push("建议优先围绕你指出的问题逐条修正，不要再分散补太多新内容。");
  }

  if (stageId === "professional" && record.score <= 3) {
    suggestionParts.push("专业课高频题建议今天就开始口述复盘，至少把定义和区别说顺。");
  }
  if (stageId === "project" && record.score <= 3) {
    suggestionParts.push("项目题重点补个人贡献和结果指标，不要只讲用了什么技术。");
  }
  if (stageId === "random" && record.score <= 3) {
    suggestionParts.push("随机题尽量先亮观点，再补一个具体例子，避免来回绕。");
  }

  return {
    weaknesses: dedupeSentences(weaknessParts).join(" "),
    suggestions: dedupeSentences(suggestionParts).join(" "),
  };
}

function resolveChatEndpoint(baseUrl) {
  const normalized = String(baseUrl || "").trim().replace(/\/+$/, "");
  if (!normalized) return "";
  if (normalized.endsWith("/chat/completions")) return normalized;
  if (normalized.endsWith("/v1")) return `${normalized}/chat/completions`;
  return `${normalized}/chat/completions`;
}

function parseAiJson(content) {
  try {
    return JSON.parse(content);
  } catch (_error) {
    const match = String(content || "").match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error("AI 返回内容不是合法 JSON。");
    }
    return JSON.parse(match[0]);
  }
}

async function requestAiReview({ stageId, question, record, teacherInput, config }) {
  const endpoint = resolveChatEndpoint(config.baseUrl);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.3,
      messages: [
        {
          role: "system",
          content:
            "你是复试老师的点评整理助手。根据老师输入提炼学生问题并给出解决建议。输出必须是 JSON，对象只允许 weaknesses 和 suggestions 两个字符串字段。",
        },
        {
          role: "user",
          content: [
            `题目阶段：${stageId}`,
            `题目类别：${question.category}`,
            `题目内容：${question.question}`,
            `评分：${record.score} / 5`,
            `表现判断：${record.verdict}`,
            `已勾选问题标签：${gatherIssues(record).join("、") || "无"}`,
            "老师原始输入：",
            teacherInput,
          ].join("\n"),
        },
      ],
    }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`接口返回 ${response.status}：${text.slice(0, 200)}`);
  }
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  const parsed = parseAiJson(content);
  return {
    weaknesses: parsed.weaknesses || "",
    suggestions: parsed.suggestions || "",
  };
}

function buildQuestionRecord(stageId, question) {
  return {
    questionId: question.id,
    score: 3,
    verdict: "中规中矩",
    issues: [],
    teacherInput: "",
    aiWeaknesses: "",
    aiSuggestions: "",
  };
}

function pickUniqueQuestions(pool, count, excludeIds = []) {
  const available = (pool || []).filter((item) => !excludeIds.includes(item.id));
  const shuffled = [...available].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

function ensureRecord(stageId, slotIndex) {
  if (!appState.stages[stageId][slotIndex]) {
    appState.stages[stageId][slotIndex] = buildQuestionRecord(stageId, questionBanks[stageId][0]);
  }
  return appState.stages[stageId][slotIndex];
}

function drawStage(stageId) {
  const stageConfig = stageConfigs.find((stage) => stage.id === stageId);
  const selected = pickUniqueQuestions(questionBanks[stageId], stageConfig?.count || 2);
  appState.stages[stageId] = selected.map((question) => buildQuestionRecord(stageId, question));
}

function drawSingleQuestion(stageId, slotIndex) {
  const currentStage = appState.stages[stageId] || [];
  const currentIds = currentStage.map((item, index) => (index === slotIndex ? null : item.questionId)).filter(Boolean);
  const [question] = pickUniqueQuestions(questionBanks[stageId], 1, currentIds);
  if (!question) return;
  currentStage[slotIndex] = buildQuestionRecord(stageId, question);
  appState.stages[stageId] = currentStage;
}

function drawAllQuestions() {
  stageConfigs.forEach((stage) => drawStage(stage.id));
}

function getQuestion(stageId, questionId) {
  return (questionBanks[stageId] || []).find((item) => item.id === questionId);
}

function ensureAllStagesReady() {
  stageConfigs.forEach((stage) => {
    if (!appState.stages[stage.id]) appState.stages[stage.id] = [];
    const validIds = new Set((questionBanks[stage.id] || []).map((item) => item.id));
    appState.stages[stage.id] = (appState.stages[stage.id] || []).filter((record) => validIds.has(record.questionId));
    if (!appState.stages[stage.id].length && (questionBanks[stage.id] || []).length) {
      drawStage(stage.id);
    }
  });
}

function fillInterviewControls() {
  document.querySelector("#candidateName").value = appState.profile.candidateName || currentUser.fullName || "";
  document.querySelector("#candidateSchool").value = appState.profile.candidateSchool || "";
  document.querySelector("#candidateMajor").value = appState.profile.candidateMajor || "";
  document.querySelector("#candidateTarget").value = appState.profile.candidateTarget || currentUser.majorName || "";
  document.querySelector("#weightEnglish").value = String(appState.meta.weights.english);
  document.querySelector("#weightProfessional").value = String(appState.meta.weights.professional);
  document.querySelector("#weightProject").value = String(appState.meta.weights.project);
  document.querySelector("#weightRandom").value = String(appState.meta.weights.random);
  aiBaseUrlInput.value = appState.meta.aiConfig.baseUrl || "";
  aiModelInput.value = appState.meta.aiConfig.model || "";
  aiApiKeyInput.value = appState.meta.aiConfig.apiKey || "";
  reportOutput.value = appState.report || "";
  updateAiConfigStatus();
}

function renderStages() {
  const stageTemplate = document.querySelector("#stageTemplate");
  const questionTemplate = document.querySelector("#questionTemplate");
  stagesRoot.innerHTML = "";

  stageConfigs.forEach((stage) => {
    if (!questionBanks[stage.id]?.length) return;
    const stageNode = stageTemplate.content.firstElementChild.cloneNode(true);
    stageNode.dataset.stageId = stage.id;
    stageNode.querySelector(".stage-index").textContent = stage.index;
    stageNode.querySelector("h3").textContent = stage.title;
    stageNode.querySelector(".stage-description").textContent = stage.description;
    const questionsGrid = stageNode.querySelector(".questions-grid");

    if (!appState.stages[stage.id]?.length) {
      drawStage(stage.id);
    }

    appState.stages[stage.id].forEach((record, slotIndex) => {
      const question = getQuestion(stage.id, record.questionId);
      if (!question) return;
      const questionNode = questionTemplate.content.firstElementChild.cloneNode(true);
      questionNode.dataset.stageId = stage.id;
      questionNode.dataset.slotIndex = String(slotIndex);
      questionNode.querySelector(".stage-badge").textContent = `Q${slotIndex + 1}`;
      questionNode.querySelector(".category-badge").textContent = question.category;
      questionNode.querySelector(".question-title").textContent = question.question;
      questionNode.querySelector(".question-subtitle").textContent = question.subtitle;
      questionNode.querySelector(".answer-content").textContent = question.answer;
      const speakButton = questionNode.querySelector(".speak-question-btn");
      const speechKey = `${stage.id}-${slotIndex}`;
      if (stage.id === "english") {
        speakButton.hidden = false;
        speakButton.textContent = activeSpeechKey === speechKey ? "停止朗读" : "朗读题目";
      }
      questionNode.querySelector(".score-input").value = String(record.score);
      questionNode.querySelector(".score-value").textContent = `${record.score} / 5`;
      questionNode.querySelector(".verdict-select").value = record.verdict;
      questionNode.querySelector(".teacher-input").value = record.teacherInput || "";
      questionNode.querySelector(".ai-weaknesses").value = record.aiWeaknesses || "";
      questionNode.querySelector(".ai-suggestions").value = record.aiSuggestions || "";

      if (activeAiRequestKey === speechKey) {
        const enrichButton = questionNode.querySelector(".ai-enrich-btn");
        enrichButton.textContent = "整理中...";
        enrichButton.disabled = true;
      }
      if (activeDictationKey === speechKey) {
        questionNode.querySelector(".voice-input-btn").textContent = "停止录音";
        questionNode.querySelector(".voice-status").textContent = "正在语音输入...";
      }

      const issueBox = questionNode.querySelector(".issue-tags");
      stage.issueTags.forEach((issue) => {
        const tag = document.createElement("label");
        tag.className = "issue-tag";
        tag.innerHTML = `
          <input type="checkbox" value="${issue}" ${record.issues.includes(issue) ? "checked" : ""} />
          <span>${issue}</span>
        `;
        issueBox.appendChild(tag);
      });
      questionsGrid.appendChild(questionNode);
    });

    stagesRoot.appendChild(stageNode);
  });
}

function computeWeightedScore() {
  const stageScores = {};
  let totalWeight = 0;
  stageConfigs.forEach((stage) => {
    const records = appState.stages[stage.id] || [];
    const average = records.length
      ? records.reduce((sum, record) => sum + Number(record.score || 0), 0) / records.length
      : 0;
    stageScores[stage.id] = average;
    totalWeight += Number(appState.meta.weights[stage.id] || 0);
  });

  const weightDivisor = totalWeight || 1;
  const normalizedScore = stageConfigs.reduce((sum, stage) => {
    const weight = Number(appState.meta.weights[stage.id] || 0);
    const stagePercentage = (stageScores[stage.id] / 5) * 100;
    return sum + (stagePercentage * weight) / weightDivisor;
  }, 0);
  return {
    score: normalizedScore,
    totalWeight,
  };
}

function updateInterviewStats() {
  const weighted = computeWeightedScore();
  weightTotal.textContent = String(weighted.totalWeight);
  weightedScore.textContent = `${weighted.score.toFixed(1)} / 100`;
  weightHint.textContent = weighted.totalWeight === 100 ? "当前权重正常" : `当前合计 ${weighted.totalWeight}，系统已自动归一化`;
}

function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function getCurrentElapsedMs() {
  const timer = appState.meta.timer;
  if (!timer.running || !timer.startedAt) return timer.elapsedMs || 0;
  return timer.elapsedMs + (Date.now() - timer.startedAt);
}

function syncTimerUI() {
  const elapsed = getCurrentElapsedMs();
  timerDisplay.textContent = formatDuration(elapsed);
  if (!appState.meta.timer.running) {
    timerStatus.textContent = elapsed ? "已暂停" : "未开始";
  } else {
    timerStatus.textContent = "进行中";
  }
  if (elapsed < TARGET_DURATION_MIN_MS) {
    timerGuide.textContent = "当前时长偏短，建议总时长控制在 15-20 分钟。";
  } else if (elapsed <= TARGET_DURATION_MAX_MS) {
    timerGuide.textContent = "当前时长合适，保持这个节奏即可。";
  } else {
    timerGuide.textContent = "当前已超过建议时长，后续回答注意收束。";
  }
}

function startTimer() {
  if (appState.meta.timer.running) return;
  appState.meta.timer.running = true;
  appState.meta.timer.startedAt = Date.now();
  timerInterval = window.setInterval(syncTimerUI, TIMER_INTERVAL_MS);
  syncTimerUI();
  saveState();
}

function pauseTimer() {
  if (!appState.meta.timer.running) return;
  appState.meta.timer.elapsedMs = getCurrentElapsedMs();
  appState.meta.timer.startedAt = null;
  appState.meta.timer.running = false;
  window.clearInterval(timerInterval);
  timerInterval = null;
  syncTimerUI();
  saveState();
}

function resetTimer() {
  appState.meta.timer.elapsedMs = 0;
  appState.meta.timer.startedAt = null;
  appState.meta.timer.running = false;
  window.clearInterval(timerInterval);
  timerInterval = null;
  syncTimerUI();
  saveState();
}

function summarizeIssues(allIssues) {
  const counts = allIssues.reduce((acc, issue) => {
    acc[issue] = (acc[issue] || 0) + 1;
    return acc;
  }, {});
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
}

function buildReport() {
  const date = new Date();
  const weighted = computeWeightedScore();
  const header = [
    `# ${currentUser.schoolName || "研究生复试"}模拟点评报告`,
    "",
    `- 生成时间：${date.toLocaleString("zh-CN", { hour12: false })}`,
    `- 当前账号：${currentUser.fullName || currentUser.username}`,
    `- 角色：${roleLabel(currentUser.role)}`,
    `- 报考学校：${currentUser.schoolName || appState.profile.candidateSchool || "未填写"}`,
    `- 报考专业：${currentUser.majorName || appState.profile.candidateTarget || "未填写"} ${currentUser.majorCode || ""}`.trim(),
    `- 模拟用时：${formatDuration(getCurrentElapsedMs())}`,
    `- 加权总分：${weighted.score.toFixed(1)} / 100`,
    "",
  ];

  const stageBlocks = [];
  const allIssues = [];
  stageConfigs.forEach((stage) => {
    const records = appState.stages[stage.id] || [];
    if (!records.length) return;
    const lines = [`## ${stage.title}`, ""];
    records.forEach((record, index) => {
      const question = getQuestion(stage.id, record.questionId);
      const issues = gatherIssues(record);
      allIssues.push(...issues);
      lines.push(`### Q${index + 1}. ${question?.question || "题目缺失"}`);
      lines.push(`- 评分：${record.score} / 5`);
      lines.push(`- 判断：${record.verdict}`);
      lines.push(`- 问题标签：${issues.length ? issues.join("、") : "暂无明显标签"}`);
      lines.push(`- 老师输入：${getTeacherInput(record) || "未记录"}`);
      lines.push(`- AI 生成问题：${record.aiWeaknesses || "未生成"}`);
      lines.push(`- AI 生成解决建议：${record.aiSuggestions || "未生成"}`);
      lines.push("");
    });
    stageBlocks.push(lines.join("\n"));
  });

  const issueSummary = summarizeIssues(allIssues);
  const conclusion = [
    "## 综合评价",
    "",
    `- 主要问题：${issueSummary.length ? issueSummary.join("、") : "当前未出现明显共性问题。"}`,
    `- 建议重点：${issueSummary.slice(0, 3).map((issue) => issueSolutions[issue]).filter(Boolean).join("；") || "继续保持答题结构和稳定性。"}`,
    "",
  ];

  return [...header, ...conclusion, ...stageBlocks].join("\n");
}

function renderInterviewHistory() {
  savedInterviewList.innerHTML = appData.interviews.length
    ? appData.interviews
        .map(
          (item) => `
            <article class="user-item">
              <div class="user-item-head">
                <strong>${escapeHtml(item.candidateName || "未命名模拟")}</strong>
                <span class="badge category-badge">${Number(item.weightedScore || 0).toFixed(1)} / 100</span>
              </div>
              <p class="user-meta">目标方向：${escapeHtml(item.candidateTarget || "未填写")}</p>
              <p class="user-meta">保存时间：${new Date(item.createdAt).toLocaleString("zh-CN", { hour12: false })}</p>
              <p class="user-meta">${escapeHtml(String(item.report || "").slice(0, 160))}${String(item.report || "").length > 160 ? "..." : ""}</p>
            </article>
          `,
        )
        .join("")
    : `<p class="user-meta">暂无已保存模拟记录。</p>`;
}

function updateAiConfigStatus() {
  const config = appState.meta.aiConfig || DEFAULT_AI_CONFIG;
  const ready = Boolean(config.baseUrl && config.apiKey && config.model);
  aiConfigStatus.textContent = ready ? "AI 配置已就绪" : "AI 配置未完成";
}

function renderQuestionBankView() {
  if (!["admin", "agent"].includes(currentUser.role)) return;
  if (currentView !== "questionBankView") return;
  const schoolField = document.querySelector("#questionSchoolFilterField");
  const majorField = document.querySelector("#questionMajorFilterField");
  if (schoolField) schoolField.hidden = currentUser.role === "agent";
  if (majorField) majorField.hidden = currentUser.role === "agent";
  refreshQuestionList().catch((error) => {
    questionList.innerHTML = `<p class="user-meta">${escapeHtml(error.message)}</p>`;
  });
}

async function refreshQuestionList() {
  if (!["admin", "agent"].includes(currentUser.role)) return;
  const params = new URLSearchParams();
  const schoolValue = document.querySelector("#questionFilterSchool")?.value;
  const majorValue = document.querySelector("#questionFilterMajor")?.value;
  const stageValue = document.querySelector("#questionFilterStage")?.value;
  const keywordValue = document.querySelector("#questionKeyword")?.value.trim();
  if (currentUser.role === "admin" && schoolValue) params.set("schoolId", schoolValue);
  if (currentUser.role === "admin" && majorValue) params.set("majorId", majorValue);
  if (stageValue) params.set("stageId", stageValue);
  if (keywordValue) params.set("keyword", keywordValue);
  const endpoint = currentUser.role === "admin" ? "/api/admin/questions" : "/api/agent/questions";
  const result = await apiFetch(`${endpoint}${params.toString() ? `?${params.toString()}` : ""}`);
  renderQuestionAdminList(result.questions || []);
}

function resetQuestionForm() {
  editingQuestionId = null;
  questionForm.reset();
  fillQuestionStageOptions();
  fillSchoolMajorSelects();
  document.querySelector("#questionManageTitle").textContent = "新增题目";
  document.querySelector("#cancelQuestionEditBtn").hidden = true;
  document.querySelector("#questionFormMessage").textContent = "";
}

function closeQuestionManageModal() {
  if (questionManageModal) questionManageModal.hidden = true;
  resetQuestionForm();
}

function openQuestionManageModal(questionItem = null) {
  if (!questionManageModal) return;
  resetQuestionForm();
  questionManageModal.hidden = false;
  if (currentUser.role === "agent") {
    document.querySelector("#questionSchoolField").hidden = true;
    document.querySelector("#questionMajorField").hidden = true;
  } else {
    document.querySelector("#questionSchoolField").hidden = false;
    document.querySelector("#questionMajorField").hidden = false;
  }
  if (!questionItem) return;
  editingQuestionId = questionItem.id;
  document.querySelector("#questionManageTitle").textContent = "编辑题目";
  if (questionSchool) {
    questionSchool.value = String(questionItem.schoolId || "");
    syncDependentMajorSelect(questionSchool, questionMajor);
  }
  if (questionMajor) {
    questionMajor.value = String(questionItem.majorId || "");
  }
  document.querySelector("#questionStage").value = questionItem.stageId;
  document.querySelector("#questionCategory").value = questionItem.category;
  document.querySelector("#questionText").value = questionItem.question;
  document.querySelector("#questionSubtitle").value = questionItem.subtitle;
  document.querySelector("#questionAnswer").value = questionItem.answer;
  document.querySelector("#cancelQuestionEditBtn").hidden = false;
}

function closeQuestionImportModal() {
  if (questionImportModal) questionImportModal.hidden = true;
  questionImportForm?.reset();
  document.querySelector("#questionImportMessage").textContent = "";
}

function openQuestionImportModal() {
  if (!questionImportModal) return;
  questionImportForm?.reset();
  fillQuestionStageOptions();
  fillSchoolMajorSelects();
  if (currentUser.role === "agent") {
    document.querySelector("#questionImportSchoolField").hidden = true;
    document.querySelector("#questionImportMajorField").hidden = true;
  } else {
    document.querySelector("#questionImportSchoolField").hidden = false;
    document.querySelector("#questionImportMajorField").hidden = false;
  }
  questionImportModal.hidden = false;
}

function getManageProductSource() {
  return currentUser.role === "admin" ? appData.adminProducts : appData.products;
}

function getManageProductById(productId) {
  return getManageProductSource().find((item) => String(item.id) === String(productId)) || null;
}

function closeMaterialPreviewModal() {
  if (materialPreviewModal) materialPreviewModal.hidden = true;
}

function openMaterialPreviewModal(productId) {
  const product = getManageProductById(productId);
  if (!product || !materialPreviewModal || !materialPreviewContent) return;
  selectedProductId = String(product.id);
  syncRouteState();
  materialPreviewContent.innerHTML = buildProductDetail(product, { role: currentUser.role, includeActions: false });
  materialPreviewModal.hidden = false;
}

function resetProductManageForm() {
  productManageForm?.reset();
  if (productManageMessage) productManageMessage.textContent = "";
  if (manageProductMetaInfo) manageProductMetaInfo.innerHTML = "";
  document.querySelector("#manageProductId").value = "";
}

function fillManageProductSchoolMajor(product = null) {
  const schoolSelect = document.querySelector("#manageProductSchool");
  const majorSelect = document.querySelector("#manageProductMajor");
  if (!schoolSelect || !majorSelect) return;
  schoolSelect.innerHTML = catalogState.schools.map((school) => `<option value="${school.id}">${school.name}</option>`).join("");
  const fallbackSchoolId = product?.schoolId || currentUser.agentAssignment?.schoolId || currentUser.schoolId;
  if (fallbackSchoolId) schoolSelect.value = String(fallbackSchoolId);
  syncDependentMajorSelect(schoolSelect, majorSelect);
  const fallbackMajorId = product?.majorId || currentUser.agentAssignment?.majorId || currentUser.majorId;
  if (fallbackMajorId) majorSelect.value = String(fallbackMajorId);
}

function buildManageProductMetaInfo(product) {
  if (!product) {
    const assignment = currentUser.agentAssignment;
    return `
      <div class="detail-status-strip">
        <span>状态：新建草稿</span>
        ${
          assignment
            ? `<span>归属：${escapeHtml(assignment.schoolName || "")} · ${escapeHtml(assignment.majorName || "")} ${escapeHtml(assignment.majorCode || "")}</span>`
            : ""
        }
      </div>
      ${
        currentUser.role === "agent"
          ? `<div class="manage-review-note"><strong>代理操作说明</strong><p>代理可以填写资料标题、价格、介绍、适宜人群、目录和服务说明，保存后由管理员审核，审核通过后学生端才会显示。</p></div>`
          : ""
      }
      <div class="manage-readonly-grid">
        <article class="manage-readonly-card">
          <span>资料名称</span>
          <strong>由代理填写标题</strong>
        </article>
        <article class="manage-readonly-card">
          <span>价格</span>
          <strong>由代理填写，等待管理员审核</strong>
        </article>
        <article class="manage-readonly-card">
          <span>封面与预览</span>
          <strong>创建卡片后通过管理图片上传</strong>
        </article>
        <article class="manage-readonly-card is-wide">
          <span>资料介绍</span>
          <p>代理可直接填写资料介绍、卖点和服务说明，管理员审核后对学生显示。</p>
        </article>
        <article class="manage-readonly-card is-wide">
          <span>适宜人群</span>
          <p>代理可填写适宜人群，用于管理员审核和学生端展示。</p>
        </article>
      </div>
    `;
  }
  const reviewer = product.reviewerName || product.reviewerUsername || "暂无";
  const uploader = product.uploaderName || product.uploaderUsername || "暂无";
  const statusClass = productReviewStatusClass(product.status);
  return `
    <div class="detail-status-strip">
      <span class="${statusClass}">当前状态：${escapeHtml(productReviewStatusLabel(product.status))}</span>
      <span>上传人：${escapeHtml(uploader)}</span>
      <span>提交时间：${escapeHtml(formatOrderTime(product.submittedAt))}</span>
      <span>通过时间：${escapeHtml(formatOrderTime(product.approvedAt))}</span>
      <span>驳回时间：${escapeHtml(formatOrderTime(product.rejectedAt))}</span>
      <span>审核人：${escapeHtml(reviewer)}</span>
    </div>
    <div class="manage-readonly-grid">
      <article class="manage-readonly-card">
        <span>资料名称</span>
        <strong>${escapeHtml(product.title || "未命名资料")}</strong>
      </article>
      <article class="manage-readonly-card">
        <span>价格</span>
        <strong>${escapeHtml(formatCurrency(product.price || 0))}</strong>
      </article>
      <article class="manage-readonly-card">
        <span>封面与预览</span>
        <strong>${escapeHtml(buildAssetSummary(product))}</strong>
      </article>
      <article class="manage-readonly-card is-wide">
        <span>资料介绍</span>
        <p>${escapeHtml(product.subtitle || product.description || "管理员暂未补充资料介绍")}</p>
      </article>
      <article class="manage-readonly-card is-wide">
        <span>适宜人群</span>
        <p>${escapeHtml(product.targetStudents || "管理员暂未补充适宜人群")}</p>
      </article>
    </div>
    ${
      product.reviewComment
        ? `<div class="manage-review-note ${statusClass}"><strong>最近审核备注</strong><p>${escapeHtml(product.reviewComment)}</p></div>`
        : ""
    }
    ${
      currentUser.role === "agent"
        ? `<div class="manage-review-note"><strong>代理操作说明</strong><p>代理可继续编辑资料标题、价格、介绍、适宜人群等内容。每次保存后会回到草稿状态，重新提交审核后学生端才会看到最新版本。</p></div>`
        : ""
    }
  `;
}

function closeProductManageModal() {
  if (productManageModal) productManageModal.hidden = true;
  resetProductManageForm();
}

function openProductManageModal(productId = null) {
  if (!productManageModal) return;
  const product = productId ? getManageProductById(productId) : null;
  resetProductManageForm();
  const isAdmin = currentUser.role === "admin";
  const isAgent = currentUser.role === "agent";
  if (manageSchoolMajorFields) manageSchoolMajorFields.hidden = currentUser.role !== "admin";
  if (manageProductStatusField) manageProductStatusField.hidden = !isAdmin;
  if (manageProductPriceField) manageProductPriceField.hidden = false;
  if (manageWechatEnabledField) manageWechatEnabledField.hidden = false;
  if (manageProductSubtitleField) manageProductSubtitleField.hidden = false;
  if (manageAdminOnlyMetaFields) manageAdminOnlyMetaFields.hidden = !isAdmin;
  if (manageProductDescriptionField) manageProductDescriptionField.hidden = false;
  if (manageSellingPointsField) manageSellingPointsField.hidden = false;
  if (manageTargetStudentsField) manageTargetStudentsField.hidden = false;
  if (manageMaterialOutlineField) manageMaterialOutlineField.hidden = false;
  if (manageServiceNotesField) manageServiceNotesField.hidden = false;
  if (manageFaqItemsField) manageFaqItemsField.hidden = false;
  fillManageProductSchoolMajor(product);
  if (product) {
    selectedProductId = String(product.id);
    syncRouteState();
    document.querySelector("#manageProductId").value = String(product.id);
    document.querySelector("#productManageTitle").textContent = "编辑资料";
    document.querySelector("#manageProductTitle").value = product.title || "";
    document.querySelector("#manageProductSubtitle").value = product.subtitle || "";
    document.querySelector("#manageProductPrice").value = String(product.price || 0);
    document.querySelector("#manageWechatEnabled").value = String(product.wechatEnabled === 0 ? 0 : 1);
    document.querySelector("#manageProductStatus").value = product.status || "draft";
    document.querySelector("#manageProductDescription").value = product.description || "";
    document.querySelector("#manageSellingPoints").value = listToTextarea(product.sellingPoints || []);
    document.querySelector("#manageTargetStudents").value = product.targetStudents || "";
    document.querySelector("#manageMaterialOutline").value = listToTextarea(product.materialOutline || []);
    document.querySelector("#manageServiceNotes").value = listToTextarea(product.serviceNotes || []);
    document.querySelector("#manageFaqItems").value = faqToTextarea(product.faqItems || []);
    document.querySelector("#manageReviewComment").value = product.reviewComment || "";
  } else {
    document.querySelector("#productManageTitle").textContent = "新增资料";
    document.querySelector("#manageProductStatus").value = "draft";
    document.querySelector("#manageWechatEnabled").value = "1";
    document.querySelector("#manageReviewComment").value = "";
  }
  if (manageProductMetaInfo) {
    manageProductMetaInfo.innerHTML = buildManageProductMetaInfo(product);
  }
  if (manageReviewCommentField) {
    manageReviewCommentField.hidden = !isAdmin;
    manageReviewCommentField.style.display = isAdmin ? "" : "none";
  }
  if (submitProductReviewBtn) submitProductReviewBtn.hidden = !isAgent || !product || product.status === "archived";
  if (deleteProductBtn) deleteProductBtn.hidden = !(product && (isAgent || (isAdmin && product.status === "rejected")));
  if (archiveProductBtn) archiveProductBtn.hidden = !isAgent || !product || product.status === "archived";
  if (openAssetManageFromProductBtn) {
    openAssetManageFromProductBtn.hidden = false;
    openAssetManageFromProductBtn.textContent = product ? "管理图片" : "创建后上传图片";
  }
  if (approveProductBtn) approveProductBtn.hidden = !isAdmin || !product || product.status === "approved" || product.status === "archived";
  if (rejectProductBtn) rejectProductBtn.hidden = !isAdmin || !product || product.status === "archived";
  if (saveProductBtn) saveProductBtn.textContent = isAgent ? (product ? "保存资料" : "创建资料") : "保存资料";
  productManageModal.hidden = false;
}

function closeAssetManageModal() {
  if (assetManageModal) assetManageModal.hidden = true;
  if (assetManageForm) assetManageForm.reset();
  if (assetManageMessage) assetManageMessage.textContent = "";
}

function openAssetManageModal(productId) {
  const product = getManageProductById(productId);
  if (!product || !assetManageModal) return;
  selectedProductId = String(product.id);
  syncRouteState();
  document.querySelector("#manageAssetProductId").value = String(product.id);
  document.querySelector("#assetManageTitle").textContent = `管理图片 · ${product.title}`;
  if (assetManageMessage) assetManageMessage.textContent = "";
  if (assetManageForm) assetManageForm.reset();
  document.querySelector("#manageAssetProductId").value = String(product.id);
  renderAgentAssetList(product.id);
  assetManageModal.hidden = false;
}

function resetCatalogProductForm() {
  editingCatalogProductId = null;
  selectedProductId = null;
  document.querySelector("#productForm")?.reset();
  document.querySelector("#productFormTitle").textContent = "新增资料商品";
  document.querySelector("#cancelProductEditBtn").hidden = true;
  document.querySelector("#productFormMessage").textContent = "";
  if (productEditSelect) {
    productEditSelect.value = "";
  }
  syncRouteState();
  fillSchoolMajorSelects();
}

function hydrateCatalogProductForm(productId) {
  const product = appData.adminProducts.find((item) => String(item.id) === String(productId));
  if (!product) {
    resetCatalogProductForm();
    return;
  }
  editingCatalogProductId = product.id;
  selectedProductId = String(product.id);
  syncRouteState();
  document.querySelector("#productFormTitle").textContent = "编辑资料商品";
  document.querySelector("#cancelProductEditBtn").hidden = false;
  document.querySelector("#productSchoolSelect").value = String(product.schoolId || "");
  syncDependentMajorSelect(document.querySelector("#productSchoolSelect"), document.querySelector("#productMajorSelect"));
  document.querySelector("#productMajorSelect").value = String(product.majorId || "");
  document.querySelector("#productTitleInput").value = product.title || "";
  document.querySelector("#productSubtitleInput").value = product.subtitle || "";
  document.querySelector("#productPriceInput").value = String(product.price || 0);
  document.querySelector("#productStatusInput").value = product.status || "draft";
  document.querySelector("#productDescriptionInput").value = product.description || "";
  document.querySelector("#productSellingPointsInput").value = listToTextarea(product.sellingPoints || []);
  document.querySelector("#productTargetStudentsInput").value = product.targetStudents || "";
  document.querySelector("#productMaterialOutlineInput").value = listToTextarea(product.materialOutline || []);
  document.querySelector("#productServiceNotesInput").value = listToTextarea(product.serviceNotes || []);
  document.querySelector("#productFaqItemsInput").value = faqToTextarea(product.faqItems || []);
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("文件读取失败。"));
    reader.readAsDataURL(file);
  });
}

async function refreshViewData(viewId = currentView) {
  if (viewId === "materialsView" || viewId === "ordersView" || viewId === "overviewView") {
    await refreshRoleData();
    render();
    return;
  }
  if ((viewId === "interviewView" || viewId === "reportView") && hasPurchasedInterviewAccess()) {
    await ensureQuestionDataAvailable();
    if (viewId === "reportView") {
      await refreshRoleData();
    }
    render();
    return;
  }
  if (viewId === "catalogView" && currentUser.role === "admin") {
    await refreshRoleData();
    render();
    return;
  }
  if (viewId === "usersView" && currentUser.role === "admin") {
    await refreshRoleData();
    render();
    return;
  }
  if (viewId === "usersView" && currentUser.role === "agent") {
    await refreshRoleData();
    render();
    return;
  }
  if (viewId === "questionBankView" && ["admin", "agent"].includes(currentUser.role)) {
    await loadQuestionData();
    ensureAllStagesReady();
    fillQuestionStageOptions();
    await refreshQuestionList();
    render();
  }
}

function render() {
  syncSelectedEntities();
  updateSessionUi();
  fillSchoolMajorSelects();
  fillQuestionStageOptions();
  fillInterviewControls();
  renderOverview();
  renderMaterials();
  renderOrders();
  renderCatalog();
  renderUsers();
  renderQuestionBankView();
  renderStages();
  renderInterviewHistory();
  updateInterviewStats();
  renderInterviewAccessState();
  syncTimerUI();
  if (!reportOutput.value) {
    reportOutput.value = buildReport();
  }
  setActiveView(currentView);
}

appNav.addEventListener("click", (event) => {
  const button = event.target.closest(".nav-link");
  if (!button) return;
  setActiveView(button.dataset.view);
});

document.addEventListener("click", (event) => {
  const jumpButton = event.target.closest("[data-jump-view]");
  if (jumpButton) {
    setActiveView(jumpButton.dataset.jumpView);
    return;
  }
});

window.addEventListener("popstate", () => {
  const routeState = readRouteState();
  selectedProductId = routeState.productId || null;
  selectedOrderId = routeState.orderId || null;
  currentView = routeState.viewId || getInitialView();
  render();
});

logoutBtn.addEventListener("click", clearAuthAndRedirect);

closePaymentModalBtn?.addEventListener("click", closePaymentModal);
refreshPaymentStatusBtn?.addEventListener("click", async () => {
  try {
    await refreshPaymentStatus(paymentState.orderId);
  } catch (_error) {
    // handled in refreshPaymentStatus
  }
});
copyPaymentCodeBtn?.addEventListener("click", async () => {
  if (!paymentState.codeUrl) return;
  try {
    await navigator.clipboard.writeText(paymentState.codeUrl);
    window.alert("支付链接已复制。");
  } catch (_error) {
    window.alert("复制失败，请手动扫码支付。");
  }
});
paymentModal?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLElement && event.target.dataset.closePayment === "true") {
    closePaymentModal();
  }
});
closeMaterialPreviewBtn?.addEventListener("click", closeMaterialPreviewModal);
materialPreviewModal?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLElement && event.target.dataset.closePreview === "true") {
    closeMaterialPreviewModal();
  }
});
closeProductManageBtn?.addEventListener("click", closeProductManageModal);
productManageModal?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLElement && event.target.dataset.closeManageProduct === "true") {
    closeProductManageModal();
  }
});
closeAssetManageBtn?.addEventListener("click", closeAssetManageModal);
assetManageModal?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLElement && event.target.dataset.closeManageAsset === "true") {
    closeAssetManageModal();
  }
});
closeOverviewDetailBtn?.addEventListener("click", closeOverviewDetailModal);
overviewDetailModal?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLElement && event.target.dataset.closeOverviewDetail === "true") {
    closeOverviewDetailModal();
  }
});

document.querySelector("#refreshMaterialsBtn")?.addEventListener("click", async () => {
  await refreshViewData("materialsView");
});

document.querySelector("#refreshOrdersBtn")?.addEventListener("click", async () => {
  await refreshViewData("ordersView");
});

document.querySelector("#refreshCatalogBtn")?.addEventListener("click", async () => {
  await refreshViewData("catalogView");
});

document.querySelector("#refreshUsersBtn")?.addEventListener("click", async () => {
  await refreshViewData("usersView");
});

document.querySelector("#refreshQuestionsBtn")?.addEventListener("click", async () => {
  await refreshViewData("questionBankView");
});

document.querySelector("#drawAllBtn")?.addEventListener("click", () => {
  drawAllQuestions();
  saveState();
  render();
});

document.querySelector("#generateReportBtn")?.addEventListener("click", () => {
  reportOutput.value = buildReport();
  saveState();
  setActiveView("reportView");
});

document.querySelector("#refreshReportBtn")?.addEventListener("click", () => {
  reportOutput.value = buildReport();
  saveState();
});

document.querySelector("#copyReportBtn")?.addEventListener("click", async () => {
  const text = buildReport();
  reportOutput.value = text;
  try {
    await navigator.clipboard.writeText(text);
  } catch (_error) {
    reportOutput.focus();
    reportOutput.select();
    document.execCommand("copy");
  }
});

document.querySelector("#downloadReportBtn")?.addEventListener("click", () => {
  const text = buildReport();
  reportOutput.value = text;
  const fileName = `${currentUser.schoolName || "复试"}-${currentUser.fullName || currentUser.username}-模拟报告.md`;
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
});

document.querySelector("#saveMockInterviewBtn")?.addEventListener("click", async () => {
  const report = buildReport();
  reportOutput.value = report;
  try {
    const result = await apiFetch("/api/mock/interviews", {
      method: "POST",
      body: JSON.stringify({
        profile: appState.profile,
        state: appState,
        timerMs: getCurrentElapsedMs(),
        weightedScore: computeWeightedScore().score,
        report,
      }),
    });
    window.alert(result.message || "模拟记录已保存。");
    const interviewsResult = await apiFetch("/api/mock/interviews");
    appData.interviews = interviewsResult.interviews || [];
    renderInterviewHistory();
  } catch (error) {
    window.alert(error.message);
  }
});

document.querySelector("#startTimerBtn")?.addEventListener("click", startTimer);
document.querySelector("#pauseTimerBtn")?.addEventListener("click", pauseTimer);
document.querySelector("#resetTimerBtn")?.addEventListener("click", resetTimer);

["candidateName", "candidateSchool", "candidateMajor", "candidateTarget"].forEach((id) => {
  document.querySelector(`#${id}`)?.addEventListener("input", (event) => {
    appState.profile[id] = event.target.value;
    saveState();
  });
});

[
  ["weightEnglish", "english"],
  ["weightProfessional", "professional"],
  ["weightProject", "project"],
  ["weightRandom", "random"],
].forEach(([elementId, key]) => {
  document.querySelector(`#${elementId}`)?.addEventListener("input", (event) => {
    const value = Number(event.target.value);
    appState.meta.weights[key] = Number.isFinite(value) && value >= 0 ? value : 0;
    saveState();
    updateInterviewStats();
  });
});

[
  ["aiBaseUrl", "baseUrl"],
  ["aiModel", "model"],
  ["aiApiKey", "apiKey"],
].forEach(([elementId, key]) => {
  document.querySelector(`#${elementId}`)?.addEventListener("input", (event) => {
    appState.meta.aiConfig[key] = event.target.value.trim();
    saveState();
    updateAiConfigStatus();
  });
});

document.querySelector("#productSchoolSelect")?.addEventListener("change", () => {
  syncDependentMajorSelect(document.querySelector("#productSchoolSelect"), document.querySelector("#productMajorSelect"));
});

document.querySelector("#newUserSchool")?.addEventListener("change", () => {
  syncDependentMajorSelect(document.querySelector("#newUserSchool"), document.querySelector("#newUserMajor"));
});
document.querySelector("#userFilterSchool")?.addEventListener("change", async () => {
  syncDependentMajorSelect(document.querySelector("#userFilterSchool"), document.querySelector("#userFilterMajor"), { includeAll: true });
  renderUsers();
});
document.querySelector("#userFilterMajor")?.addEventListener("change", renderUsers);
document.querySelector("#userFilterRole")?.addEventListener("change", renderUsers);
document.querySelector("#userFilterStatus")?.addEventListener("change", renderUsers);
document.querySelector("#questionFilterSchool")?.addEventListener("change", async () => {
  syncDependentMajorSelect(document.querySelector("#questionFilterSchool"), document.querySelector("#questionFilterMajor"), { includeAll: true });
  await refreshQuestionList();
});
document.querySelector("#questionFilterMajor")?.addEventListener("change", refreshQuestionList);
questionSchool?.addEventListener("change", () => {
  syncDependentMajorSelect(questionSchool, questionMajor);
});
questionImportSchool?.addEventListener("change", () => {
  syncDependentMajorSelect(questionImportSchool, questionImportMajor);
});

productEditSelect?.addEventListener("change", (event) => {
  selectedProductId = event.target.value ? String(event.target.value) : null;
  syncRouteState();
  hydrateCatalogProductForm(event.target.value);
});
document.querySelector("#cancelProductEditBtn")?.addEventListener("click", resetCatalogProductForm);
document.querySelector("#manageProductSchool")?.addEventListener("change", () => {
  syncDependentMajorSelect(document.querySelector("#manageProductSchool"), document.querySelector("#manageProductMajor"));
});

document.querySelector("#schoolForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const messageNode = document.querySelector("#schoolFormMessage");
  try {
    const result = await apiFetch("/api/admin/schools", {
      method: "POST",
      body: JSON.stringify({
        name: document.querySelector("#schoolNameInput").value.trim(),
        shortName: document.querySelector("#schoolShortNameInput").value.trim(),
        isEnabled: true,
      }),
    });
    messageNode.textContent = result.message || "学校已创建。";
    event.target.reset();
    await loadCatalogData();
    await refreshRoleData();
    render();
  } catch (error) {
    messageNode.textContent = error.message;
  }
});

document.querySelector("#majorForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const messageNode = document.querySelector("#majorFormMessage");
  try {
    const result = await apiFetch("/api/admin/majors", {
      method: "POST",
      body: JSON.stringify({
        schoolId: document.querySelector("#majorSchoolSelect").value,
        name: document.querySelector("#majorNameInput").value.trim(),
        code: document.querySelector("#majorCodeInput").value.trim(),
        isEnabled: true,
      }),
    });
    messageNode.textContent = result.message || "专业已创建。";
    event.target.reset();
    await loadCatalogData();
    await refreshRoleData();
    render();
  } catch (error) {
    messageNode.textContent = error.message;
  }
});

document.querySelector("#productForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const messageNode = document.querySelector("#productFormMessage");
  try {
    const payload = {
      schoolId: document.querySelector("#productSchoolSelect").value,
      majorId: document.querySelector("#productMajorSelect").value,
      title: document.querySelector("#productTitleInput").value.trim(),
      subtitle: document.querySelector("#productSubtitleInput").value.trim(),
      description: document.querySelector("#productDescriptionInput").value.trim(),
      sellingPoints: parseListTextarea(document.querySelector("#productSellingPointsInput").value),
      targetStudents: document.querySelector("#productTargetStudentsInput").value.trim(),
      materialOutline: parseListTextarea(document.querySelector("#productMaterialOutlineInput").value),
      serviceNotes: parseListTextarea(document.querySelector("#productServiceNotesInput").value),
      faqItems: parseFaqTextarea(document.querySelector("#productFaqItemsInput").value),
      price: Number(document.querySelector("#productPriceInput").value || 0),
      status: document.querySelector("#productStatusInput").value,
    };
    const result = await apiFetch(editingCatalogProductId ? `/api/admin/products/${editingCatalogProductId}` : "/api/admin/products", {
      method: editingCatalogProductId ? "PUT" : "POST",
      body: JSON.stringify({
        ...payload,
      }),
    });
    messageNode.textContent = result.message || "资料包已创建。";
    resetCatalogProductForm();
    await refreshRoleData();
    render();
  } catch (error) {
    messageNode.textContent = error.message;
  }
});

document.querySelector("#productAssetForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = document.querySelector("#productAssetFile").files[0];
  const messageNode = document.querySelector("#productAssetMessage");
  if (!file) {
    messageNode.textContent = "请选择图片文件。";
    return;
  }
  try {
    const assetUrl = await readFileAsDataUrl(file);
    const result = await apiFetch(`/api/admin/products/${document.querySelector("#productAssetProductSelect").value}/assets`, {
      method: "POST",
      body: JSON.stringify({
        title: document.querySelector("#productAssetTitle").value.trim(),
        assetType: document.querySelector("#productAssetType").value,
        assetUrl,
      }),
    });
    messageNode.textContent = result.message || "图片已上传。";
    event.target.reset();
    await refreshRoleData();
    render();
  } catch (error) {
    messageNode.textContent = error.message;
  }
});

document.querySelector("#createUserForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const messageNode = document.querySelector("#createUserMessage");
  try {
    const result = await apiFetch("/api/users", {
      method: "POST",
      body: JSON.stringify({
        username: document.querySelector("#newUsername").value.trim(),
        password: document.querySelector("#newPassword").value,
        fullName: document.querySelector("#newFullName").value.trim(),
        phone: document.querySelector("#newPhone").value.trim(),
        role: document.querySelector("#newRole").value,
        schoolId: document.querySelector("#newUserSchool").value || null,
        majorId: document.querySelector("#newUserMajor").value || null,
      }),
    });
    messageNode.textContent = result.message || "用户创建成功。";
    event.target.reset();
    await refreshRoleData();
    render();
  } catch (error) {
    messageNode.textContent = error.message;
  }
});

productManageForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const productId = document.querySelector("#manageProductId").value;
    const existingProduct = productId ? getManageProductById(productId) : null;
    const payload = {
      schoolId:
        currentUser.role === "admin"
          ? document.querySelector("#manageProductSchool").value
          : existingProduct?.schoolId || currentUser.agentAssignment?.schoolId || currentUser.schoolId,
      majorId:
        currentUser.role === "admin"
          ? document.querySelector("#manageProductMajor").value
          : existingProduct?.majorId || currentUser.agentAssignment?.majorId || currentUser.majorId,
      title: document.querySelector("#manageProductTitle").value.trim(),
      subtitle: document.querySelector("#manageProductSubtitle").value.trim(),
      description: document.querySelector("#manageProductDescription").value.trim(),
      sellingPoints: parseListTextarea(document.querySelector("#manageSellingPoints").value),
      targetStudents: document.querySelector("#manageTargetStudents").value.trim(),
      materialOutline: parseListTextarea(document.querySelector("#manageMaterialOutline").value),
      serviceNotes: parseListTextarea(document.querySelector("#manageServiceNotes").value),
      faqItems: parseFaqTextarea(document.querySelector("#manageFaqItems").value),
      price: Number(document.querySelector("#manageProductPrice").value || 0),
      status: currentUser.role === "admin" ? document.querySelector("#manageProductStatus").value : existingProduct?.status || "draft",
      wechatEnabled: Number(document.querySelector("#manageWechatEnabled").value || 1),
      reviewComment: document.querySelector("#manageReviewComment").value.trim(),
    };
    const endpoint =
      currentUser.role === "admin"
        ? productId
          ? `/api/admin/products/${productId}`
          : "/api/admin/products"
        : productId
          ? `/api/agent/products/${productId}`
          : "/api/agent/products";
    const method = currentUser.role === "admin" ? (productId ? "PUT" : "POST") : productId ? "PUT" : "POST";
    const result = await apiFetch(endpoint, {
      method,
      body: JSON.stringify(payload),
    });
    productManageMessage.textContent = result.message || "资料商品已保存。";
    const nextProductId = productId || result.productId || "";
    await refreshRoleData();
    render();
    if (!productId && nextProductId) {
      closeProductManageModal();
      openAssetManageModal(nextProductId);
      return;
    }
    window.setTimeout(closeProductManageModal, 300);
  } catch (error) {
    productManageMessage.textContent = error.message;
  }
});

openAssetManageFromProductBtn?.addEventListener("click", () => {
  const productId = document.querySelector("#manageProductId").value;
  if (!productId) {
    productManageMessage.textContent = "请先创建资料，再上传封面和预览图。";
    return;
  }
  closeProductManageModal();
  openAssetManageModal(productId);
});

submitProductReviewBtn?.addEventListener("click", async () => {
  const productId = document.querySelector("#manageProductId").value;
  if (!productId) return;
  try {
    const result = await apiFetch(`/api/agent/products/${productId}/submit`, { method: "POST" });
    productManageMessage.textContent = result.message || "资料已提交审核。";
    await refreshRoleData();
    render();
    window.setTimeout(closeProductManageModal, 300);
  } catch (error) {
    productManageMessage.textContent = error.message;
  }
});

approveProductBtn?.addEventListener("click", async () => {
  const productId = document.querySelector("#manageProductId").value;
  if (!productId) return;
  try {
    const result = await apiFetch(`/api/admin/products/${productId}/approve`, { method: "POST" });
    productManageMessage.textContent = result.message || "资料已审批通过。";
    await refreshRoleData();
    render();
    window.setTimeout(closeProductManageModal, 300);
  } catch (error) {
    productManageMessage.textContent = error.message;
  }
});

rejectProductBtn?.addEventListener("click", async () => {
  const productId = document.querySelector("#manageProductId").value;
  if (!productId) return;
  const reviewComment = document.querySelector("#manageReviewComment").value.trim();
  if (!reviewComment) {
    productManageMessage.textContent = "驳回时请填写审核备注，方便代理修改。";
    return;
  }
  try {
    const result = await apiFetch(`/api/admin/products/${productId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reviewComment }),
    });
    productManageMessage.textContent = result.message || "资料已驳回。";
    await refreshRoleData();
    render();
    window.setTimeout(closeProductManageModal, 300);
  } catch (error) {
    productManageMessage.textContent = error.message;
  }
});

deleteProductBtn?.addEventListener("click", async () => {
  const productId = document.querySelector("#manageProductId").value;
  if (!productId) return;
  const confirmed = window.confirm(currentUser.role === "admin" ? "确认删除这条已驳回资料吗？删除后代理需要重新上传。" : "确认删除这条资料卡片吗？删除后需要重新创建。");
  if (!confirmed) return;
  try {
    const endpoint = currentUser.role === "admin" ? `/api/admin/products/${productId}` : `/api/agent/products/${productId}`;
    const result = await apiFetch(endpoint, { method: "DELETE" });
    productManageMessage.textContent = result.message || "资料已删除。";
    await refreshRoleData();
    render();
    window.setTimeout(closeProductManageModal, 300);
  } catch (error) {
    productManageMessage.textContent = error.message;
  }
});

archiveProductBtn?.addEventListener("click", async () => {
  const productId = document.querySelector("#manageProductId").value;
  if (!productId) return;
  try {
    const result = await apiFetch(`/api/agent/products/${productId}/archive`, { method: "POST" });
    productManageMessage.textContent = result.message || "资料已归档。";
    await refreshRoleData();
    render();
    window.setTimeout(closeProductManageModal, 300);
  } catch (error) {
    productManageMessage.textContent = error.message;
  }
});

assetManageForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = document.querySelector("#manageAssetFile").files[0];
  if (!file) {
    assetManageMessage.textContent = "请选择图片文件。";
    return;
  }
  try {
    const productId = document.querySelector("#manageAssetProductId").value;
    const assetUrl = await readFileAsDataUrl(file);
    const endpoint =
      currentUser.role === "admin"
        ? `/api/admin/products/${productId}/assets`
        : `/api/agent/products/${productId}/assets`;
    const result = await apiFetch(endpoint, {
      method: "POST",
      body: JSON.stringify({
        title: document.querySelector("#manageAssetTitle").value.trim(),
        assetType: document.querySelector("#manageAssetType").value,
        assetUrl,
      }),
    });
    assetManageMessage.textContent = result.message || "图片已上传。";
    event.target.reset();
    document.querySelector("#manageAssetProductId").value = productId;
    await refreshRoleData();
    renderAgentAssetList(productId);
  } catch (error) {
    assetManageMessage.textContent = error.message;
  }
});

questionForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    schoolId: currentUser.role === "admin" ? questionSchool?.value || null : currentUser.agentAssignment?.schoolId || currentUser.schoolId,
    majorId: currentUser.role === "admin" ? questionMajor?.value || null : currentUser.agentAssignment?.majorId || currentUser.majorId,
    stageId: document.querySelector("#questionStage").value,
    category: document.querySelector("#questionCategory").value.trim(),
    question: document.querySelector("#questionText").value.trim(),
    subtitle: document.querySelector("#questionSubtitle").value.trim(),
    answer: document.querySelector("#questionAnswer").value.trim(),
  };
  const messageNode = document.querySelector("#questionFormMessage");
  if (!payload.stageId || !payload.category || !payload.question || !payload.subtitle || !payload.answer) {
    messageNode.textContent = "请把题目表单填写完整。";
    return;
  }
  try {
    const endpointBase = currentUser.role === "admin" ? "/api/admin/questions" : "/api/agent/questions";
    const result = await apiFetch(editingQuestionId ? `${endpointBase}/${editingQuestionId}` : endpointBase, {
      method: editingQuestionId ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    messageNode.textContent = result.message || "题目保存成功。";
    await loadQuestionData();
    ensureAllStagesReady();
    await refreshQuestionList();
    render();
    window.setTimeout(closeQuestionManageModal, 250);
  } catch (error) {
    messageNode.textContent = error.message;
  }
});

document.querySelector("#cancelQuestionEditBtn")?.addEventListener("click", resetQuestionForm);
document.querySelector("#questionFilterStage")?.addEventListener("change", refreshQuestionList);
document.querySelector("#questionKeyword")?.addEventListener("input", refreshQuestionList);
openQuestionCreateBtn?.addEventListener("click", () => openQuestionManageModal());
openQuestionImportBtn?.addEventListener("click", openQuestionImportModal);
closeQuestionManageBtn?.addEventListener("click", closeQuestionManageModal);
closeQuestionImportBtn?.addEventListener("click", closeQuestionImportModal);
questionManageModal?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLElement && event.target.dataset.closeQuestionManage === "true") {
    closeQuestionManageModal();
  }
});
questionImportModal?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLElement && event.target.dataset.closeQuestionImport === "true") {
    closeQuestionImportModal();
  }
});

questionImportForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const messageNode = document.querySelector("#questionImportMessage");
  try {
    const file = questionImportFile?.files?.[0] || null;
    const payload = {
      schoolId: currentUser.role === "admin" ? questionImportSchool?.value || null : currentUser.agentAssignment?.schoolId || currentUser.schoolId,
      majorId: currentUser.role === "admin" ? questionImportMajor?.value || null : currentUser.agentAssignment?.majorId || currentUser.majorId,
      stageId: document.querySelector("#questionImportStage").value,
      rawText: document.querySelector("#questionImportText").value.trim(),
      useAiCleaning: document.querySelector("#questionImportAiMode").value === "on",
    };
    if (file) {
      payload.uploadedFile = {
        fileName: file.name,
        dataUrl: await readFileAsDataUrl(file),
      };
    }
    const endpoint = currentUser.role === "admin" ? "/api/admin/questions/import" : "/api/agent/questions/import";
    const result = await apiFetch(endpoint, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    messageNode.textContent = result.message || "题库导入成功。";
    await loadQuestionData();
    ensureAllStagesReady();
    await refreshQuestionList();
    render();
    window.setTimeout(closeQuestionImportModal, 300);
  } catch (error) {
    messageNode.textContent = error.message;
  }
});

questionList?.addEventListener("click", async (event) => {
  if (event.target.classList.contains("edit-question-btn")) {
    const item = event.target.closest(".question-item");
    openQuestionManageModal({
      id: item.dataset.id,
      schoolId: item.dataset.schoolId,
      majorId: item.dataset.majorId,
      stageId: item.dataset.stageId,
      category: item.dataset.category,
      question: item.dataset.question,
      subtitle: item.dataset.subtitle,
      answer: item.dataset.answer,
    });
    return;
  }
  if (event.target.classList.contains("delete-question-btn")) {
    const item = event.target.closest(".question-item");
    const confirmed = window.confirm(`确认删除题目吗？\n\n${item.dataset.question}`);
    if (!confirmed) return;
    try {
      const endpoint = currentUser.role === "admin" ? `/api/admin/questions/${item.dataset.id}` : `/api/agent/questions/${item.dataset.id}`;
      const result = await apiFetch(endpoint, { method: "DELETE" });
      window.alert(result.message || "题目已删除。");
      await loadQuestionData();
      ensureAllStagesReady();
      await refreshQuestionList();
      render();
    } catch (error) {
      window.alert(error.message);
    }
  }
});

userList?.addEventListener("click", async (event) => {
  if (event.target.classList.contains("reset-password-btn")) {
    const userId = event.target.dataset.userId;
    const input = event.target.closest(".user-item").querySelector(".reset-password-input");
    if (!input.value) {
      window.alert("请先输入新密码。");
      return;
    }
    try {
      const result = await apiFetch(`/api/users/${userId}/password`, {
        method: "PUT",
        body: JSON.stringify({ password: input.value }),
      });
      input.value = "";
      window.alert(result.message || "密码更新成功。");
    } catch (error) {
      window.alert(error.message);
    }
    return;
  }
  if (event.target.classList.contains("save-status-btn")) {
    const userId = event.target.dataset.userId;
    const item = event.target.closest(".user-item");
    const status = item.querySelector(".status-select")?.value || "active";
    const reviewNote = item.querySelector(".review-note-input")?.value.trim() || "";
    try {
      const result = await apiFetch(`/api/users/${userId}/status`, {
        method: "PUT",
        body: JSON.stringify({ status, reviewNote }),
      });
      window.alert(result.message || "状态更新成功。");
      await refreshRoleData();
      render();
    } catch (error) {
      window.alert(error.message);
    }
    return;
  }
  if (event.target.classList.contains("delete-user-btn")) {
    const userId = event.target.dataset.userId;
    const confirmed = window.confirm(`确认删除用户 ${event.target.dataset.username} 吗？`);
    if (!confirmed) return;
    try {
      const result = await apiFetch(`/api/users/${userId}`, { method: "DELETE" });
      window.alert(result.message || "用户已删除。");
      await refreshRoleData();
      render();
    } catch (error) {
      window.alert(error.message);
    }
  }
});

userList?.addEventListener("change", async (event) => {
  if (!event.target.classList.contains("role-select")) return;
  try {
    const result = await apiFetch(`/api/users/${event.target.dataset.userId}/role`, {
      method: "PUT",
      body: JSON.stringify({ role: event.target.value }),
    });
    window.alert(result.message || "角色更新成功。");
    await refreshRoleData();
    render();
  } catch (error) {
    window.alert(error.message);
  }
});

catalogSummaryList?.addEventListener("click", async (event) => {
  if (!event.target.classList.contains("toggle-major-status-btn")) return;
  const majorId = event.target.dataset.majorId;
  const major = appData.majors.find((item) => String(item.id) === String(majorId));
  if (!major) return;
  try {
    const result = await apiFetch(`/api/admin/majors/${majorId}`, {
      method: "PUT",
      body: JSON.stringify({
        schoolId: major.schoolId,
        name: major.name,
        code: major.code,
        isEnabled: !major.isEnabled,
      }),
    });
    window.alert(result.message || "专业状态已更新。");
    await refreshRoleData();
    render();
  } catch (error) {
    window.alert(error.message);
  }
});

studentMaterialPanel?.addEventListener("click", async (event) => {
  if (event.target.classList.contains("preview-material-btn")) {
    openMaterialPreviewModal(event.target.dataset.productId);
    return;
  }
  if (event.target.classList.contains("create-order-btn")) {
    try {
      const result = await apiFetch("/api/orders", {
        method: "POST",
        body: JSON.stringify({ productId: event.target.dataset.productId }),
      });
      if (result.order?.id) {
        selectOrder(result.order.id, { linkProduct: true });
      }
      window.alert(result.message || "订单已创建。");
      await refreshRoleData();
      render();
    } catch (error) {
      window.alert(error.message);
    }
    return;
  }
  if (event.target.classList.contains("pay-order-btn")) {
    try {
      selectOrder(event.target.dataset.orderId, { linkProduct: true });
      await openPaymentModal(event.target.dataset.orderId);
    } catch (error) {
      if (error.message && /未完成微信支付正式配置/.test(error.message)) {
        const missing = appData.runtimeConfig?.wechatPaymentMissingFields?.length
          ? `\n缺少配置：${appData.runtimeConfig.wechatPaymentMissingFields.join("、")}`
          : "";
        window.alert(`${error.message}${missing}`);
      } else {
        window.alert(error.message);
      }
    }
    return;
  }
  if (event.target.classList.contains("view-linked-order-btn")) {
    openLinkedOrder(event.target.dataset.orderId);
    return;
  }
  if (event.target.classList.contains("bind-wechat-btn")) {
    if (currentUser.wechatBound) {
      window.alert("当前账号已经绑定微信。");
      return;
    }
    const mockOpenid = `mock-openid-${Date.now()}`;
    try {
      const result = await apiFetch("/api/auth/wechat/bind", {
        method: "POST",
        body: JSON.stringify({ openid: mockOpenid, unionid: `mock-unionid-${Date.now()}` }),
      });
      window.alert(result.message || "微信绑定成功。");
      await hydrateSession();
      render();
    } catch (error) {
      window.alert(error.message);
    }
  }
});

managementMaterialPanel?.addEventListener("click", (event) => {
  if (event.target.classList.contains("manage-create-btn")) {
    openProductManageModal();
    return;
  }
  if (event.target.classList.contains("manage-edit-btn")) {
    openProductManageModal(event.target.dataset.productId);
    return;
  }
  if (event.target.classList.contains("manage-submit-btn")) {
    const productId = event.target.dataset.productId;
    apiFetch(`/api/agent/products/${productId}/submit`, { method: "POST" })
      .then(async (result) => {
        window.alert(result.message || "资料已提交审核。");
        await refreshRoleData();
        render();
      })
      .catch((error) => window.alert(error.message));
    return;
  }
  if (event.target.classList.contains("manage-archive-btn")) {
    const confirmed = window.confirm("确认归档这条资料卡片吗？归档后学生端不会显示。");
    if (!confirmed) return;
    apiFetch(`/api/agent/products/${event.target.dataset.productId}/archive`, { method: "POST" })
      .then(async (result) => {
        window.alert(result.message || "资料已归档。");
        await refreshRoleData();
        render();
      })
      .catch((error) => window.alert(error.message));
    return;
  }
  if (event.target.classList.contains("manage-assets-btn")) {
    openAssetManageModal(event.target.dataset.productId);
    return;
  }
  if (event.target.classList.contains("manage-delete-btn")) {
    const confirmed = window.confirm(currentUser.role === "admin" ? "确认删除这条已驳回资料吗？删除后代理需要重新上传。" : "确认删除这条资料卡片吗？");
    if (!confirmed) return;
    const endpoint = currentUser.role === "admin" ? `/api/admin/products/${event.target.dataset.productId}` : `/api/agent/products/${event.target.dataset.productId}`;
    apiFetch(endpoint, { method: "DELETE" })
      .then(async (result) => {
        window.alert(result.message || "资料已删除。");
        await refreshRoleData();
        render();
      })
      .catch((error) => window.alert(error.message));
  }
});

statsRow?.addEventListener("click", (event) => {
  const card = event.target.closest(".overview-stat-card");
  if (!card) return;
  openOverviewDetailModal({
    label: card.dataset.label,
    detail: card.dataset.detail,
    jumpView: card.dataset.jumpView,
    jumpLabel: card.dataset.jumpLabel,
  });
});

manageAssetList?.addEventListener("click", async (event) => {
  if (event.target.classList.contains("set-cover-asset-btn")) {
    try {
      const endpoint = currentUser.role === "admin" ? `/api/admin/assets/${event.target.dataset.assetId}/set-cover` : `/api/agent/assets/${event.target.dataset.assetId}/set-cover`;
      const result = await apiFetch(endpoint, { method: "POST" });
      window.alert(result.message || "封面图片已更新。");
      await refreshRoleData();
      renderAgentAssetList(document.querySelector("#manageAssetProductId").value);
    } catch (error) {
      window.alert(error.message);
    }
    return;
  }
  if (!event.target.classList.contains("delete-asset-btn")) return;
  const confirmed = window.confirm("确认删除这张图片吗？");
  if (!confirmed) return;
  try {
    const endpoint = currentUser.role === "admin" ? `/api/admin/assets/${event.target.dataset.assetId}` : `/api/agent/assets/${event.target.dataset.assetId}`;
    const result = await apiFetch(endpoint, { method: "DELETE" });
    window.alert(result.message || "图片已删除。");
    await refreshRoleData();
    renderAgentAssetList(document.querySelector("#manageAssetProductId").value);
  } catch (error) {
    window.alert(error.message);
  }
});

orderList?.addEventListener("click", async (event) => {
  const orderTrigger = event.target.closest(".student-order-trigger");
  if (orderTrigger?.dataset.orderId) {
    selectOrder(orderTrigger.dataset.orderId, { linkProduct: true });
    renderOrders();
    return;
  }
  const orderCard = event.target.closest(".order-item");
  if (orderCard && !event.target.closest("button")) {
    selectOrder(orderCard.dataset.orderId, { linkProduct: true });
    renderOrders();
    return;
  }
  if (event.target.classList.contains("view-order-product-btn")) {
    openLinkedProduct(event.target.dataset.productId, { orderId: event.target.dataset.orderId });
    return;
  }
  if (event.target.classList.contains("focus-order-btn")) {
    selectOrder(event.target.dataset.orderId, { linkProduct: true });
    renderOrders();
    return;
  }
  if (event.target.classList.contains("pay-order-btn")) {
    try {
      selectOrder(event.target.dataset.orderId, { linkProduct: true });
      await openPaymentModal(event.target.dataset.orderId);
    } catch (error) {
      if (error.message && /未完成微信支付正式配置/.test(error.message)) {
        const missing = appData.runtimeConfig?.wechatPaymentMissingFields?.length
          ? `\n缺少配置：${appData.runtimeConfig.wechatPaymentMissingFields.join("、")}`
          : "";
        window.alert(`${error.message}${missing}`);
      } else {
        window.alert(error.message);
      }
    }
    return;
  }
  if (event.target.classList.contains("confirm-order-btn")) {
    try {
      selectOrder(event.target.dataset.orderId, { linkProduct: true });
      const result = await apiFetch(`/api/agent/orders/${event.target.dataset.orderId}/confirm`, { method: "POST" });
      window.alert(result.message || "订单已确认。");
      await refreshRoleData();
      render();
    } catch (error) {
      window.alert(error.message);
    }
  }
});

function getSpeechRecognitionCtor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function toggleVoiceInput(stageId, slotIndex, card) {
  const recognitionCtor = getSpeechRecognitionCtor();
  if (!recognitionCtor) {
    window.alert("当前浏览器不支持语音输入，建议使用最新版 Chrome。");
    return;
  }
  const requestKey = `${stageId}-${slotIndex}`;
  if (activeDictationKey === requestKey && activeRecognition) {
    stopVoiceInput();
    render();
    return;
  }
  stopVoiceInput();
  const textarea = card.querySelector(".teacher-input");
  const recognition = new recognitionCtor();
  recognition.lang = "zh-CN";
  recognition.interimResults = true;
  recognition.continuous = true;
  const originalValue = textarea.value.trim();
  activeDictationKey = requestKey;
  activeRecognition = recognition;
  render();

  recognition.onresult = (event) => {
    const transcript = Array.from(event.results).map((result) => result[0]?.transcript || "").join("").trim();
    textarea.value = originalValue ? `${originalValue}\n${transcript}` : transcript;
    const record = ensureRecord(stageId, slotIndex);
    record.teacherInput = textarea.value;
    saveState();
  };
  recognition.onerror = () => {
    stopVoiceInput();
    render();
  };
  recognition.onend = () => {
    stopVoiceInput();
    render();
  };
  recognition.start();
}

function stopVoiceInput() {
  if (activeRecognition) {
    activeRecognition.onend = null;
    activeRecognition.onerror = null;
    activeRecognition.stop();
  }
  activeRecognition = null;
  activeDictationKey = null;
}

function pickEnglishVoice() {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((voice) => /^en/i.test(voice.lang)) || null;
}

function toggleQuestionSpeech(stageId, slotIndex, text) {
  const speechKey = `${stageId}-${slotIndex}`;
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    window.alert("当前浏览器不支持语音朗读。");
    return;
  }
  if (activeSpeechKey === speechKey && window.speechSynthesis.speaking) {
    stopQuestionSpeech();
    render();
    return;
  }
  stopQuestionSpeech();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.92;
  utterance.voice = pickEnglishVoice();
  utterance.onend = () => {
    activeSpeechKey = null;
    render();
  };
  utterance.onerror = () => {
    activeSpeechKey = null;
    render();
  };
  activeSpeechKey = speechKey;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

function stopQuestionSpeech() {
  activeSpeechKey = null;
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

async function enrichAiFeedback(stageId, slotIndex) {
  const record = ensureRecord(stageId, slotIndex);
  const question = getQuestion(stageId, record.questionId);
  if (!record.teacherInput.trim()) {
    window.alert("请先输入老师点评，再让 AI 整理。");
    return;
  }
  const config = appState.meta.aiConfig || DEFAULT_AI_CONFIG;
  if (!config.baseUrl || !config.apiKey || !config.model) {
    const result = buildAiFeedback(stageId, question, record);
    record.aiWeaknesses = result.weaknesses;
    record.aiSuggestions = result.suggestions;
    saveState();
    render();
    return;
  }
  const requestKey = `${stageId}-${slotIndex}`;
  activeAiRequestKey = requestKey;
  render();
  try {
    const result = await requestAiReview({
      stageId,
      question,
      record,
      teacherInput: record.teacherInput,
      config,
    });
    record.aiWeaknesses = result.weaknesses || "";
    record.aiSuggestions = result.suggestions || "";
  } catch (error) {
    const fallback = buildAiFeedback(stageId, question, record);
    record.aiWeaknesses = fallback.weaknesses;
    record.aiSuggestions = fallback.suggestions;
    window.alert(`AI 整理失败，已切换本地规则整理：${error.message}`);
  } finally {
    activeAiRequestKey = null;
    saveState();
    render();
  }
}

stagesRoot?.addEventListener("input", (event) => {
  const card = event.target.closest(".question-card");
  if (!card) return;
  const stageId = card.dataset.stageId;
  const slotIndex = Number(card.dataset.slotIndex);
  const record = ensureRecord(stageId, slotIndex);
  if (event.target.classList.contains("score-input")) {
    record.score = Number(event.target.value);
    card.querySelector(".score-value").textContent = `${record.score} / 5`;
  }
  if (event.target.classList.contains("verdict-select")) {
    record.verdict = event.target.value;
  }
  if (event.target.classList.contains("teacher-input")) {
    record.teacherInput = event.target.value;
  }
  if (event.target.matches(".issue-tag input")) {
    record.issues = [...card.querySelectorAll(".issue-tag input:checked")].map((input) => input.value);
  }
  saveState();
  updateInterviewStats();
});

stagesRoot?.addEventListener("click", async (event) => {
  const stageCard = event.target.closest(".stage-card");
  if (!stageCard) return;
  const stageId = stageCard.dataset.stageId;
  if (event.target.classList.contains("redraw-stage-btn")) {
    stopQuestionSpeech();
    stopVoiceInput();
    drawStage(stageId);
    saveState();
    render();
    return;
  }
  const card = event.target.closest(".question-card");
  if (!card) return;
  const slotIndex = Number(card.dataset.slotIndex);
  if (event.target.classList.contains("redraw-question-btn")) {
    stopQuestionSpeech();
    stopVoiceInput();
    drawSingleQuestion(stageId, slotIndex);
    saveState();
    render();
    return;
  }
  if (event.target.classList.contains("ai-enrich-btn")) {
    await enrichAiFeedback(stageId, slotIndex);
    return;
  }
  if (event.target.classList.contains("voice-input-btn")) {
    toggleVoiceInput(stageId, slotIndex, card);
    return;
  }
  if (event.target.classList.contains("speak-question-btn")) {
    const question = getQuestion(stageId, ensureRecord(stageId, slotIndex).questionId);
    toggleQuestionSpeech(stageId, slotIndex, question.question);
    render();
  }
});

async function init() {
  await hydrateSession();
  currentView = getInitialView();
  const routeState = readRouteState();
  selectedProductId = routeState.productId || null;
  selectedOrderId = routeState.orderId || null;
  await Promise.all([loadCatalogData(), loadRuntimeConfig()]);
  await refreshRoleData();
  ensureAllStagesReady();
  render();
}

init().catch((error) => {
  console.error(error);
  window.alert(error.message || "页面初始化失败，请刷新重试。");
});
