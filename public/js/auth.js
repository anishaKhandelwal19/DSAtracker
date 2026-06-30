// auth.js — Login / Register UI logic

(function () {
  const authScreen    = document.getElementById('auth-screen');
  const tabLogin      = document.getElementById('tab-login');
  const tabRegister   = document.getElementById('tab-register');
  const loginForm     = document.getElementById('login-form');
  const registerForm  = document.getElementById('register-form');
  const loginError    = document.getElementById('login-error');
  const registerError = document.getElementById('register-error');

  function switchTab(tab) {
    if (tab === 'login') {
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      loginForm.classList.remove('hidden');
      registerForm.classList.add('hidden');
      loginError.classList.remove('show');
    } else {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      registerForm.classList.remove('hidden');
      loginForm.classList.add('hidden');
      registerError.classList.remove('show');
    }
  }

  tabLogin.addEventListener('click', () => switchTab('login'));
  tabRegister.addEventListener('click', () => switchTab('register'));

  // Login
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = loginForm.querySelector('button[type="submit"]');
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    loginError.classList.remove('show');
    btn.disabled = true; btn.textContent = 'Signing in…';

    try {
      const { token, user } = await API.Auth.login(email, password);
      API.setToken(token);
      localStorage.setItem('dsabuddy_user', JSON.stringify(user));
      window.App.boot();
    } catch (err) {
      loginError.textContent = err.message;
      loginError.classList.add('show');
    } finally {
      btn.disabled = false; btn.textContent = 'Sign In';
    }
  });

  // Register
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = registerForm.querySelector('button[type="submit"]');
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirm = document.getElementById('reg-confirm').value;
    registerError.classList.remove('show');

    if (password !== confirm) {
      registerError.textContent = 'Passwords do not match';
      registerError.classList.add('show');
      return;
    }

    btn.disabled = true; btn.textContent = 'Creating account…';
    try {
      const { token, user } = await API.Auth.register(email, password);
      API.setToken(token);
      localStorage.setItem('dsabuddy_user', JSON.stringify(user));
      window.App.boot();
    } catch (err) {
      registerError.textContent = err.message;
      registerError.classList.add('show');
    } finally {
      btn.disabled = false; btn.textContent = 'Create Account';
    }
  });

  window.AuthScreen = { show: () => authScreen.classList.remove('hidden') };
})();
