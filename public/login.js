const TOKEN_KEY = "zjnu-retest-token";
const USER_KEY = "zjnu-retest-user";

const form = document.querySelector("#loginForm");
const usernameInput = document.querySelector("#loginUsername");
const passwordInput = document.querySelector("#loginPassword");
const submitBtn = document.querySelector("#loginSubmitBtn");
const message = document.querySelector("#loginMessage");

if (window.localStorage.getItem(TOKEN_KEY)) {
  window.location.href = "/dashboard";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  if (!username || !password) {
    message.textContent = "请输入账户名和密码。";
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "登录中...";
  message.textContent = "";

  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "登录失败。");
    }
    window.localStorage.setItem(TOKEN_KEY, data.token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    window.location.href = "/dashboard";
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "登录系统";
  }
});
