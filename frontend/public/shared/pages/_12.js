(function () {
  const { api, toast, setToken, navigate } = window.Stitch || {};
  if (!api) return;

  function openOverlay(title, content) {
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '100000';
    overlay.style.background = 'rgba(0,0,0,.7)';
    overlay.style.backdropFilter = 'blur(10px)';
    overlay.innerHTML = `
      <div style="position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:min(900px,92vw); height:min(78vh,820px); background:rgba(2,6,23,.92); border:1px solid rgba(148,163,184,.18); border-radius:16px; display:flex; flex-direction:column; overflow:hidden;">
        <div style="display:flex; align-items:center; justify-content:space-between; padding:12px 14px; border-bottom:1px solid rgba(148,163,184,.12); color:#e2e8f0;">
          <div style="font-weight:700;">${title}</div>
          <button id="close" style="padding:8px 10px; border-radius:10px; background:rgba(148,163,184,.12); border:1px solid rgba(148,163,184,.18); color:#e2e8f0; cursor:pointer;">关闭</button>
        </div>
        <pre style="margin:0; padding:14px; overflow:auto; color:#cbd5e1; font-size:12px; line-height:1.55; white-space:pre-wrap;"></pre>
      </div>
    `;
    overlay.querySelector('pre').textContent = content || '';
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });
    overlay.querySelector('#close').addEventListener('click', () => overlay.remove());
    document.body.appendChild(overlay);
  }

  function $(sel, root = document) {
    return root.querySelector(sel);
  }

  function on(el, evt, handler) {
    if (!el) return;
    el.addEventListener(evt, handler);
  }

  async function doLogin() {
    const identifier = $('#login-email')?.value?.trim();
    const password = $('#login-password')?.value || '';
    if (!identifier || !password) {
      toast('请输入账号与密码', 'error');
      return;
    }
    try {
      const res = await api('/api/auth/login', { method: 'POST', body: { identifier, password } });
      setToken(res.token);
      toast(`欢迎，${res.user.username}`, 'success');
      navigate('factory');
    } catch (e) {
      toast('登录失败：账号或密码不正确', 'error');
    }
  }

  async function doRegister() {
    const username = $('#register-username')?.value?.trim();
    const email = $('#register-email')?.value?.trim();
    const password = $('#register-password')?.value || '';
    const confirm = $('#register-confirm')?.value || '';

    if (!username || !password) {
      toast('请输入用户名与密码', 'error');
      return;
    }
    if (password !== confirm) {
      toast('两次输入的密码不一致', 'error');
      return;
    }
    try {
      const res = await api('/api/auth/register', { method: 'POST', body: { username, email: email || undefined, password } });
      setToken(res.token);
      toast(`注册成功，欢迎 ${res.user.username}`, 'success');
      navigate('factory');
    } catch (e) {
      toast('注册失败：用户名/邮箱可能已存在', 'error');
    }
  }

  // Wire primary buttons by text (keep DOM unchanged)
  const buttons = Array.from(document.querySelectorAll('button'));
  const loginBtn = document.querySelector('#login-form button[type="submit"]')
    || buttons.find((b) => b.textContent?.includes('立即登录'))
    || buttons.find((b) => b.textContent?.trim() === '登录');
  const registerBtn = buttons.find((b) => b.textContent?.includes('创建账户') || b.textContent?.includes('立即注册'));

  on(loginBtn, 'click', (e) => {
    e.preventDefault();
    doLogin();
  });
  on(registerBtn, 'click', (e) => {
    e.preventDefault();
    doRegister();
  });

  // Links that are placeholders in prototype
  const links = Array.from(document.querySelectorAll('a[href="#"]'));
  for (const a of links) {
    if (a.textContent?.includes('忘记密码')) {
      on(a, 'click', async (e) => {
        e.preventDefault();
        const identifier = $('#login-email')?.value?.trim() || prompt('请输入用户名或邮箱') || '';
        if (!identifier.trim()) return toast('请输入用户名或邮箱', 'error');
        try {
          const res = await api('/api/auth/forgot-password', { method: 'POST', body: { identifier } });
          const txt = `已创建重置请求：\n\n- reset_token: ${res.reset.token}\n- expires_at: ${res.reset.expires_at}\n\n说明：本系统未配置真实邮件服务，因此此页面直接展示重置凭证；你可以复制 token 用于后续重置流程。`;
          openOverlay('忘记密码 / 重置凭证', txt);
          toast('已生成重置凭证', 'success');
        } catch {
          toast('创建重置凭证失败', 'error');
        }
      });
    } else if (a.textContent?.includes('服务条款') || a.textContent?.includes('隐私政策')) {
      on(a, 'click', async (e) => {
        e.preventDefault();
        const isTerms = a.textContent?.includes('服务条款');
        try {
          const res = await fetch(isTerms ? '/api/legal/terms' : '/api/legal/privacy').then((r) => r.json());
          openOverlay(`${res.title}（更新：${res.updated_at}）`, res.content || '');
        } catch {
          toast('加载失败', 'error');
        }
      });
    }
  }

  // Allow Enter to submit in active tab
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const loginActive = document.getElementById('loginContent')?.classList?.contains('active');
    if (loginActive) doLogin();
    else doRegister();
  });

  // Pre-fill demo account for convenience (no visual changes unless user focuses)
  const idInput = $('#login-email');
  const pwInput = $('#login-password');
  if (idInput && !idInput.value) idInput.value = 'demo';
  if (pwInput && !pwInput.value) pwInput.value = 'demo123456';

  /**
   * 计算密码强度评分（1-4）
   * - 基于密码长度（0-3分）
   * - 基于字符类型多样性（0-4分：小写、大写、数字、特殊字符）
   * - 返回 1-4 的强度等级
   */
  function scorePassword(pwd) {
    if (!pwd) return 0;
    
    // 长度分数：每3个字符1分，最多3分
    const lengthScore = Math.min(3, Math.floor(pwd.length / 3));
    
    // 字符类型分数：根据包含的字符类型计算（最多4分）
    const hasLower = /[a-z]/.test(pwd);
    const hasUpper = /[A-Z]/.test(pwd);
    const hasNumber = /[0-9]/.test(pwd);
    const hasSpecial = /[^A-Za-z0-9]/.test(pwd);
    const typeScore = [hasLower, hasUpper, hasNumber, hasSpecial].filter(Boolean).length;
    
    // 总分 = 长度分 + 类型分，映射到 1-4 的等级
    const totalScore = lengthScore + typeScore;
    return Math.min(4, Math.max(1, Math.ceil(totalScore / 2)));
  }

  /**
   * 实时更新密码强度显示
   */
  function updatePasswordStrength() {
    const pwdInput = $('#register-password');
    const bars = document.querySelectorAll('#pwd-strength-bars div');
    const text = $('#pwd-strength-text');
    
    if (!pwdInput || !bars.length || !text) return;
    
    const pwd = pwdInput.value;
    const level = scorePassword(pwd);
    
    // 强度标签和配色方案
    const labels = ['弱', '一般', '良好', '强'];
    const colors = [
      'rgba(239,68,68,0.6)',            // 弱 - 红色
      'rgba(245,158,11,0.6)',           // 一般 - 黄色
      'rgba(34,197,94,0.6)',            // 良好 - 绿色
      'linear-gradient(90deg,#34c759,#00d4ff)' // 强 - 青绿色渐变
    ];
    
    // 更新进度条
    bars.forEach((bar, idx) => {
      if (idx < level) {
        bar.style.background = colors[level - 1];
        bar.style.boxShadow = level === 4 ? '0 0 6px rgba(52, 199, 89, 0.4)' : 'none';
      } else {
        bar.style.background = 'rgba(255,255,255,0.08)';
        bar.style.boxShadow = 'none';
      }
    });
    
    // 更新文字提示和颜色
    if (pwd) {
      text.textContent = `强度：${labels[level - 1]}`;
      text.style.color = [
        'rgba(239,68,68,0.8)',
        'rgba(245,158,11,0.8)',
        'rgba(34,197,94,0.8)',
        'rgba(52,199,89,0.8)'
      ][level - 1];
    } else {
      text.textContent = '强度：未输入';
      text.style.color = '#6b7280';
    }
  }

  /**
   * 初始化密码强度检测
   * 为注册密码输入框绑定实时监听事件
   */
  function initPasswordStrengthDetection() {
    const regPassword = $('#register-password');
    if (regPassword) {
      // 初始更新
      updatePasswordStrength();
      // 实时监听输入
      on(regPassword, 'input', updatePasswordStrength);
      on(regPassword, 'change', updatePasswordStrength);
    }
  }

  // 在 DOM 就绪时初始化密码强度检测
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPasswordStrengthDetection);
  } else {
    initPasswordStrengthDetection();
  }
})();

