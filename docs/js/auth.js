// js/auth.js
const API = (window.AI_KIT && window.AI_KIT.API_BASE) || 'http://localhost:3001';

function showApp() {
  const app = document.getElementById('app');
  const auth = document.getElementById('authShell');
  if (auth) auth.style.display = 'none';
  if (app) app.style.display = 'block';
  document.body.classList.remove('locked');
  document.body.classList.add('reveal');
}
function showLogin() {
  const app = document.getElementById('app');
  const auth = document.getElementById('authShell');
  if (app) app.style.display = 'none';
  if (auth) auth.style.display = 'grid'; // ВАЖНО: логин точно виден
  document.body.classList.add('locked');

  // активируем вкладку "Login"
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
  document.querySelector('.tab[data-tab="login"]')?.classList.add('active');
  document.getElementById('pane-login')?.classList.remove('hidden');
  document.getElementById('pane-register')?.classList.add('hidden');
}

// Экспорт на всякий случай
window.showApp = showApp;
window.showLogin = showLogin;

// Инициализация: если токена НЕТ — показываем ЛОГИН
document.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
  if (token) showApp(); else showLogin();
});

// Переключение вкладок Login/Register
const tabs = document.querySelectorAll('.tab');
const panes = {
  login: document.getElementById('pane-login'),
  register: document.getElementById('pane-register'),
};
tabs.forEach(btn => {
  btn.addEventListener('click', () => {
    tabs.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    panes.login?.classList.toggle('hidden', tab !== 'login');
    panes.register?.classList.toggle('hidden', tab !== 'register');
  });
});

// DEMO-пользователи (локально). Не для продакшена.
const LS_USERS = 'demo_users';
const readUsers  = () => { try { return JSON.parse(localStorage.getItem(LS_USERS))||{}; } catch { return {}; } };
const writeUsers = (u) => localStorage.setItem(LS_USERS, JSON.stringify(u));

// Вход
document.getElementById('enter')?.addEventListener('click', async () => {
  const login = document.getElementById('login')?.value.trim();
  const pass  = document.getElementById('pass')?.value.trim();
  const remember = document.getElementById('remember')?.checked;
  if (!login || !pass) return alert('Введите логин и пароль');

  const users = readUsers();
  if (!users[login] || users[login].pass !== pass) return alert('Неверный логин или пароль');

  const token = 'demo.' + btoa(`${login}:${Date.now()}`).slice(0,16);
  (remember ? localStorage : sessionStorage).setItem('auth_token', token);
  showApp();
});

// Регистрация
document.getElementById('register')?.addEventListener('click', async () => {
  const login = document.getElementById('reg-login')?.value.trim();
  const pass  = document.getElementById('reg-pass')?.value.trim();
  const pass2 = document.getElementById('reg-pass2')?.value.trim();
  if (!login || !pass) return alert('Заполните логин и пароль');
  if (pass !== pass2) return alert('Пароли не совпадают');

  const users = readUsers();
  if (users[login]) return alert('Такой логин уже существует');
  users[login] = { pass };
  writeUsers(users);
  alert('Аккаунт создан! Теперь войдите во вкладке Login.');
  document.querySelector('.tab[data-tab="login"]')?.click();
});

// Google Sign-In (опционально)
window.onGoogleCredential = async (resp) => {
  try {
    const r = await fetch(`${API}/auth/google`, {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      credentials:'include',
      body: JSON.stringify({ idToken: resp.credential })
    });
    if (!r.ok) throw new Error(await r.text());
    localStorage.setItem('auth_token', 'google.'+Date.now()); // демо
    showApp();
  } catch (e) {
    alert(`Google auth error: ${e.message || e}`);
  }
};
fetch('http://localhost:3001/auth/password', {
  method:'POST',
  headers:{'Content-Type':'application/json'},
  credentials:'include',
  body: JSON.stringify({ login, pass, remember })
})
  window.onload = function() {
    google.accounts.id.initialize({
      client_id: "908327668227-t06qt6gidkdv3b2ta2fqepnduq6oo2uj.apps.googleusercontent.com",
      callback: onGoogleCredential
    });
    google.accounts.id.renderButton(
      document.getElementById("googleBtn"),
      { theme: "outline", size: "large" }
    );
  };
  async function onGoogleCredential(resp) {
    const r = await fetch("http://localhost:3001/auth/google", {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      credentials:"include",
      body: JSON.stringify({ idToken: resp.credential })
    });
    if (!r.ok) return alert('Google auth failed');
    // дальше показываешь APP (showApp)
  }