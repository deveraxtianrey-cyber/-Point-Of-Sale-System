// auth.js — Admin PIN gate for protected POS pages (Stock, Dashboard, Settings)
(function (global) {
  'use strict';

  const SESSION_KEY = 'pos_admin_unlocked';
  const SETTING_KEY = 'admin_pin_config';
  const DEFAULT_PIN = '1234';

  async function hashPin(pin) {
    const text = 'pos_salt_v1:' + String(pin);
    if (global.crypto && global.crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(text);
      const digest = await global.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
    // Fallback deterministic hash for non-secure contexts
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'fb_' + (h >>> 0).toString(16);
  }

  async function getPinConfig() {
    let cfg = await global.PosDB.getSetting(SETTING_KEY);
    if (!cfg || !cfg.hash) {
      cfg = { hash: await hashPin(DEFAULT_PIN), isDefault: true };
      await global.PosDB.setSetting(SETTING_KEY, cfg);
    }
    return cfg;
  }

  async function verifyPin(pin) {
    const cfg = await getPinConfig();
    const candidate = await hashPin(pin);
    return candidate === cfg.hash;
  }

  async function changePin(currentPin, newPin) {
    const cleanNew = String(newPin || '').trim();
    if (cleanNew.length < 4) {
      throw new Error('New PIN must be at least 4 characters');
    }
    const ok = await verifyPin(String(currentPin || '').trim());
    if (!ok) {
      throw new Error('Current PIN is incorrect');
    }
    const newHash = await hashPin(cleanNew);
    await global.PosDB.setSetting(SETTING_KEY, { hash: newHash, isDefault: false });
  }

  function isUnlocked() {
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function setUnlocked(flag) {
    try {
      if (flag) {
        sessionStorage.setItem(SESSION_KEY, '1');
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch (e) {}
  }

  function lock() {
    setUnlocked(false);
    global.location.href = 'billing.html';
  }

  function injectStyles() {
    if (document.getElementById('pos-auth-styles')) return;
    const style = document.createElement('style');
    style.id = 'pos-auth-styles';
    style.textContent = `
      .pos-auth-locked > *:not(#pos-auth-gate) { display: none !important; }
      #pos-auth-gate {
        max-width: 380px;
        margin: 40px auto;
        background: #06031a;
        color: #e6f8ff;
        padding: 28px 24px;
        border-radius: 12px;
        border: 1px solid rgba(137, 241, 255, 0.18);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
        text-align: center;
      }
      #pos-auth-gate h2 {
        margin: 0 0 6px;
        font-size: 22px;
        color: #e6f8ff;
      }
      #pos-auth-gate .auth-sub {
        font-size: 13px;
        color: #9fd7ff;
        margin-bottom: 18px;
      }
      #pos-auth-pin {
        width: 100%;
        padding: 12px;
        font-size: 20px;
        letter-spacing: 6px;
        text-align: center;
        border-radius: 8px;
        border: 1px solid rgba(137, 241, 255, 0.3);
        background: #0b1b2b;
        color: #e6f8ff;
        margin-bottom: 10px;
        outline: none;
      }
      #pos-auth-pin:focus {
        border-color: #89f1ff;
      }
      #pos-auth-error {
        min-height: 18px;
        font-size: 13px;
        color: #ff6b6b;
        margin-bottom: 10px;
      }
      #pos-auth-gate .auth-keypad {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
        margin-bottom: 16px;
        width: 100%;
      }
      #pos-auth-gate .auth-kp {
        width: 100%;
        height: 48px;
        padding: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        font-weight: 600;
        border-radius: 8px;
        border: 1px solid rgba(137, 241, 255, 0.16);
        background: #0b1b2b;
        color: #e6f8ff;
        cursor: pointer;
        box-sizing: border-box;
        transition: background 0.12s, transform 0.08s;
      }
      .auth-kp:hover { background: #132c45; }
      .auth-kp:active { transform: scale(0.97); }
      .auth-actions {
        display: flex;
        gap: 10px;
      }
      .auth-btn {
        flex: 1;
        padding: 11px 14px;
        border-radius: 8px;
        border: 1px solid rgba(137, 241, 255, 0.25);
        background: #0b1b2b;
        color: #e6f8ff;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .auth-btn.primary {
        background: #0b76ff;
        border-color: #0b76ff;
        color: #fff;
      }
      .auth-btn.primary:hover { background: #065ed6; }
      .auth-hint {
        margin-top: 14px;
        font-size: 12px;
        color: #9fd7ff;
        opacity: 0.85;
      }
      .sidebar-lock-btn {
        margin-top: auto;
        margin-bottom: 18px;
        padding: 8px 10px;
        width: 72px;
        border-radius: 10px;
        border: 1px solid rgba(137, 241, 255, 0.25);
        background: #0b1b2b;
        color: #9fd7ff;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        text-align: center;
      }
      .sidebar-lock-btn:hover {
        background: #132c45;
        color: #fff;
      }
    `;
    document.head.appendChild(style);
  }

  function addSidebarLockButton() {
    const sidebar = document.querySelector('.sidebar');
    if (!sidebar || sidebar.querySelector('.sidebar-lock-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sidebar-lock-btn';
    btn.title = 'Lock Admin Session';
    btn.textContent = 'Lock';
    btn.addEventListener('click', lock);
    sidebar.appendChild(btn);
  }

  async function requireAdmin() {
    injectStyles();

    if (isUnlocked()) {
      addSidebarLockButton();
      return true;
    }

    const main = document.querySelector('.main-content');
    if (!main) return false;

    main.classList.add('pos-auth-locked');

    const gate = document.createElement('div');
    gate.id = 'pos-auth-gate';
    gate.innerHTML = `
      <h2>Admin Access Required</h2>
      <div class="auth-sub">Enter admin PIN to access this page</div>
      <input id="pos-auth-pin" type="password" inputmode="numeric" autocomplete="off" placeholder="••••" />
      <div id="pos-auth-error" role="alert"></div>
      <div class="auth-keypad">
        <button type="button" class="auth-kp" data-key="7">7</button>
        <button type="button" class="auth-kp" data-key="8">8</button>
        <button type="button" class="auth-kp" data-key="9">9</button>
        <button type="button" class="auth-kp" data-key="4">4</button>
        <button type="button" class="auth-kp" data-key="5">5</button>
        <button type="button" class="auth-kp" data-key="6">6</button>
        <button type="button" class="auth-kp" data-key="1">1</button>
        <button type="button" class="auth-kp" data-key="2">2</button>
        <button type="button" class="auth-kp" data-key="3">3</button>
        <button type="button" class="auth-kp" data-key="clear">C</button>
        <button type="button" class="auth-kp" data-key="0">0</button>
        <button type="button" class="auth-kp" data-key="back">⌫</button>
      </div>
      <div class="auth-actions">
        <a href="billing.html" class="auth-btn">Back</a>
        <button type="button" id="pos-auth-submit" class="auth-btn primary">Unlock</button>
      </div>
      <div id="pos-auth-hint" class="auth-hint"></div>
    `;
    main.appendChild(gate);

    const input = document.getElementById('pos-auth-pin');
    const errorEl = document.getElementById('pos-auth-error');
    const submitBtn = document.getElementById('pos-auth-submit');
    const hintEl = document.getElementById('pos-auth-hint');

    try {
      const cfg = await getPinConfig();
      if (cfg && cfg.isDefault) {
        hintEl.textContent = 'Default Admin PIN: ' + DEFAULT_PIN;
      }
    } catch (e) {}

    input.focus();

    gate.querySelectorAll('.auth-kp').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-key');
        errorEl.textContent = '';
        if (key === 'clear') {
          input.value = '';
        } else if (key === 'back') {
          input.value = input.value.slice(0, -1);
        } else {
          input.value += key;
        }
        input.focus();
      });
    });

    async function attemptUnlock() {
      const val = (input.value || '').trim();
      if (!val) {
        errorEl.textContent = 'Please enter the admin PIN';
        input.focus();
        return;
      }
      submitBtn.disabled = true;
      try {
        const valid = await verifyPin(val);
        if (valid) {
          setUnlocked(true);
          gate.remove();
          main.classList.remove('pos-auth-locked');
          addSidebarLockButton();
        } else {
          errorEl.textContent = 'Incorrect PIN. Please try again.';
          input.value = '';
          input.focus();
        }
      } catch (err) {
        errorEl.textContent = 'Verification failed';
      } finally {
        submitBtn.disabled = false;
      }
    }

    submitBtn.addEventListener('click', attemptUnlock);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        attemptUnlock();
      }
    });

    return false;
  }

  global.PosAuth = {
    requireAdmin,
    verifyPin,
    changePin,
    isUnlocked,
    lock
  };
})(window);
