(function () {
  const { api, toast, navigate } = window.Stitch || {};
  if (!api) return;

  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const qs = (sel, root = document) => root.querySelector(sel);
  const setText = (el, v) => {
    if (el) el.textContent = v;
  };

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));

  // Top buttons (use data-action to avoid文字乱码)
  const regen = document.querySelector('[data-action="regen"]');
  const exportAudit = document.querySelector('[data-action="export-audit"]');
  const viewLogs = document.querySelector('[data-action="view-logs"]');
  const copyBtn = document.querySelector('[data-action="copy-text"]');
  const fullscreenBtn = document.querySelector('[data-action="fullscreen"]');
  const feedbackUpBtn = document.querySelector('[data-action="feedback-up"]');
  const feedbackDownBtn = document.querySelector('[data-action="feedback-down"]');
  const taskSelectBtn = document.querySelector('[data-action="select-task"]');

  const state = {
    activeDraftIndex: 0,
    currentJobId: '',
    currentJob: null,
    currentUser: null,
    requestSeq: 0,
  };

  function getStoredToken() {
    return localStorage.getItem('stitch_token') || localStorage.getItem('auth_token') || '';
  }

  function getStoredJobKey(userId) {
    return userId ? `stitch_last_job_id:${userId}` : '';
  }

  function rememberJobId(jobId, userId = state.currentUser?.id || '') {
    if (!jobId) return;
    localStorage.setItem('stitch_last_job_id', jobId);
    const storageKey = getStoredJobKey(userId);
    if (storageKey) {
      localStorage.setItem(storageKey, jobId);
    }
  }

  function readRememberedJobId(userId = state.currentUser?.id || '') {
    const storageKey = getStoredJobKey(userId);
    return storageKey ? localStorage.getItem(storageKey) || '' : '';
  }

  async function fetchLatestJobId() {
    try {
      const res = await api('/api/jobs/archive?page=1&pageSize=1&status=all');
      return Array.isArray(res?.items) && res.items[0]?.id ? String(res.items[0].id) : '';
    } catch {
      return '';
    }
  }

  async function resolveInitialJobId(forceId = '') {
    const explicitId = String(forceId || '').trim();
    if (explicitId) return explicitId;

    const hashId = getJobIdFromHash();
    if (hashId) return hashId;

    const rememberedId = readRememberedJobId();
    if (rememberedId) return rememberedId;

    return fetchLatestJobId();
  }

  function renderCurrentUser(user) {
    state.currentUser = user || null;
    const nameEl = document.querySelector('[data-purpose="tasktrace-user-name"]');
    const roleEl = document.querySelector('[data-purpose="tasktrace-user-role"]');
    if (!nameEl || !roleEl) return;
    nameEl.textContent = user?.username || user?.email || '访客';
    roleEl.textContent = user?.email || (user ? '已登录' : '未登录');
  }

  async function hydrateCurrentUser() {
    if (!getStoredToken()) {
      renderCurrentUser(null);
      return null;
    }
    try {
      const res = await api('/api/me');
      const user = res?.user || res || null;
      renderCurrentUser(user);
      return user;
    } catch {
      renderCurrentUser(null);
      return null;
    }
  }

  async function ensureAuthReady() {
    const token = getStoredToken();
    if (!token) {
      renderCurrentUser(null);
      return null;
    }
    const user = state.currentUser || await hydrateCurrentUser();
    return user || null;
  }

  function openLogOverlay(lines) {
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '100000';
    overlay.style.background = 'rgba(0,0,0,.7)';
    overlay.style.backdropFilter = 'blur(8px)';
    overlay.innerHTML = `
      <div style="position:absolute; right:16px; top:16px;">
        <button id="closeOverlay" style="padding:10px 12px; border-radius:12px; background:rgba(15,23,42,.9); border:1px solid rgba(148,163,184,.25); color:#e2e8f0; cursor:pointer;">关闭</button>
      </div>
      <pre style="position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:min(900px,92vw); height:min(70vh,700px); overflow:auto; padding:16px; border-radius:16px; background:rgba(2,6,23,.92); border:1px solid rgba(148,163,184,.18); color:#cbd5e1; font-size:12px; line-height:1.5; white-space:pre-wrap;"></pre>
    `;
    overlay.querySelector('pre').textContent = (lines || []).join('\n') || '（暂无日志）';
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) overlay.remove();
    });
    overlay.querySelector('#closeOverlay').addEventListener('click', () => overlay.remove());
    document.body.appendChild(overlay);
  }

  function openFeedbackModal({ initialValue = 'down', onSubmit } = {}) {
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '100000';
    overlay.style.background = 'radial-gradient(circle at top left, rgba(212,163,115,.22), transparent 34%), radial-gradient(circle at top right, rgba(148,163,184,.18), transparent 28%), rgba(0,0,0,.72)';
    overlay.style.backdropFilter = 'blur(18px) saturate(150%)';
    overlay.style.webkitBackdropFilter = 'blur(18px) saturate(150%)';
    overlay.innerHTML = `
      <div style="position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:min(720px,92vw);">
        <div style="position:relative; overflow:hidden; border-radius:28px; border:1px solid rgba(255,255,255,.16); background:linear-gradient(180deg, rgba(15,23,42,.88), rgba(2,6,23,.78)); box-shadow:0 24px 80px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.08);">
          <div style="position:absolute; inset:-20% auto auto -10%; width:220px; height:220px; border-radius:50%; background:radial-gradient(circle, rgba(212,163,115,.30), transparent 68%); filter:blur(6px); pointer-events:none;"></div>
          <div style="position:absolute; right:-8%; bottom:-20%; width:260px; height:260px; border-radius:50%; background:radial-gradient(circle, rgba(125,211,252,.20), transparent 68%); filter:blur(8px); pointer-events:none;"></div>
          <div style="position:relative; display:flex; align-items:flex-start; justify-content:space-between; gap:16px; padding:18px 20px 14px; border-bottom:1px solid rgba(255,255,255,.08);">
            <div>
              <div style="font-size:18px; font-weight:700; color:#f8fafc; letter-spacing:.02em;">反馈内容</div>
              <div style="margin-top:6px; font-size:12px; color:#cbd5e1; line-height:1.55;">请选择反馈类型并补充具体建议，系统会把反馈直接写回闭环流程。</div>
            </div>
            <button type="button" data-feedback-close style="flex:0 0 auto; padding:8px 12px; border-radius:999px; border:1px solid rgba(255,255,255,.14); background:rgba(255,255,255,.08); color:#e2e8f0; cursor:pointer; backdrop-filter:blur(12px); -webkit-backdrop-filter:blur(12px);">关闭</button>
          </div>
          <div style="position:relative; padding:18px 20px 20px; display:grid; gap:16px;">
            <div>
              <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:10px; color:#e2e8f0; font-size:13px; font-weight:600;">
                <span>反馈类型</span>
                <span style="font-size:12px; color:#94a3b8; font-weight:500;">选择本次反馈的方向</span>
              </div>
              <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10px;">
                <button type="button" data-feedback-value="up" style="padding:12px 14px; border-radius:18px; border:1px solid rgba(255,255,255,.12); background:rgba(255,255,255,.06); color:#e2e8f0; text-align:left; cursor:pointer; transition:all .2s ease;">
                  <div style="font-size:13px; font-weight:700;">有帮助</div>
                  <div style="margin-top:4px; font-size:12px; color:#94a3b8;">这版结果可继续沿用</div>
                </button>
                <button type="button" data-feedback-value="down" style="padding:12px 14px; border-radius:18px; border:1px solid rgba(255,255,255,.12); background:rgba(255,255,255,.06); color:#e2e8f0; text-align:left; cursor:pointer; transition:all .2s ease;">
                  <div style="font-size:13px; font-weight:700;">需改进</div>
                  <div style="margin-top:4px; font-size:12px; color:#94a3b8;">这版结果需要调整</div>
                </button>
              </div>
            </div>
            <label style="display:grid; gap:10px; color:#e2e8f0; font-size:13px; font-weight:600;">
              <span>反馈内容</span>
              <textarea data-feedback-input rows="6" placeholder="例如：标题可以更直接一点，增加明确利益点；小红书版本补充更具体的场景描述。" style="width:100%; resize:vertical; min-height:160px; border-radius:22px; border:1px solid rgba(255,255,255,.12); background:rgba(2,6,23,.58); color:#f8fafc; padding:14px 16px; font-size:14px; line-height:1.6; outline:none; box-shadow:inset 0 1px 0 rgba(255,255,255,.04); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px);"></textarea>
            </label>
            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
              <div style="font-size:12px; color:#94a3b8;">支持 <span style="color:#e2e8f0;">Ctrl/⌘ + Enter</span> 快速提交</div>
              <div style="display:flex; align-items:center; gap:10px;">
                <button type="button" data-feedback-cancel style="padding:10px 14px; border-radius:999px; border:1px solid rgba(255,255,255,.14); background:rgba(255,255,255,.06); color:#e2e8f0; cursor:pointer;">取消</button>
                <button type="button" data-feedback-submit style="padding:10px 16px; border-radius:999px; border:1px solid rgba(212,163,115,.38); background:linear-gradient(135deg, rgba(212,163,115,.95), rgba(245,158,11,.82)); color:#1f1308; font-weight:700; cursor:pointer; box-shadow:0 12px 28px rgba(212,163,115,.20);">提交反馈</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const close = () => {
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    };

    const textarea = overlay.querySelector('[data-feedback-input]');
    const submitBtn = overlay.querySelector('[data-feedback-submit]');
    const cancelBtn = overlay.querySelector('[data-feedback-cancel]');
    const closeBtn = overlay.querySelector('[data-feedback-close]');
    const valueButtons = Array.from(overlay.querySelectorAll('[data-feedback-value]'));
    let selectedValue = initialValue;

    const syncValueButtons = () => {
      valueButtons.forEach((button) => {
        const active = button.dataset.feedbackValue === selectedValue;
        button.style.borderColor = active ? 'rgba(212,163,115,.55)' : 'rgba(255,255,255,.12)';
        button.style.background = active ? 'linear-gradient(135deg, rgba(212,163,115,.22), rgba(255,255,255,.08))' : 'rgba(255,255,255,.06)';
        button.style.boxShadow = active ? '0 10px 24px rgba(212,163,115,.12)' : 'none';
      });
    };

    const submit = async () => {
      const reason = String(textarea?.value || '').trim();
      if (!reason) {
        toast?.('请先输入反馈内容', 'info');
        textarea?.focus();
        return;
      }
      close();
      await onSubmit?.({ reason, value: selectedValue });
    };

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        submit();
      }
    };

    valueButtons.forEach((button) => {
      button.addEventListener('click', () => {
        selectedValue = button.dataset.feedbackValue || selectedValue;
        syncValueButtons();
      });
    });

    submitBtn?.addEventListener('click', submit);
    cancelBtn?.addEventListener('click', close);
    closeBtn?.addEventListener('click', close);
    textarea?.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        submit();
      }
    });
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });

    syncValueButtons();
    document.addEventListener('keydown', onKeyDown);
    document.body.appendChild(overlay);
    setTimeout(() => textarea?.focus(), 0);
  }

  function getLoop(job) {
    return job?.loop || job?.output?.loop || job?.feedback_summary?.loop || {
      phase: 'feedback',
      status_label: '等待反馈',
      total_signals: 0,
      counts: {},
      signals: [],
    };
  }

  function dimensionLabel(key) {
    return {
      copy: '文案方向',
      platform: '平台适配',
      growth: '私域建议',
      visual: '视觉呈现',
    }[key] || '文案方向';
  }

  function formatInputText(value, fallback = '—') {
    const text = String(value || '').trim();
    return text || fallback;
  }

  function formatInputChips(values) {
    const items = Array.isArray(values) ? values : [];
    return items.filter(Boolean).map((item) => `<span class="rounded-full border border-slate-700 bg-slate-900/70 px-2 py-1 text-[10px] text-slate-300">${escapeHtml(String(item))}</span>`).join('');
  }

  function renderInputReview(job) {
    const input = job?.input || {};
    const merchant = formatInputText(input.merchant || input.merchant_name || input.brand || input.merchant_id);
    const goods = formatInputText(input.goods || input.product || input.title);
    const campaign = formatInputText(input.campaign || input.activity || input.project);
    const goal = formatInputText(input.goal || input.note || input.summary);
    const audience = formatInputText(input.audience || input.target_audience || input.user_group);
    const style = formatInputText(input.style || input.voice || input.tone);
    const note = formatInputText(input.note || input.constraint || input.brief);
    const platforms = Array.isArray(input.platforms) ? input.platforms : [];
    const regeneration = input.regeneration
      ? `来源于 ${formatInputText(input.regeneration.source_job_name || input.regeneration.source_job_id)}，第 ${Number(input.regeneration.regen_count || 0)} 次再生成`
      : '原始任务输入';

    setText(document.querySelector('[data-bind="input-merchant"]'), merchant);
    setText(document.querySelector('[data-bind="input-context"]'), [goods, campaign].filter((item) => item && item !== '—').join(' · ') || '—');
    setText(document.querySelector('[data-bind="input-goal"]'), goal);
    setText(document.querySelector('[data-bind="input-audience"]'), audience);
    setText(document.querySelector('[data-bind="input-style"]'), style);
    setText(document.querySelector('[data-bind="input-note"]'), note);
    setText(document.querySelector('[data-bind="input-regeneration"]'), regeneration);

    const platformsHost = document.querySelector('[data-bind="input-platforms"]');
    if (platformsHost) {
      platformsHost.innerHTML = platforms.length
        ? formatInputChips(platforms.map((platform) => platform || '多平台'))
        : '<span class="text-slate-500 text-xs">未指定平台</span>';
    }
  }

  function openTaskPickerModal() {
    if (!getStoredToken()) {
      toast?.('请先登录后再选择历史任务', 'info');
      navigate?.('auth');
      return;
    }

    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '100000';
    overlay.style.background = 'radial-gradient(circle at top left, rgba(212,163,115,.20), transparent 32%), radial-gradient(circle at top right, rgba(14,165,233,.12), transparent 30%), rgba(0,0,0,.72)';
    overlay.style.backdropFilter = 'blur(16px) saturate(140%)';
    overlay.style.webkitBackdropFilter = 'blur(16px) saturate(140%)';
    overlay.innerHTML = `
      <div style="position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:min(920px,92vw); height:min(78vh,760px);">
        <div style="display:flex; flex-direction:column; height:100%; overflow:hidden; border-radius:28px; border:1px solid rgba(255,255,255,.14); background:linear-gradient(180deg, rgba(15,23,42,.94), rgba(2,6,23,.88)); box-shadow:0 28px 90px rgba(0,0,0,.45);">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:16px; padding:18px 20px 14px; border-bottom:1px solid rgba(255,255,255,.08);">
            <div>
              <div style="font-size:18px; font-weight:700; color:#f8fafc;">选择指定任务</div>
              <div style="margin-top:6px; font-size:12px; color:#cbd5e1; line-height:1.55;">从历史任务里直接打开任意一条任务追踪页面，不再依赖上一轮或下一轮跳转。</div>
            </div>
            <button type="button" data-picker-close style="flex:0 0 auto; padding:8px 12px; border-radius:999px; border:1px solid rgba(255,255,255,.14); background:rgba(255,255,255,.08); color:#e2e8f0; cursor:pointer;">关闭</button>
          </div>
          <div style="padding:16px 20px; display:grid; gap:12px; flex:1; min-height:0;">
            <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
              <input data-picker-search type="text" placeholder="搜索任务名称或任务编号" style="flex:1; min-width:220px; padding:10px 14px; border-radius:14px; border:1px solid rgba(255,255,255,.12); background:rgba(2,6,23,.58); color:#f8fafc; outline:none;" />
              <button type="button" data-picker-submit style="padding:10px 14px; border-radius:999px; border:1px solid rgba(212,163,115,.38); background:linear-gradient(135deg, rgba(212,163,115,.95), rgba(245,158,11,.82)); color:#1f1308; font-weight:700; cursor:pointer;">搜索</button>
            </div>
            <div data-picker-meta class="flex items-center justify-between gap-3 text-xs text-slate-500">
              <span>正在加载任务列表...</span>
              <span>当前任务会高亮显示</span>
            </div>
            <div data-picker-list class="min-h-0 flex-1 overflow-y-auto custom-scrollbar space-y-2"></div>
            <div class="flex items-center justify-between gap-3 text-xs text-slate-500">
              <span data-picker-count>0 条任务</span>
              <div class="flex items-center gap-2">
                <button type="button" data-picker-prev style="padding:8px 12px; border-radius:999px; border:1px solid rgba(148,163,184,.18); background:rgba(255,255,255,.05); color:#e2e8f0;">上一页</button>
                <button type="button" data-picker-next style="padding:8px 12px; border-radius:999px; border:1px solid rgba(148,163,184,.18); background:rgba(255,255,255,.05); color:#e2e8f0;">下一页</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const searchInput = overlay.querySelector('[data-picker-search]');
    const searchBtn = overlay.querySelector('[data-picker-submit]');
    const closeBtn = overlay.querySelector('[data-picker-close]');
    const listHost = overlay.querySelector('[data-picker-list]');
    const metaHost = overlay.querySelector('[data-picker-meta] span');
    const countHost = overlay.querySelector('[data-picker-count]');
    const prevBtn = overlay.querySelector('[data-picker-prev]');
    const nextBtn = overlay.querySelector('[data-picker-next]');

    const pickerState = {
      q: '',
      page: 1,
      pageSize: 8,
      total: 0,
      loading: false,
    };

    const close = () => {
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    };

    const load = async () => {
      if (pickerState.loading) return;
      pickerState.loading = true;
      if (metaHost) metaHost.textContent = '正在加载任务列表...';
      try {
        const params = new URLSearchParams({ q: pickerState.q, page: String(pickerState.page), pageSize: String(pickerState.pageSize), status: 'all' });
        const res = await api(`/api/jobs/archive?${params.toString()}`);
        const items = Array.isArray(res.items) ? res.items : [];
        pickerState.total = Number(res.total || 0);
        if (countHost) countHost.textContent = `${pickerState.total} 条任务`;
        if (metaHost) metaHost.textContent = pickerState.q ? `搜索“${pickerState.q}”` : '显示最近任务';

        const maxPage = Math.max(1, Math.ceil(pickerState.total / pickerState.pageSize));
        prevBtn.disabled = pickerState.page <= 1;
        nextBtn.disabled = pickerState.page >= maxPage;
        prevBtn.style.opacity = prevBtn.disabled ? '.45' : '1';
        nextBtn.style.opacity = nextBtn.disabled ? '.45' : '1';

        listHost.innerHTML = items.length
          ? items.map((item) => {
              const active = item.id === state.currentJobId;
              const tone = active ? 'border-primary/40 bg-primary/10' : 'border-slate-800 bg-slate-950/45';
              return `
                <button type="button" data-job-id="${escapeHtml(item.id)}" class="w-full text-left rounded-2xl border ${tone} px-4 py-3 transition-colors hover:border-primary/40 hover:bg-primary/10">
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="text-sm font-semibold text-slate-100 truncate">${escapeHtml(item.task_no || item.id)}</span>
                        ${active ? '<span class="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">当前</span>' : ''}
                      </div>
                      <div class="mt-1 text-sm text-slate-300 truncate">${escapeHtml(item.title || '未命名任务')}</div>
                      <div class="mt-2 text-[11px] text-slate-500">${escapeHtml(item.completed_at || '')}</div>
                    </div>
                    <span class="rounded-full border border-slate-700 bg-slate-900/70 px-2 py-1 text-[10px] text-slate-300">${escapeHtml(item.status || 'unknown')}</span>
                  </div>
                </button>
              `;
            }).join('')
          : '<div class="rounded-2xl border border-dashed border-slate-800 bg-slate-950/30 p-4 text-sm text-slate-500">没有找到任务，请换个关键词或刷新列表。</div>';

        listHost.querySelectorAll('[data-job-id]').forEach((button) => {
          button.addEventListener('click', () => {
            const jobId = button.dataset.jobId;
            if (!jobId) return;
            close();
            openJobById(jobId);
          });
        });
      } catch (err) {
        const status = Number(err?.status || 0);
        if (status === 401) {
          if (metaHost) metaHost.textContent = '登录已失效，请重新登录';
          toast?.('登录已失效，请重新登录后再查看历史任务', 'error');
          close();
          navigate?.('auth');
          return;
        }
        if (metaHost) metaHost.textContent = '任务列表加载失败';
        toast?.(err?.message || '加载任务列表失败', 'error');
      } finally {
        pickerState.loading = false;
      }
    };

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        pickerState.q = String(searchInput?.value || '').trim();
        pickerState.page = 1;
        load();
      }
    };

    searchBtn?.addEventListener('click', () => {
      pickerState.q = String(searchInput?.value || '').trim();
      pickerState.page = 1;
      load();
    });
    searchInput?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        pickerState.q = String(searchInput?.value || '').trim();
        pickerState.page = 1;
        load();
      }
    });
    prevBtn?.addEventListener('click', () => {
      if (pickerState.page <= 1) return;
      pickerState.page -= 1;
      load();
    });
    nextBtn?.addEventListener('click', () => {
      const maxPage = Math.max(1, Math.ceil(pickerState.total / pickerState.pageSize));
      if (pickerState.page >= maxPage) return;
      pickerState.page += 1;
      load();
    });
    closeBtn?.addEventListener('click', close);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });

    document.addEventListener('keydown', onKeyDown);
    document.body.appendChild(overlay);
    setTimeout(() => searchInput?.focus(), 0);
    load();
  }

  function getJobIdFromHash() {
    const match = String(location.hash || '').match(/job=([^&]+)/i);
    return match ? decodeURIComponent(match[1]) : '';
  }

  function normalizeDrafts(job) {
    return Array.isArray(job?.output?.drafts) ? job.output.drafts.filter((draft) => draft && typeof draft === 'object') : [];
  }

  function stageCounts(stages = {}) {
    const strategy = stages.strategy?.output || {};
    const content = stages.content_generation?.output || {};
    const platform = stages.platform_adaptation?.output || {};
    const growth = stages.growth?.output || {};
    const optimization = stages.optimization?.output || {};

    return {
      strategy: {
        selling_points: Array.isArray(strategy.selling_points) ? strategy.selling_points.length : 0,
        cadence: Array.isArray(strategy.cadence) ? strategy.cadence.length : 0,
        keywords: Array.isArray(strategy.keywords) ? strategy.keywords.length : 0,
      },
      content: {
        versions: Object.keys(content.versions || {}).length,
        drafts: Array.isArray(content.drafts) ? content.drafts.length : 0,
      },
      platform: {
        platforms: Array.isArray(platform.platforms) ? platform.platforms.length : 0,
        drafts: Array.isArray(platform.drafts) ? platform.drafts.length : 0,
      },
      growth: {
        suggestions: Array.isArray(growth.suggestions) ? growth.suggestions.length : 0,
        next_steps: Array.isArray(growth.next_steps) ? growth.next_steps.length : 0,
      },
      optimization: {
        tips: Array.isArray(optimization.tips) ? optimization.tips.length : 0,
        ab_hypotheses: Array.isArray(optimization.ab_hypotheses) ? optimization.ab_hypotheses.length : 0,
      },
    };
  }

  function renderStageSummary(job) {
    const host = document.querySelector('[data-stage-summary]');
    if (!host) return;
    const stages = stageCounts(job?.output?.stages || {});
    const items = [
      ['策略', stages.strategy.selling_points + stages.strategy.keywords, `${stages.strategy.cadence} 个节奏`],
      ['内容', stages.content.versions + stages.content.drafts, `${stages.content.drafts} 条草稿`],
      ['平台', stages.platform.platforms + stages.platform.drafts, `${stages.platform.platforms} 个平台`],
      ['私域', stages.growth.suggestions + stages.growth.next_steps, `${stages.growth.suggestions} 条建议`],
      ['优化', stages.optimization.tips + stages.optimization.ab_hypotheses, `${stages.optimization.tips} 条优化`],
    ];
    host.innerHTML = items.map(([label, value, note]) => `
      <div class="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
        <div class="flex items-center justify-between gap-3">
          <span class="text-xs font-bold text-slate-200">${label}</span>
          <span class="text-xs text-primary">${value}</span>
        </div>
        <div class="mt-1 text-[11px] text-slate-500">${note}</div>
      </div>
    `).join('');
  }

  function renderExperimentSummary(job, comparison) {
    const host = document.querySelector('[data-loop-experiment]');
    if (!host) return;
    const experiment = job?.experiment || null;
    const decision = experiment?.decision || job?.loop?.decision || {};
    const currentScore = Number(decision.best_score || job?.loop?.best_score || 0);
    const compareScore = Number(comparison?.delta_score ?? decision.score_delta_vs_previous ?? 0);
    const previousScore = comparison?.previous?.score ?? decision.compare_with_previous?.previous_best_score ?? null;
    const compareLabel = comparison?.previous ? `${previousScore ?? 0} → ${currentScore} (${compareScore >= 0 ? '+' : ''}${compareScore})` : `${currentScore}`;
    const nextVariable = comparison?.next_variable || decision.next_variable || 'cta_position';
    const keepLabel = comparison?.keep_reason || decision.keep_reason || (decision.should_keep ? '本轮结果建议保留' : '当前结果暂不保留');
    const objective = comparison?.objective || decision.objective || {};
    host.innerHTML = `
      <div class="rounded-xl border border-slate-800 bg-slate-900/50 p-3 space-y-2">
        <div class="flex items-center justify-between gap-3">
          <span class="text-xs font-semibold text-slate-100">${escapeHtml(experiment?.id || job?.loop?.experiment_id || '实验未登记')}</span>
          <span class="text-[10px] px-2 py-1 rounded-full border border-slate-700 bg-slate-800/70 text-slate-300">${escapeHtml(decision.decision_mode || 'manual')}</span>
        </div>
        <div class="grid gap-2 md:grid-cols-3">
          <div class="rounded-lg border border-slate-800 bg-slate-950/50 p-2">
            <div class="text-[10px] text-slate-500 uppercase tracking-widest">主目标</div>
            <div class="mt-1 text-slate-100">${escapeHtml(objective.primary_metric || 'conversion_rate')}</div>
          </div>
          <div class="rounded-lg border border-slate-800 bg-slate-950/50 p-2">
            <div class="text-[10px] text-slate-500 uppercase tracking-widest">当前最佳</div>
            <div class="mt-1 text-slate-100">${escapeHtml(String(decision.best_version_id || '未决出'))}</div>
            <div class="text-[11px] text-slate-400">${escapeHtml(String(decision.best_platform || ''))}</div>
          </div>
          <div class="rounded-lg border border-slate-800 bg-slate-950/50 p-2">
            <div class="text-[10px] text-slate-500 uppercase tracking-widest">评分</div>
            <div class="mt-1 text-slate-100">${escapeHtml(compareLabel)}</div>
          </div>
        </div>
        <div class="rounded-lg border border-slate-800 bg-slate-950/50 p-2 text-[11px] text-slate-300">${escapeHtml(keepLabel)}</div>
        <div class="rounded-lg border border-slate-800 bg-slate-950/50 p-2 text-[11px] text-slate-300">下一轮只改：<span class="text-primary font-semibold">${escapeHtml(nextVariable)}</span></div>
      </div>
    `;
  }

  function renderMerchantProfile(job, profile) {
    const host = document.querySelector('[data-loop-profile]');
    if (!host) return;
    const data = profile?.profile || profile?.profile_json || profile || null;
    const prefs = data?.preferences || {};
    const learning = data?.learning || {};
    if (!data) {
      host.innerHTML = '<div class="rounded-xl border border-dashed border-slate-800 bg-slate-950/30 p-3 text-[11px] text-slate-500">暂无画像数据，完成几轮实验后这里会自动沉淀商家偏好。</div>';
      return;
    }
    const platformMix = Array.isArray(prefs.platform_mix) ? prefs.platform_mix : [];
    const history = Array.isArray(data.history) ? data.history : [];
    host.innerHTML = `
      <div class="grid gap-2 md:grid-cols-2">
        <div class="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div class="text-[10px] text-slate-500 uppercase tracking-widest">语气 / CTA / 价格锚点</div>
          <div class="mt-1 text-slate-200">${escapeHtml(prefs.tone || '自然')} · ${escapeHtml(prefs.cta || '低门槛咨询')} · ${escapeHtml(prefs.price_anchor || '中位价格带')}</div>
        </div>
        <div class="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div class="text-[10px] text-slate-500 uppercase tracking-widest">平台 / 发布时间</div>
          <div class="mt-1 text-slate-200">${escapeHtml(platformMix.join(' / ') || '待学习')} · ${escapeHtml(prefs.publish_window || '午间/晚间')}</div>
        </div>
      </div>
      <div class="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-[11px] text-slate-300">
        最后学习：${escapeHtml(String(learning.last_job_id || '无'))} · 最佳分数：${escapeHtml(String(learning.last_score || 0))} · 保留建议：${learning.keep_recommendation ? '是' : '否'}
      </div>
      <div class="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-[11px] text-slate-400">
        最近记录：${history.length ? history.slice(-3).map((item) => `${escapeHtml(String(item.job_id || ''))}(${escapeHtml(String(item.score ?? 0))})`).join(' / ') : '暂无'}
      </div>
    `;
  }

  function renderFeedbackSummary(job) {
    const host = document.querySelector('[data-feedback-summary]');
    const countEl = document.querySelector('[data-feedback-count]');
    if (!host || !countEl) return;
    const feedbackSummary = job?.feedback_summary || {};
    const total = Number(feedbackSummary.totalSignals || 0);
    const lastFeedback = feedbackSummary.lastFeedback || null;
    const counts = feedbackSummary.counts || {};
    const signals = Array.isArray(feedbackSummary.signals) ? feedbackSummary.signals : [];
    countEl.textContent = `${total} 条`;

    const chips = [
      ['有用', feedbackSummary.upCount || 0],
      ['需改进', feedbackSummary.downCount || 0],
      ['收藏', counts.favorite_draft || 0],
      ['分享', counts.share_job || 0],
      ['导出', counts.export_job_json || 0],
    ].filter(([, value]) => Number(value) > 0);

    const lastText = lastFeedback
      ? `最近反馈：${lastFeedback.value === 'up' ? '有用' : '需改进'}${lastFeedback.reason ? ` · ${lastFeedback.reason}` : ''}`
      : '暂无反馈记录';

    host.innerHTML = `
      <div class="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">${escapeHtml(lastText)}</div>
      <div class="flex flex-wrap gap-2">
        ${chips.length ? chips.map(([label, value]) => `<span class="rounded-full border border-slate-700 bg-slate-900/60 px-2 py-1 text-[10px] text-slate-300">${label} ${value}</span>`).join('') : '<span class="text-[11px] text-slate-500">尚未记录任何反馈信号</span>'}
      </div>
      <div class="space-y-2 pt-1">
        ${signals.length ? signals.slice(-5).reverse().map((signal) => {
          const valueLabel = signal.action === 'feedback' ? (signal.value === 'up' ? '有用' : signal.value === 'down' ? '需改进' : '反馈') : signal.action;
          const detail = [signal.dimension ? dimensionLabel(signal.dimension) : '', signal.reason || ''].filter(Boolean).join(' · ');
          return `
            <div class="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
              <div class="flex items-center justify-between gap-3">
                <span class="text-xs font-semibold text-slate-100">${valueLabel}</span>
                <span class="text-[10px] text-slate-500">${escapeHtml(String(signal.created_at || '').replace('T', ' ').slice(0, 19))}</span>
              </div>
              <div class="mt-1 text-[11px] text-slate-400">${escapeHtml(detail || '无补充说明')}</div>
            </div>
          `;
        }).join('') : '<div class="rounded-xl border border-dashed border-slate-800 bg-slate-950/30 p-3 text-[11px] text-slate-500">点击“有用”或“需改进”后，这里会显示最近反馈记录。</div>'}
      </div>
    `;
  }

  function renderHistoryRail(job) {
    const host = document.querySelector('[data-history-rail]');
    if (!host) return;
    const ancestors = Array.isArray(job?.lineage?.ancestors) ? job.lineage.ancestors : [];
    const children = Array.isArray(job?.lineage?.children) ? job.lineage.children : [];
    const nodes = [
      ...ancestors.map((item) => ({ ...item, role: 'ancestor' })),
      { id: job?.id, name: job?.name || job?.id, summary: job?.loop?.last_feedback?.reason || job?.loop?.block_reason || job?.input?.goal || '', iteration: Number(job?.loop?.regen_count || 0) + 1, role: 'current', focus_labels: ['当前任务'] },
      ...children.map((item) => ({ ...item, role: 'child' })),
    ].filter((item) => item?.id);

    host.innerHTML = nodes.length
      ? nodes.map((node) => {
          const active = node.id === job?.id;
          const tone = active
            ? 'border-primary/40 bg-primary/10 text-primary'
            : node.role === 'ancestor'
              ? 'border-slate-700 bg-slate-900/40 text-slate-200'
              : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-200';
          const focusLabels = Array.isArray(node.focus_labels) ? node.focus_labels : [];
          return `
            <button type="button" data-history-job="${escapeHtml(node.id)}" class="w-full rounded-xl border ${tone} px-3 py-3 text-left transition-colors hover:brightness-110">
              <div class="flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <div class="truncate text-sm font-semibold">${escapeHtml(node.name || node.id)}</div>
                  <div class="mt-1 text-[11px] opacity-70">${node.role === 'ancestor' ? '上一轮' : node.role === 'child' ? '下一轮' : '当前'}</div>
                </div>
                <span class="text-[10px] opacity-70">第 ${Number(node.iteration || 1)} 轮</span>
              </div>
              <div class="mt-2 flex flex-wrap gap-1">
                ${focusLabels.length ? focusLabels.map((item) => `<span class="rounded-full border border-current/20 bg-black/10 px-1.5 py-0.5 text-[10px]">${escapeHtml(item)}</span>`).join('') : '<span class="text-[10px] text-slate-500">暂无关注点</span>'}
              </div>
              <div class="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-400">${escapeHtml(String(node.summary || '').slice(0, 96) || '暂无摘要')}</div>
            </button>
          `;
        }).join('')
      : '<div class="rounded-xl border border-dashed border-slate-800 bg-slate-950/30 p-3 text-[11px] text-slate-500">暂无历史版本</div>';

    host.querySelectorAll('[data-history-job]').forEach((button) => {
      button.addEventListener('click', () => openJobById(button.dataset.historyJob));
    });
  }

  function renderDraftTabs(job) {
    const tabsHost = document.querySelector('[data-draft-tabs]');
    const titleEl = document.querySelector('[data-output-title]');
    const article = document.querySelector('[data-output-article]');
    if (!tabsHost || !article) return;

    const drafts = normalizeDrafts(job);
    state.activeDraftIndex = drafts.length ? Math.min(state.activeDraftIndex, drafts.length - 1) : 0;
    const activeDraft = drafts[state.activeDraftIndex] || drafts[0] || null;
    if (titleEl) {
      titleEl.textContent = activeDraft
        ? `${job?.name || '任务结果'} · ${activeDraft.platform || '多平台'} / ${activeDraft.version || '默认版本'}`
        : `${job?.name || '任务结果'} · 暂无草稿`;
    }

    tabsHost.innerHTML = drafts.length
      ? drafts.map((draft, index) => {
          const active = index === state.activeDraftIndex;
          return `
            <button type="button" data-draft-index="${index}" class="rounded-full border px-3 py-2 text-xs transition-colors ${active ? 'border-primary/50 bg-primary/10 text-primary' : 'border-slate-700 bg-slate-900/50 text-slate-300 hover:border-primary/30 hover:text-primary'}">
              ${escapeHtml(draft.platform || '多平台')} · ${escapeHtml(draft.version || `v${index + 1}`)}
            </button>
          `;
        }).join('')
      : '<div class="rounded-xl border border-dashed border-slate-800 bg-slate-950/30 px-3 py-2 text-[11px] text-slate-500">暂无草稿，请先生成任务结果。</div>';

    tabsHost.querySelectorAll('[data-draft-index]').forEach((button) => {
      button.addEventListener('click', () => {
        state.activeDraftIndex = Number(button.dataset.draftIndex || 0);
        renderDraftTabs(job);
      });
    });

    const stageCards = [
      {
        label: '策略',
        value: Array.isArray(job?.output?.stages?.strategy?.output?.selling_points) ? job.output.stages.strategy.output.selling_points.length : 0,
        note: '卖点提炼',
      },
      {
        label: '内容',
        value: drafts.length,
        note: '当前草稿数',
      },
      {
        label: '平台',
        value: Array.isArray(job?.output?.stages?.platform_adaptation?.output?.platforms) ? job.output.stages.platform_adaptation.output.platforms.length : drafts.length,
        note: '适配平台',
      },
      {
        label: '私域',
        value: Array.isArray(job?.output?.stages?.growth?.output?.suggestions) ? job.output.stages.growth.output.suggestions.length : 0,
        note: '增长建议',
      },
      {
        label: '优化',
        value: Array.isArray(job?.output?.stages?.optimization?.output?.tips) ? job.output.stages.optimization.output.tips.length : 0,
        note: '优化项',
      },
    ];

    const stageHtml = stageCards.map((card) => `
      <div class="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
        <div class="flex items-center justify-between gap-3">
          <span class="text-xs font-bold text-slate-200">${card.label}</span>
          <span class="text-xs text-primary">${card.value}</span>
        </div>
        <div class="mt-1 text-[11px] text-slate-500">${card.note}</div>
      </div>
    `).join('');

    const content = activeDraft?.content || '';
    const contentBlocks = content
      ? String(content).trim().split(/\n{2,}/).map((block) => `<p class="mb-4 leading-7 text-slate-300">${escapeHtml(block).replace(/\n/g, '<br>')}</p>`).join('')
      : '<p class="text-slate-500">暂无正文内容</p>';

    article.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-wrap gap-2 text-[11px] text-slate-400">
          <span class="rounded-full border border-slate-700 bg-slate-900/70 px-2 py-1">${escapeHtml(activeDraft?.platform || '多平台')}</span>
          <span class="rounded-full border border-slate-700 bg-slate-900/70 px-2 py-1">${escapeHtml(activeDraft?.version || '默认版本')}</span>
          ${activeDraft?.tokens ? `<span class="rounded-full border border-slate-700 bg-slate-900/70 px-2 py-1">${escapeHtml(String(activeDraft.tokens))} tokens</span>` : ''}
        </div>
        <div class="rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
          ${contentBlocks}
        </div>
        <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          ${stageHtml}
        </div>
      </div>
    `;

    const prevBtn = document.querySelector('[data-action="draft-prev"]');
    const nextBtn = document.querySelector('[data-action="draft-next"]');
    if (prevBtn) {
      prevBtn.disabled = !drafts.length;
      prevBtn.classList.toggle('opacity-40', !drafts.length);
      prevBtn.classList.toggle('cursor-not-allowed', !drafts.length);
      prevBtn.onclick = () => {
        if (!drafts.length) return;
        state.activeDraftIndex = (state.activeDraftIndex - 1 + drafts.length) % drafts.length;
        renderDraftTabs(job);
      };
    }
    if (nextBtn) {
      nextBtn.disabled = !drafts.length;
      nextBtn.classList.toggle('opacity-40', !drafts.length);
      nextBtn.classList.toggle('cursor-not-allowed', !drafts.length);
      nextBtn.onclick = () => {
        if (!drafts.length) return;
        state.activeDraftIndex = (state.activeDraftIndex + 1) % drafts.length;
        renderDraftTabs(job);
      };
    }

    return activeDraft;
  }

  function openJobById(jobId) {
    if (!jobId) return;
    state.activeDraftIndex = 0;
    rememberJobId(jobId);
    const nextHash = `#job=${encodeURIComponent(jobId)}`;
    if (location.hash !== nextHash) {
      history.replaceState(null, '', nextHash);
    }
    void fetchJob(jobId, { allowFallback: false });
  }

  async function submitFeedbackForJob(currentJob, value, reason = '', loopPhase = 'feedback') {
    const id = currentJob?.id;
    if (!id) return;
    let response = null;
    try {
      response = await api(`/api/jobs/${id}/feedback`, {
        method: 'POST',
        body: { value, reason, loop_phase: loopPhase },
      });
    } catch (err) {
      toast?.(err?.message || '反馈提交失败，请稍后重试', 'error');
      return;
    }
    toast?.(value === 'up' ? '已记录“有帮助”反馈，正在回流到闭环流程' : '已记录“需改进”反馈，正在回流到闭环流程', 'success');
    if (response?.feedback_summary) {
      const refreshedJob = {
        ...currentJob,
        feedback_summary: response.feedback_summary,
        loop: response.loop || currentJob.loop,
      };
      renderFeedbackSummary(refreshedJob);
      renderLoopFlow(refreshedJob);
    }
    if (response?.loop?.can_regenerate) {
      try {
        const regen = await api(`/api/jobs/${id}/regenerate`, { method: 'POST' });
        if (regen?.id) {
          localStorage.setItem('stitch_last_job_id', regen.id);
          toast?.('反馈已触发自动再生成，正在加载新任务', 'success');
          fetchJob(regen.id);
          return;
        }
      } catch (err) {
        toast?.(err?.message || '自动再生成失败，请稍后重试', 'error');
      }
    }
    fetchJob(id);
  }

  function bindFeedbackButtonDelegates() {
    if (document.body.dataset.feedbackDelegatesBound === '1') return;
    document.body.dataset.feedbackDelegatesBound = '1';

    document.addEventListener('click', (event) => {
      const upTarget = event.target.closest?.('[data-action="feedback-up"]');
      const downTarget = event.target.closest?.('[data-action="feedback-down"]');
      if (!upTarget && !downTarget) return;
      event.preventDefault();

      const currentJob = state.currentJob;
      if (!currentJob?.id) {
        toast?.('未找到当前任务，请先加载任务详情', 'info');
        return;
      }

      const initialValue = downTarget ? 'down' : 'up';
      openFeedbackModal({
        initialValue,
        onSubmit: async ({ reason, value }) => {
          await submitFeedbackForJob(currentJob, value || initialValue, reason, state.currentJob?.loop?.phase || 'feedback');
        },
      });
    });
  }

  function setLoopState(step, state, subtitle, label) {
    const card = document.querySelector(`[data-loop-step="${step}"]`);
    if (!card) return;
    const badge = card.querySelector('[data-loop-state]');
    const sub = card.querySelector('[data-loop-subtitle]');
    const baseClass = 'rounded-xl border p-4 transition-all';
    card.className = `${baseClass} ${state === 'active' ? 'border-primary/50 bg-primary/10 shadow-[0_0_18px_rgba(212,163,115,0.08)]' : state === 'done' ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-slate-700 bg-slate-800/40'}`;
    if (sub && subtitle) sub.textContent = subtitle;
    if (badge) {
      badge.textContent = label || (state === 'active' ? '进行中' : state === 'done' ? '已完成' : '待触发');
      badge.className = `px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${state === 'active' ? 'bg-primary/20 text-primary' : state === 'done' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-300'}`;
    }
  }

  function renderLoopFlow(job) {
    const loop = getLoop(job);
    const currentIteration = Number(loop.regen_count || loop.feedback_summary?.regen_count || 0) + 1;
    const feedbackCount = Number(loop.total_signals || loop.feedback_summary?.totalSignals || 0);
    const lastAction = loop.last_action || loop.lastFeedback?.value || '无';
    const lastFeedback = loop.last_feedback || loop.lastFeedback || null;
    const counts = loop.counts || loop.feedback_summary?.counts || {};
    const signals = Array.isArray(loop.signals) ? loop.signals : [];
    const stageComparison = Array.isArray(job.lineage?.stage_comparison) ? job.lineage.stage_comparison : [];
    const currentDrafts = Array.isArray(job.output?.drafts) ? job.output.drafts : [];
    const currentStageTips = Array.isArray(job.output?.stages?.optimization?.output?.tips) ? job.output.stages.optimization.output.tips : [];
    const currentGrowthSuggestions = Array.isArray(job.output?.stages?.growth?.output?.suggestions) ? job.output.stages.growth.output.suggestions : [];
    const currentFocusLabels = [];

    if (currentDrafts.length) currentFocusLabels.push(currentDrafts.length > 1 ? '多平台内容' : '文案输出');
    if (currentStageTips.length) currentFocusLabels.push('反向优化');
    if (currentGrowthSuggestions.length) currentFocusLabels.push('私域建议');
    if (feedbackCount > 0 || loop.source_job_id) currentFocusLabels.push('反馈驱动');
    if (!currentFocusLabels.length) currentFocusLabels.push('结构化输入');

    const phaseMap = {
      feedback: ['feedback', '待触发'],
      optimize: ['optimize', '进行中'],
      regen: ['regen', '再生成中'],
      verify: ['verify', '待验证'],
    };
    const phase = phaseMap[loop.phase] ? loop.phase : 'feedback';

    setLoopState('feedback', phase === 'feedback' ? 'active' : feedbackCount > 0 ? 'done' : 'todo', feedbackCount > 0 ? `已收集 ${feedbackCount} 条有效信号` : '等待新的收藏、导出、分享或点评信号', feedbackCount > 0 ? '已采集' : '待触发');
    setLoopState('optimize', phase === 'optimize' ? 'active' : (['regen', 'verify'].includes(phase) ? 'done' : 'todo'), loop.phase === 'optimize' ? '优化智能体正在读取最新反馈并反向改写内容' : '等待优化智能体处理反馈', phase === 'optimize' ? '分析中' : '待触发');
    setLoopState('regen', phase === 'regen' ? 'active' : (phase === 'verify' ? 'done' : 'todo'), phase === 'regen' ? '正在创建反馈驱动的新任务' : '反馈通过后重新生成内容与平台适配', phase === 'regen' ? '生成中' : '待触发');
    setLoopState('verify', phase === 'verify' ? 'active' : 'todo', phase === 'verify' ? '新任务已完成，等待下一轮信号验证效果' : '观察新任务的收藏、反馈与导出是否改善', phase === 'verify' ? '验证中' : '待触发');

    const phaseText = document.querySelector('[data-loop-phase]');
    if (phaseText) {
      const phaseLabel = loop.status_label || (phase === 'optimize' ? '待反向优化' : phase === 'regen' ? '再生成中' : phase === 'verify' ? '待验证' : '等待反馈');
      phaseText.textContent = `当前：${phaseLabel}`;
    }

    const lastActionEl = document.querySelector('[data-loop-last-action]');
    if (lastActionEl) {
      const feedbackLabel = lastFeedback?.value === 'up' ? '正向反馈' : lastFeedback?.value === 'down' ? '负向反馈' : '无显式反馈';
      lastActionEl.textContent = `最近信号：${lastAction || '无'}${lastFeedback ? ` / ${feedbackLabel}` : ''}`;
    }

    const summaryEl = document.querySelector('[data-loop-summary]');
    if (summaryEl) {
      if (!feedbackCount) {
        summaryEl.textContent = '闭环尚未激活。完成收藏、导出、分享或点评后，这里会实时切换到反向优化与再生成状态。';
      } else if (phase === 'optimize') {
        summaryEl.textContent = `检测到 ${feedbackCount} 条反馈信号，正在基于最新信号反向优化内容。`;
      } else if (phase === 'regen') {
        summaryEl.textContent = '已触发反馈驱动的再生成，当前任务正在重建内容与多平台适配。';
      } else if (phase === 'verify') {
        summaryEl.textContent = loop.block_reason ? `${loop.block_reason}` : '新任务已完成，正在等待下一轮真实反馈来验证优化效果。';
      } else {
        summaryEl.textContent = loop.block_reason || `已收集 ${feedbackCount} 条信号，等待进入反向优化。`;
      }
    }

    const countEl = document.querySelector('[data-loop-meta-count]');
    if (countEl) countEl.textContent = `${feedbackCount} 条信号`;

    const countsHost = document.querySelector('[data-loop-counts]');
    if (countsHost) {
      const items = [
        ['反馈', counts.feedback || 0],
        ['收藏', counts.favorite_draft || 0],
        ['分享', counts.share_job || 0],
        ['导出', counts.export_job_json || 0],
        ['增长', counts.generate_growth_plan || 0],
      ];
      countsHost.innerHTML = items
        .filter(([, value]) => Number(value) > 0)
        .map(([label, value]) => `<span class="px-2 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-[10px]">${label} ${value}</span>`)
        .join('') || '<span class="text-[10px] text-slate-500">暂无可用信号统计</span>';
    }

    const signalsHost = document.querySelector('[data-loop-signals]');
    if (signalsHost) {
      const recentSignals = signals.slice(-3).reverse();
      signalsHost.innerHTML = recentSignals.length
        ? recentSignals.map((signal) => {
            const valueLabel = signal.action === 'feedback'
              ? (signal.value === 'up' ? '正向反馈' : signal.value === 'down' ? '负向反馈' : '反馈')
              : signal.action;
            const detail = signal.reason || signal.path || signal.platform || '';
            return `<div class="flex items-start justify-between gap-3"><span class="text-slate-200">${valueLabel}</span><span class="text-slate-500 text-[11px]">${detail || signal.created_at || ''}</span></div>`;
          }).join('')
        : '<div class="text-slate-500">暂无最近信号</div>';
    }

    const stageCompareHost = document.querySelector('[data-loop-stage-compare]');
    if (stageCompareHost) {
      const stageMetricLabels = {
        strategy: {
          selling_points: '卖点',
          cadence: '节奏',
          keywords: '关键词',
        },
        content: {
          versions: '版本',
          drafts: '草稿',
        },
        platform: {
          platforms: '平台',
          drafts: '草稿',
        },
        growth: {
          suggestions: '建议',
          next_steps: '步骤',
        },
        optimization: {
          tips: '优化',
          ab_hypotheses: 'A/B',
        },
      };
      const renderMetricChips = (stageKey, values = {}) => {
        const labels = stageMetricLabels[stageKey] || {};
        const items = Object.entries(values)
          .filter(([, value]) => Number(value) || Number(value) === 0)
          .map(([key, value]) => `<span class="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/10 px-2 py-0.5 text-[10px]">${labels[key] || key}<strong class="text-slate-50">${Number(value)}</strong></span>`);
        return items.length ? items.join('') : '<span class="text-[10px] text-slate-500">无可量化项</span>';
      };
      stageCompareHost.innerHTML = stageComparison.length
        ? stageComparison.map((stage) => {
            const tone = stage.key === 'optimization'
              ? 'border-amber-500/20 bg-amber-500/10 text-amber-200'
              : stage.key === 'growth'
                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-200'
                : stage.key === 'platform'
                  ? 'border-cyan-500/20 bg-cyan-500/10 text-cyan-200'
                  : stage.key === 'content'
                    ? 'border-fuchsia-500/20 bg-fuchsia-500/10 text-fuchsia-200'
                    : 'border-slate-700 bg-slate-800/40 text-slate-200';
            const currentLine = renderMetricChips(stage.key, stage.current || {});
            const previousLine = renderMetricChips(stage.key, stage.previous || {});
            const deltaLine = Array.isArray(stage.delta) && stage.delta.length ? stage.delta.join(' · ') : '延续上一轮方向';
            return `
              <div class="rounded-xl border ${tone} p-3 space-y-2">
                <div class="flex items-center justify-between gap-3">
                  <span class="text-xs font-bold">${stage.label}</span>
                  <span class="text-[10px] opacity-70">${stage.summary || '延续上一轮方向'}</span>
                </div>
                <div class="grid gap-2 text-[11px] leading-relaxed">
                  <div class="rounded-lg bg-black/10 px-2 py-1 border border-white/5 flex flex-wrap gap-1 items-center">
                    <span class="mr-1 text-[10px] uppercase tracking-wider opacity-70">上一轮</span>${previousLine}
                  </div>
                  <div class="rounded-lg bg-black/10 px-2 py-1 border border-white/5 flex flex-wrap gap-1 items-center">
                    <span class="mr-1 text-[10px] uppercase tracking-wider opacity-70">当前轮</span>${currentLine}
                  </div>
                  <div class="rounded-lg bg-black/10 px-2 py-1 border border-white/5 text-[10px] opacity-90">
                    <span class="mr-1 uppercase tracking-wider opacity-70">变化</span>${deltaLine}
                  </div>
                </div>
              </div>
            `;
          }).join('')
        : '<div class="text-slate-500">暂无阶段对比</div>';
    }

      const lineageHost = document.querySelector('[data-loop-lineage]');
      if (lineageHost) {
        const ancestors = Array.isArray(job.lineage?.ancestors) ? job.lineage.ancestors : [];
        const children = Array.isArray(job.lineage?.children) ? job.lineage.children : [];
        const nodes = [
          ...ancestors.map((item) => ({
            id: item.id,
            name: item.name,
            summary: item.summary,
            change_summary: item.change_summary,
            focus_labels: item.focus_labels || [],
            iteration: item.iteration,
            role: 'ancestor',
          })),
          {
            id: job.id,
            name: job.name || job.id,
            summary: loop.last_feedback?.reason || loop.block_reason || job.input?.goal || '',
            change_summary: job.lineage?.parent?.change_summary || '',
            focus_labels: currentFocusLabels,
            iteration: currentIteration,
            role: 'current',
          },
          ...children.map((item) => ({
            id: item.id,
            name: item.name,
            summary: item.summary,
            change_summary: item.change_summary,
            focus_labels: item.focus_labels || [],
            iteration: item.iteration,
            role: 'child',
          })),
        ];
        lineageHost.innerHTML = nodes.length
          ? nodes.map((node, index) => {
              const tone = node.role === 'current'
                ? 'border-primary/40 bg-primary/10 text-primary'
                : node.role === 'ancestor'
                  ? 'border-slate-700 bg-slate-800/50 text-slate-200'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200';
              const icon = node.role === 'current' ? 'target' : node.role === 'ancestor' ? 'north' : 'south';
              const label = node.role === 'current' ? '当前' : node.role === 'ancestor' ? '上一轮' : '下一轮';
                const focusLabels = Array.isArray(node.focus_labels) ? node.focus_labels : [];
                const changeSummary = String(node.change_summary || '').trim();
              return `
                <button type="button" data-lineage-id="${node.id}" class="w-full text-left rounded-xl border ${tone} px-3 py-2 transition-colors hover:brightness-110">
                <div class="flex items-center justify-between gap-3">
                  <div class="flex items-center gap-2 min-w-0">
                      <span class="material-symbols-outlined text-xs">${icon}</span>
                      <span class="truncate">${node.name || node.id}</span>
                    </div>
                  <span class="text-[10px] opacity-70">${label} · 第 ${node.iteration || 1} 轮</span>
                  </div>
                <div class="mt-2 flex flex-wrap gap-1">
                  ${focusLabels.length ? focusLabels.map((item) => `<span class="px-1.5 py-0.5 rounded-full border border-current/20 bg-black/10 text-[10px]">${item}</span>`).join('') : '<span class="text-[10px] text-slate-500">暂无关注点</span>'}
                </div>
                <div class="mt-2 text-[11px] text-slate-400 leading-relaxed line-clamp-2">${String(node.summary || '').slice(0, 96) || '暂无摘要'}</div>
                <div class="mt-2 text-[10px] ${node.role === 'current' ? 'text-primary/90' : 'text-slate-500'} leading-relaxed line-clamp-2">${changeSummary ? `变化：${changeSummary}` : '变化：延续上一轮方向'}</div>
                </button>
                ${index < nodes.length - 1 ? '<div class="h-4 flex justify-center"><span class="w-px bg-slate-700"></span></div>' : ''}
              `;
            }).join('')
          : '<div class="text-slate-500">暂无迭代链路</div>';
        lineageHost.querySelectorAll('[data-lineage-id]').forEach((button) => {
          button.addEventListener('click', () => openJobById(button.dataset.lineageId));
        });
      }

    if (regen) {
      regen.disabled = !loop.can_regenerate;
      regen.title = loop.can_regenerate ? '根据最新反馈重新生成' : (loop.block_reason || '请先收集新的反馈信号');
      regen.classList.toggle('opacity-50', !loop.can_regenerate);
      regen.classList.toggle('cursor-not-allowed', !loop.can_regenerate);
    }
  }

  function renderJob(job) {
    state.currentJobId = job?.id || '';
    state.currentJob = job || null;
    setText(document.querySelector('[data-bind="job-id"]'), `ID: ${String(job.id || '').replace(/^job_/, 'TASK-').toUpperCase()}`);
    const statusEl = document.querySelector('[data-bind="status"]');
    const status = (job.status || '').toUpperCase();
    if (statusEl) {
      setText(statusEl, status || 'UNKNOWN');
      const color =
        status === 'COMPLETED'
          ? 'bg-emerald-500'
          : status === 'RUNNING'
            ? 'bg-amber-500'
            : 'bg-rose-500';
      statusEl.className = `px-2 py-1 rounded ${color} text-white text-[10px] font-bold tracking-wider`;
    }
    const duration = job.output?.duration_ms || (job.updated_at && job.created_at ? new Date(job.updated_at) - new Date(job.created_at) : 0);
    const seconds = Math.max(0, Math.floor(duration / 1000));
    setText(document.querySelector('[data-bind="duration"]'), seconds ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : '--');
    const loop = getLoop(job);
    const iteration = Number(loop.regen_count || loop.feedback_summary?.regen_count || 0) + 1;
    setText(document.querySelector('[data-bind="iteration"]'), `第 ${iteration} 轮`);
    setText(document.querySelector('[data-bind="source-job"]'), loop.source_job_id || '原始任务');
    const childCount = Number(job.lineage?.children?.length || 0);
    setText(document.querySelector('[data-bind="child-count"]'), String(childCount));
    setText(document.querySelector('[data-bind="start-time"]'), (job.created_at || '').replace('T', ' ').slice(0, 19));
    setText(document.querySelector('[data-bind="models"]'), job.output?.model || 'GPT-4o / Claude 3.5');
    setText(document.querySelector('[data-bind="goal"]'), job.input?.goal || job.input?.note || '暂无任务目标');
    const article = document.querySelector('[data-output-article]');

    renderInputReview(job);

    renderDraftTabs(job);
    renderFeedbackSummary(job);
    renderHistoryRail(job);
    renderStageSummary(job);

    renderLoopFlow(job);
    renderExperimentSummary(job, job?.comparison || null);
    renderMerchantProfile(job, job?.merchant_profile || null);

    // Actions
    if (viewLogs) viewLogs.onclick = () => openLogOverlay(job.output?.logs || []);
    if (exportAudit) {
      exportAudit.onclick = () => {
        download('audit-report.json', JSON.stringify({ job }, null, 2));
        toast?.('已导出审计报告', 'success');
      };
    }
    if (regen) {
      regen.onclick = async () => {
        try {
          const res = await api(`/api/jobs/${job.id}/regenerate`, { method: 'POST' });
          localStorage.setItem('stitch_last_job_id', res.id);
          toast?.('已重新生成并刷新当前任务', 'success');
          fetchJob(res.id);
        } catch (err) {
          toast?.(err?.message || '重新生成失败：请先登录', 'error');
        }
      };
    }
    if (copyBtn) {
      copyBtn.onclick = async () => {
        const drafts = normalizeDrafts(state.currentJob);
        const draft = drafts[state.activeDraftIndex] || drafts[0] || null;
        const text = String(draft?.content || article?.innerText || '').trim();
        await navigator.clipboard?.writeText(text).catch(() => {});
        toast?.('已复制文本', 'success');
      };
    }
    const openFeedbackFlow = (initialValue) => {
      openFeedbackModal({
        initialValue,
        onSubmit: async ({ reason, value }) => {
          await submitFeedbackForJob(job, value || initialValue, reason, loop.phase || 'feedback');
        },
      });
    };
    if (feedbackUpBtn) {
      feedbackUpBtn.onclick = () => openFeedbackFlow('up');
    }
    if (feedbackDownBtn) {
      feedbackDownBtn.onclick = () => openFeedbackFlow('down');
    }
    if (fullscreenBtn) {
      fullscreenBtn.onclick = () => {
        const w = window.open('', '_blank', 'noopener,noreferrer');
        if (!w) return toast?.('无法打开新窗口', 'error');
        w.document.write(`<pre style="white-space:pre-wrap;font-family:ui-monospace,Menlo,Consolas,monospace;padding:16px;">${(article?.innerText || '').replace(/</g, '&lt;')}</pre>`);
        w.document.close();
      };
    }

    if (taskSelectBtn) {
        taskSelectBtn.onclick = async () => {
          const user = await ensureAuthReady();
          if (!user && !getStoredToken()) {
            toast?.('请先登录后再选择历史任务', 'info');
            navigate?.('auth');
            return;
          }
          openTaskPickerModal();
        };
    }
  }

  let pollTimer = null;
  async function fetchJob(forceId, options = {}) {
    const { allowFallback = true } = options;
    const id = await resolveInitialJobId(forceId);
    if (!id) return toast?.('未找到最近任务：请先在工作台生成一次任务', 'info');
    const requestSeq = ++state.requestSeq;
    try {
      const res = await api(`/api/jobs/${id}`);
      if (requestSeq !== state.requestSeq) return;
      const job = res.job;
      if (job?.experiment?.id) {
        try {
          const [compareRes, profileRes] = await Promise.all([
            api(`/api/experiments/${job.experiment.id}/compare`).catch(() => null),
            api(`/api/merchant-profile?merchant_key=${encodeURIComponent(job.input?.merchant_id || job.input?.merchant || '')}`).catch(() => null),
          ]);
          if (requestSeq !== state.requestSeq) return;
          if (compareRes?.comparison) job.comparison = compareRes.comparison;
          if (profileRes?.profile) job.merchant_profile = profileRes.profile;
        } catch {
          // keep the job payload usable even if optional lookups fail
        }
      }
      renderJob(job);
      rememberJobId(job.id);
      clearTimeout(pollTimer);
      const isHot = String(job?.status || '').toLowerCase() === 'running' || ['optimize', 'regen'].includes(job?.loop?.phase);
      pollTimer = setTimeout(() => fetchJob(id), isHot ? 2000 : 5000);
    } catch (err) {
      if (requestSeq !== state.requestSeq) return;
      const status = Number(err?.status || 0);
      if (status === 401) {
        renderCurrentUser(null);
        toast?.('登录态已失效，请重新登录后再查看任务', 'error');
        return;
      }
      if (status === 404) {
        if (allowFallback) {
          const latestId = await fetchLatestJobId();
          if (latestId && latestId !== id) {
            rememberJobId(latestId);
            if (location.hash !== `#job=${encodeURIComponent(latestId)}`) {
              history.replaceState(null, '', `#job=${encodeURIComponent(latestId)}`);
            }
            return fetchJob(latestId, { allowFallback: false });
          }
        }
        toast?.('任务不存在或不属于当前账号，请切换任务后重试', 'error');
        return;
      }
      toast?.(err?.message || '加载任务详情失败，请稍后重试', 'error');
    }
  }

  async function refreshAfterAuthChange() {
    await hydrateCurrentUser();
    await fetchJob();
  }

  bindFeedbackButtonDelegates();
  window.addEventListener('hashchange', () => {
    const jobId = getJobIdFromHash();
    if (jobId && jobId !== state.currentJobId) {
      fetchJob(jobId);
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key === 'stitch_token' || event.key === 'auth_token') {
      refreshAfterAuthChange();
    }
  });
  window.addEventListener('stitch:auth-change', () => {
    void refreshAfterAuthChange();
  });
  window.addEventListener('message', (event) => {
    if (!event?.data || typeof event.data !== 'object') return;
    if (event.data.type === 'AUTH_CHANGE') {
      void refreshAfterAuthChange();
    }
  });
  window.addEventListener('focus', () => {
    if (!state.currentUser && getStoredToken()) {
      void hydrateCurrentUser();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !state.currentUser && getStoredToken()) {
      void hydrateCurrentUser();
    }
  });
  void (async () => {
    await hydrateCurrentUser();
    await fetchJob();
  })();
})();
