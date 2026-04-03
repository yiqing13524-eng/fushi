const TOKEN_KEY = "zjnu-retest-token";
const USER_KEY = "zjnu-retest-user";

const loginForm = document.querySelector("#loginForm");
const registerForm = document.querySelector("#registerForm");
const loginMessage = document.querySelector("#loginMessage");
const registerMessage = document.querySelector("#registerMessage");
const agentRegisterForm = document.querySelector("#agentRegisterForm");
const agentRegisterMessage = document.querySelector("#agentRegisterMessage");
const loginSubmitBtn = document.querySelector("#loginSubmitBtn");
const registerSubmitBtn = document.querySelector("#registerSubmitBtn");
const agentRegisterSubmitBtn = document.querySelector("#agentRegisterSubmitBtn");
const loginSchool = document.querySelector("#loginSchool");
const loginMajor = document.querySelector("#loginMajor");
const loginMajorCode = document.querySelector("#loginMajorCode");
const registerSchool = document.querySelector("#registerSchool");
const registerMajor = document.querySelector("#registerMajor");
const registerMajorCode = document.querySelector("#registerMajorCode");
const agentRegisterSchool = document.querySelector("#agentRegisterSchool");
const agentRegisterMajor = document.querySelector("#agentRegisterMajor");
const agentRegisterMajorCode = document.querySelector("#agentRegisterMajorCode");
const wechatLoginBtn = document.querySelector("#wechatLoginBtn");
const wechatBindHintBtn = document.querySelector("#wechatBindHintBtn");

const schoolMajorsMap = new Map();

if (window.localStorage.getItem(TOKEN_KEY)) {
  window.location.href = "/dashboard";
}

function fillSchoolOptions(selectNode, schools) {
  if (!selectNode) return;
  selectNode.innerHTML = schools
    .map((school) => `<option value="${school.id}">${school.name}</option>`)
    .join("");
}

function fillMajorOptions(schoolId, majorSelect, majorCodeInput) {
  if (!majorSelect || !majorCodeInput) return;
  const majors = schoolMajorsMap.get(String(schoolId)) || [];
  majorSelect.innerHTML = majors
    .map((major) => `<option value="${major.id}" data-code="${major.code}">${major.name}</option>`)
    .join("");
  const current = majors[0];
  majorCodeInput.value = current?.code || "";
}

function wireSchoolMajor(schoolSelect, majorSelect, majorCodeInput) {
  if (!schoolSelect || !majorSelect || !majorCodeInput) return;
  schoolSelect.addEventListener("change", () => {
    fillMajorOptions(schoolSelect.value, majorSelect, majorCodeInput);
  });
  majorSelect.addEventListener("change", () => {
    const option = majorSelect.selectedOptions[0];
    majorCodeInput.value = option?.dataset.code || "";
  });
}

async function loadCatalog() {
  const schoolResponse = await fetch("/api/catalog/schools");
  const schoolData = await schoolResponse.json();
  if (!schoolResponse.ok) {
    throw new Error(schoolData.message || "学校目录加载失败。");
  }
  const schools = schoolData.schools || [];
  const majorRequests = schools.map(async (school) => {
    const response = await fetch(`/api/catalog/schools/${school.id}/majors`);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || `专业目录加载失败：${school.name}`);
    }
    schoolMajorsMap.set(String(school.id), data.majors || []);
  });
  await Promise.all(majorRequests);
  if (loginSchool) {
    fillSchoolOptions(loginSchool, schools);
    fillMajorOptions(loginSchool.value, loginMajor, loginMajorCode);
  }
  if (registerSchool) {
    fillSchoolOptions(registerSchool, schools);
    fillMajorOptions(registerSchool.value, registerMajor, registerMajorCode);
  }
  if (agentRegisterSchool) {
    fillSchoolOptions(agentRegisterSchool, schools);
    fillMajorOptions(agentRegisterSchool.value, agentRegisterMajor, agentRegisterMajorCode);
  }
}

async function handleWechatInfo() {
  try {
    const response = await fetch("/api/auth/wechat/config");
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "微信配置读取失败。");
    }
    if (data.enabled) {
      window.alert("当前版本已经预留微信登录/绑定接口，但尚未接入真实授权回调。请先使用账号或手机号登录。");
      return;
    }
    window.alert("当前环境未配置微信登录参数。第一版可以先使用账号/手机号登录，登录后再做微信绑定演示。");
  } catch (error) {
    window.alert(error.message);
  }
}

wireSchoolMajor(loginSchool, loginMajor, loginMajorCode);
wireSchoolMajor(registerSchool, registerMajor, registerMajorCode);
wireSchoolMajor(agentRegisterSchool, agentRegisterMajor, agentRegisterMajorCode);
wechatLoginBtn?.addEventListener("click", handleWechatInfo);
wechatBindHintBtn?.addEventListener("click", () => {
  window.alert("学生注册完成并登录后，可在工作台里绑定微信信息。");
});

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const identifier = document.querySelector("#loginIdentifier").value.trim();
  const password = document.querySelector("#loginPassword").value;
  if (!identifier || !password) {
    loginMessage.textContent = "请输入账号/手机号和密码。";
    return;
  }
  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = "登录中...";
  loginMessage.textContent = "";

  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier,
        password,
        schoolId: loginSchool?.value || null,
        majorId: loginMajor?.value || null,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "登录失败。");
    }
    window.localStorage.setItem(TOKEN_KEY, data.token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    window.location.href = "/dashboard";
  } catch (error) {
    loginMessage.textContent = error.message;
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.textContent = "登录系统";
  }
});

registerForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    fullName: document.querySelector("#registerFullName").value.trim(),
    phone: document.querySelector("#registerPhone").value.trim(),
    username: document.querySelector("#registerUsername").value.trim(),
    password: document.querySelector("#registerPassword").value,
    schoolId: registerSchool?.value || null,
    majorId: registerMajor?.value || null,
  };
  if (!payload.fullName || !payload.phone || !payload.username || !payload.password || !payload.schoolId || !payload.majorId) {
    registerMessage.textContent = "请把注册信息填写完整。";
    return;
  }
  registerSubmitBtn.disabled = true;
  registerSubmitBtn.textContent = "注册中...";
  registerMessage.textContent = "";

  try {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "注册失败。");
    }
    window.localStorage.setItem(TOKEN_KEY, data.token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    window.location.href = "/dashboard";
  } catch (error) {
    registerMessage.textContent = error.message;
  } finally {
    registerSubmitBtn.disabled = false;
    registerSubmitBtn.textContent = "完成注册";
  }
});

agentRegisterForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    fullName: document.querySelector("#agentRegisterFullName").value.trim(),
    phone: document.querySelector("#agentRegisterPhone").value.trim(),
    username: document.querySelector("#agentRegisterUsername").value.trim(),
    password: document.querySelector("#agentRegisterPassword").value,
    schoolId: agentRegisterSchool?.value || null,
    majorId: agentRegisterMajor?.value || null,
  };
  if (!payload.fullName || !payload.phone || !payload.username || !payload.password || !payload.schoolId || !payload.majorId) {
    agentRegisterMessage.textContent = "请把代理申请信息填写完整。";
    return;
  }
  agentRegisterSubmitBtn.disabled = true;
  agentRegisterSubmitBtn.textContent = "提交中...";
  agentRegisterMessage.textContent = "";

  try {
    const response = await fetch("/api/auth/agent-register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "代理申请提交失败。");
    }
    agentRegisterForm.reset();
    fillMajorOptions(agentRegisterSchool?.value, agentRegisterMajor, agentRegisterMajorCode);
    agentRegisterMessage.textContent = data.message || "代理申请已提交。";
  } catch (error) {
    agentRegisterMessage.textContent = error.message;
  } finally {
    agentRegisterSubmitBtn.disabled = false;
    agentRegisterSubmitBtn.textContent = "提交代理申请";
  }
});

loadCatalog().catch((error) => {
  if (loginMessage) loginMessage.textContent = error.message;
  if (registerMessage) registerMessage.textContent = error.message;
  if (agentRegisterMessage) agentRegisterMessage.textContent = error.message;
});
