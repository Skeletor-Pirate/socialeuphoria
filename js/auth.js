// Social Euphoria — Supabase Auth + Vercel API Client (Zero Client Secrets)
(function () {
  let sbClient = null;
  let currentSession = null;
  let currentUser = null;
  let isAdminUser = false;
  let userRequests = [];

  function setAuthMessage(text, isError) {
    const el = document.getElementById('auth-status-msg');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('hidden', !text);
    el.setAttribute('role', isError ? 'alert' : 'status');
  }

  function showAuthGate() {
    const gate = document.getElementById('auth-gate');
    const app = document.getElementById('app-shell');
    if (gate) gate.classList.remove('hidden');
    if (app) app.classList.add('hidden');
    document.documentElement.style.overflow = '';
  }

  function showAppShell() {
    const gate = document.getElementById('auth-gate');
    const app = document.getElementById('app-shell');
    if (gate) gate.classList.add('hidden');
    if (app) app.classList.remove('hidden');
    if (typeof window.onSocialEuphoriaUnlocked === 'function') {
      window.onSocialEuphoriaUnlocked({ user: currentUser, isAdmin: isAdminUser });
    }
  }

  function updateAdminUI() {
    document.querySelectorAll('.se-admin-only').forEach((el) => {
      el.classList.toggle('hidden', !isAdminUser);
    });
    const userLabel = document.getElementById('nav-user-email');
    if (userLabel && currentUser) {
      userLabel.textContent = currentUser.email;
    }
    const guestEmailInput = document.getElementById('guestEmail');
    if (guestEmailInput && currentUser && !guestEmailInput.value) {
      guestEmailInput.value = currentUser.email || '';
    }
  }

  async function apiFetch(path, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (currentSession?.access_token) {
      headers['Authorization'] = 'Bearer ' + currentSession.access_token;
    }
    const res = await fetch(path, Object.assign({}, options, { headers }));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  window.switchAuthTab = function (tab) {
    ['login', 'signup', 'forgot', 'recovery'].forEach((t) => {
      const form = document.getElementById('auth-form-' + t);
      const btn = document.getElementById('auth-tab-' + t);
      if (form) form.classList.toggle('hidden', t !== tab);
      if (btn) btn.classList.toggle('is-active', t === tab);
    });
    setAuthMessage('');
  };

  async function loadUserPassbook() {
    if (!currentSession) return;
    try {
      const data = await apiFetch('/api/passes', { method: 'GET' });
      isAdminUser = Boolean(data.isAdmin);
      userRequests = data.requests || [];
      updateAdminUI();
      if (typeof window.renderPassbookRequests === 'function') {
        window.renderPassbookRequests(userRequests);
      }
    } catch (err) {
      console.error('Failed to load passbook:', err);
    }
  }

  async function handleSignedIn(session) {
    currentSession = session;
    currentUser = session?.user || null;
    if (!currentUser) {
      showAuthGate();
      return;
    }
    updateAdminUI();
    showAppShell();
    await loadUserPassbook();
  }

  window.handleAuthLogin = async function (e) {
    e.preventDefault();
    if (!sbClient) {
      setAuthMessage('Backend not configured yet. Add SUPABASE_URL and SUPABASE_ANON_KEY on Vercel.', true);
      return;
    }
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    setAuthMessage('Signing in...');
    const { data, error } = await sbClient.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthMessage(error.message, true);
      return;
    }
    setAuthMessage('');
    await handleSignedIn(data.session);
  };

  window.handleAuthSignup = async function (e) {
    e.preventDefault();
    if (!sbClient) {
      setAuthMessage('Backend not configured yet. Add SUPABASE_URL and SUPABASE_ANON_KEY on Vercel.', true);
      return;
    }
    const name = document.getElementById('signup-name').value.trim();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    setAuthMessage('Creating account...');
    const { data, error } = await sbClient.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: name }
      }
    });
    if (error) {
      setAuthMessage(error.message, true);
      return;
    }
    // Send branded welcome email via Resend
    fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'welcome', email, name })
    }).catch(() => {});

    if (data.session) {
      setAuthMessage('');
      await handleSignedIn(data.session);
    } else {
      setAuthMessage('Account created. Check your inbox to verify your email, then log in.', false);
      window.switchAuthTab('login');
    }
  };

  window.handleAuthForgot = async function (e) {
    e.preventDefault();
    const email = document.getElementById('forgot-email').value.trim();
    if (!email) return;
    setAuthMessage('Sending password reset email...');
    try {
      await fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'reset', email })
      });
      if (sbClient) {
        await sbClient.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }).catch(() => {});
      }
      setAuthMessage('If an account exists for that email, a password reset link has been sent.', false);
    } catch (err) {
      setAuthMessage(err.message || 'Could not send reset email.', true);
    }
  };

  window.handlePasswordUpdate = async function (e) {
    e.preventDefault();
    if (!sbClient) return;
    const newPassword = document.getElementById('recovery-password').value;
    setAuthMessage('Updating password...');
    const { error } = await sbClient.auth.updateUser({ password: newPassword });
    if (error) {
      setAuthMessage(error.message, true);
      return;
    }
    setAuthMessage('Password updated. You are now signed in.', false);
    const { data } = await sbClient.auth.getSession();
    if (data?.session) await handleSignedIn(data.session);
  };

  window.handleAuthLogout = async function () {
    if (sbClient) {
      await sbClient.auth.signOut();
    }
    currentSession = null;
    currentUser = null;
    isAdminUser = false;
    userRequests = [];
    updateAdminUI();
    showAuthGate();
  };

  // Expose Passbook + Admin helpers for index.html
  window.SEAuth = {
    getUser: () => currentUser,
    isAdmin: () => isAdminUser,
    getRequests: () => userRequests,
    reloadPasses: loadUserPassbook,
    submitPassRequest: async (payload) => {
      const data = await apiFetch('/api/passes', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      await loadUserPassbook();
      return data.request;
    },
    fetchAdminPasses: async () => {
      const data = await apiFetch('/api/admin-passes', { method: 'GET' });
      return data.requests || [];
    },
    updateAdminPassStatus: async (id, status) => {
      const data = await apiFetch('/api/admin-passes', {
        method: 'PATCH',
        body: JSON.stringify({ id, status })
      });
      await loadUserPassbook();
      return data.request;
    }
  };

  async function bootAuth() {
    try {
      const res = await fetch('/api/config');
      if (!res.ok) throw new Error('Config endpoint unavailable');
      const cfg = await res.json();
      if (!cfg.configured || !window.supabase) {
        showAuthGate();
        setAuthMessage('Auth backend pending Vercel environment variables (SUPABASE_URL & SUPABASE_ANON_KEY).', true);
        return;
      }

      sbClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

      sbClient.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          showAuthGate();
          window.switchAuthTab('recovery');
          setAuthMessage('Enter your new password below.', false);
          return;
        }
        if (session) {
          handleSignedIn(session);
        } else {
          showAuthGate();
        }
      });

      const { data } = await sbClient.auth.getSession();
      if (data?.session) {
        await handleSignedIn(data.session);
      } else {
        showAuthGate();
      }
    } catch (err) {
      showAuthGate();
      setAuthMessage('Sign in required. Deploy on Vercel with Supabase & Resend environment variables to enable live auth.', true);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAuth);
  } else {
    bootAuth();
  }
})();
