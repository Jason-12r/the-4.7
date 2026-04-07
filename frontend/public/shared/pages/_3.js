(function () {
  const { api, toast, navigate } = window.Stitch || {};
  if (!api) return;

  const state = { job: null, drafts: [], platformDrafts: [], idx: 0, liked: false, growthPlan: null, growthPlanPersisted: false, currentUser: null, enterpriseSnapshot: null };

  const PLATFORM_ALIASES = {
    xiaohongshu: '小红书',
    小红书: '小红书',
    rednote: '小红书',
    moments: '朋友圈',
    朋友圈: '朋友圈',
    wechatmoments: '朋友圈',
    douyin: '视频',
    抖音: '视频',
    video: '视频',
    短视频: '视频',
    shorts: '视频',
    社群: '社群',
    群发: '社群',
    群聊: '社群',
  };

  const VERSION_LABELS = {
    standard: '官方口吻',
    concise: '促销版',
    promo: '强促销版',
    seed: '种草版',
  };

  const VERSION_ORDER = ['seed', 'concise', 'promo', 'standard'];

  function normalizeText(value) {
    return String(value || '').trim().toLowerCase().replace(/\s+/g, '');
  }

  function normalizeWhitespace(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function normalizePlatform(value) {
    const raw = String(value || '').trim();
    if (!raw) return '多平台';
    const normalized = PLATFORM_ALIASES[normalizeText(raw)];
    return normalized || raw;
  }

  function normalizeVersionLabel(value) {
    const raw = String(value || '').trim().toLowerCase();
    if (raw.includes('standard')) return 'standard';
    if (raw.includes('concise')) return 'concise';
    if (raw.includes('promo')) return 'promo';
    if (raw.includes('seed')) return 'seed';
    return raw || 'draft';
  }

  function getSelectedVersionKey(index = state.idx) {
    return VERSION_ORDER[index] || 'standard';
  }

  function getVersionTitle(versionKey) {
    return VERSION_LABELS[normalizeVersionLabel(versionKey)] || String(versionKey || 'draft');
  }

  function getPlatformDrafts(job) {
    return Array.isArray(job?.output?.drafts) ? job.output.drafts.filter((draft) => draft && typeof draft === 'object') : [];
  }

  function matchesVersionKey(value, versionKey) {
    const normalizedVersion = normalizeVersionLabel(versionKey);
    const normalizedValue = normalizeVersionLabel(value);
    return normalizedValue === normalizedVersion || String(value || '').toLowerCase().includes(normalizedVersion);
  }

  function getContentVersionEntries(job) {
    const contentVersions = job?.output?.stages?.content_generation?.output || {};
    const drafts = getPlatformDrafts(job);

    return VERSION_ORDER.map((versionKey) => ({
      platform: getVersionTitle(versionKey),
      version: versionKey,
      content: String(
        contentVersions[versionKey]
        || drafts.find((draft) => matchesVersionKey(draft?.version, versionKey))?.content
        || ''
      ).trim(),
    })).filter((draft) => draft.content);
  }

  function pickPlatformDraftForVersion(drafts, platform, versionKey) {
    const targetPlatform = normalizePlatform(platform);
    const normalizedVersion = normalizeVersionLabel(versionKey);
    return drafts.find((draft) => normalizePlatform(draft?.platform) === targetPlatform && matchesVersionKey(draft?.version, normalizedVersion))
      || drafts.find((draft) => normalizePlatform(draft?.platform) === targetPlatform && String(draft?.version || '').toLowerCase().includes(normalizedVersion))
      || drafts.find((draft) => normalizePlatform(draft?.platform) === targetPlatform)
      || drafts.find((draft) => matchesVersionKey(draft?.version, normalizedVersion))
      || drafts[0]
      || null;
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function snippet(text, maxLength) {
    const plain = String(text || '').replace(/\s+/g, ' ').trim();
    if (!plain) return '';
    return plain.length > maxLength ? `${plain.slice(0, maxLength)}…` : plain;
  }

  function getPlatformKey(platform) {
    const raw = normalizeText(platform);
    if (!raw) return 'other';
    if (raw.includes('小红书') || raw.includes('xiaohongshu') || raw.includes('rednote')) return '小红书';
    if (raw.includes('朋友圈') || raw.includes('moments') || raw.includes('wechatmoments')) return '朋友圈';
    if (raw.includes('抖音') || raw.includes('douyin') || raw.includes('video') || raw.includes('shorts')) return '视频';
    if (raw.includes('社群') || raw.includes('群发') || raw.includes('群聊')) return '社群';
    return normalizePlatform(platform);
  }

  function rememberLastJobId(jobId) {
    if (!jobId) return;
    try {
      localStorage.setItem('stitch_last_job_id', jobId);
      const existingIds = JSON.parse(localStorage.getItem('stitch_job_ids') || '[]');
      const ids = Array.isArray(existingIds) ? existingIds : [];
      if (!ids.includes(jobId)) {
        ids.push(jobId);
        localStorage.setItem('stitch_job_ids', JSON.stringify(ids));
      }
    } catch {
      // ignore storage failures
    }
  }

  function groupDraftsByPlatform(drafts) {
    return drafts.reduce((acc, draft) => {
      const key = getPlatformKey(draft?.platform);
      if (!acc.has(key)) acc.set(key, []);
      acc.get(key).push(draft);
      return acc;
    }, new Map());
  }

  function pickDraftByVersion(drafts, versionKey) {
    const normalizedVersion = normalizeVersionLabel(versionKey);
    return drafts.find((draft) => normalizeVersionLabel(draft?.version).includes(normalizedVersion)) || drafts[0] || null;
  }

  function renderPreviewCard(container, draft, fallbackTitle, kind) {
    if (!container) return;

    if (!draft) {
      container.innerHTML = `
        <div class="flex h-full min-h-[220px] items-center justify-center rounded-lg border border-dashed border-border-dark bg-background-dark/40 text-sm text-slate-500">
          暂无 ${escapeHtml(fallbackTitle)} 适配内容
        </div>
      `;
      return;
    }

    const platform = normalizePlatform(draft.platform || fallbackTitle);
    const version = VERSION_LABELS[normalizeVersionLabel(draft.version)] || draft.version || 'draft';
    const content = String(draft.content || '').trim();

    if (kind === 'xhs') {
      const lines = content.split('\n').map((line) => line.trim()).filter(Boolean);
      const body = lines.slice(1).join(' ') || content;
      const tags = lines
        .join(' ')
        .match(/#[^#\s]+/g)
        ?.slice(0, 4) || [];
      container.innerHTML = `
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-3">
            <div>
              <p class="text-xs font-bold uppercase tracking-widest text-slate-500">${escapeHtml(platform)} Preview</p>
              <p class="text-sm text-slate-400">${escapeHtml(version)}</p>
            </div>
            <span class="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">${escapeHtml(platform)}</span>
          </div>
          <div class="flex gap-4">
            <div class="w-1/3 aspect-[3/4] rounded-lg border border-border-dark bg-background-dark overflow-hidden flex items-center justify-center text-slate-500 text-xs">
              封面预览
            </div>
            <div class="flex-1 space-y-3">
              <div>
                <p class="text-base font-semibold text-slate-100 leading-snug">${escapeHtml(lines[0] || snippet(content, 42) || '小红书种草文案')}</p>
                <p class="mt-2 text-sm leading-relaxed text-slate-300 whitespace-pre-wrap">${escapeHtml(body || content || '暂无内容')}</p>
              </div>
              <div class="flex flex-wrap gap-2">
                ${(tags.length ? tags : ['#种草', '#平台适配']).map((tag) => `<span class="rounded-full bg-primary/15 px-3 py-1 text-[11px] font-medium text-primary">${escapeHtml(tag)}</span>`).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (kind === 'moments') {
      container.innerHTML = `
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-3">
            <div>
              <p class="text-xs font-bold uppercase tracking-widest text-slate-500">${escapeHtml(platform)} Preview</p>
              <p class="text-sm text-slate-400">${escapeHtml(version)}</p>
            </div>
            <span class="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">朋友圈卡片</span>
          </div>
          <div class="flex gap-3">
            <div class="w-10 h-10 rounded-full bg-primary flex-shrink-0"></div>
            <div class="flex-1 space-y-2">
              <p class="text-sm font-bold text-blue-400">品牌实验室官方</p>
              <p class="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">${escapeHtml(snippet(content, 180) || '暂无朋友圈适配内容')}</p>
              <div class="grid grid-cols-3 gap-1">
                <div class="aspect-square rounded-sm bg-border-dark"></div>
                <div class="aspect-square rounded-sm bg-border-dark"></div>
                <div class="aspect-square rounded-sm bg-border-dark"></div>
              </div>
              <p class="text-xs text-slate-500 mt-2">刚刚</p>
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (kind === 'video') {
      const lines = content.split('\n').map((line) => line.trim()).filter(Boolean);
      const scene = lines[0] || snippet(content, 42) || '快速混剪：产品特写镜头';
      const dialogue = lines[1] || snippet(lines.slice(1).join(' '), 60) || '口语化脚本台词';
      container.innerHTML = `
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-3">
            <div>
              <p class="text-xs font-bold uppercase tracking-widest text-slate-500">${escapeHtml(platform)} Preview</p>
              <p class="text-sm text-slate-400">${escapeHtml(version)}</p>
            </div>
            <span class="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">短视频脚本</span>
          </div>
          <div class="space-y-4">
            <div class="flex gap-4 border-l-2 border-primary/30 pl-4">
              <span class="text-primary font-bold">00:00</span>
              <p class="text-sm text-slate-300"><span class="text-slate-100 font-medium">[画面]</span> ${escapeHtml(scene)}</p>
            </div>
            <div class="flex gap-4 border-l-2 border-primary/30 pl-4">
              <span class="text-primary font-bold">00:05</span>
              <p class="text-sm text-slate-300"><span class="text-slate-100 font-medium">[台词]</span> ${escapeHtml(dialogue)}</p>
            </div>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="space-y-3 rounded-lg border border-border-dark bg-background-dark/30 p-4">
        <div class="flex items-center justify-between gap-3">
          <div>
            <p class="text-xs font-bold uppercase tracking-widest text-slate-500">${escapeHtml(platform)} Preview</p>
            <p class="text-sm text-slate-400">${escapeHtml(version)}</p>
          </div>
          <span class="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">${escapeHtml(platform)}</span>
        </div>
        <p class="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">${escapeHtml(content || '暂无内容')}</p>
      </div>
    `;
  }

  async function loadLastJob() {
    try {
      const res = await api('/api/jobs');
      const jobs = Array.isArray(res?.jobs) ? res.jobs : [];
      const storedId = localStorage.getItem('stitch_last_job_id');
      const storedJob = storedId ? await api(`/api/jobs/${storedId}`).then((detail) => detail?.job || null).catch(() => null) : null;

      const renderableJobs = [];
      for (const summary of jobs.slice(0, 10)) {
        if (!summary?.id) continue;
        const detail = await api(`/api/jobs/${summary.id}`).then((result) => result?.job || null).catch(() => null);
        if (detail?.id && hasRenderableDrafts(detail)) {
          renderableJobs.push(detail);
        }
      }

      const latestRenderable = renderableJobs.find((job) => String(job.status || '').toLowerCase() === 'completed') || renderableJobs[0] || null;
      let job = storedJob || latestRenderable || null;

      if (!job && jobs[0]?.id) {
        const detail = await api(`/api/jobs/${jobs[0].id}`);
        job = detail?.job || null;
      }

      if (latestRenderable && latestRenderable.id !== job?.id) {
        job = latestRenderable;
      }

      if (job?.id) rememberLastJobId(job.id);
      return job;
    } catch {
      return null;
    }
  }

  function hasRenderablePlatformDrafts(job) {
    return Array.isArray(job?.output?.drafts) && job.output.drafts.some((draft) => draft && typeof draft === 'object');
  }

  function hasRenderableContentVersions(job) {
    const contentVersions = job?.output?.stages?.content_generation?.output || {};
    return Object.values(contentVersions).some((value) => String(value || '').trim());
  }

  function hasRenderableDrafts(job) {
    return hasRenderablePlatformDrafts(job) || hasRenderableContentVersions(job);
  }

  let refreshTimer = null;

  function stopRefreshTimer() {
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  }

  function startRefreshTimer(jobId) {
    stopRefreshTimer();
    if (!jobId) return;

    refreshTimer = setInterval(async () => {
      try {
        const res = await api(`/api/jobs/${jobId}`);
        const job = res?.job || null;
        if (!job) return;

        renderEnterpriseSnapshot(job, state.enterpriseSnapshot);

        if (hasRenderableDrafts(job)) {
          fillDrafts(job, { silent: true });
          if (hasRenderablePlatformDrafts(job)) {
            stopRefreshTimer();
          }
          return;
        }

        const status = String(job.status || '').toLowerCase();
        if (status === 'completed' || status === 'succeeded') {
          stopRefreshTimer();
        }
      } catch {
        // keep polling until the job becomes available
      }
    }, 2000);
  }

  function openOverlay(title, content) {
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '100000';
    overlay.style.background = 'rgba(0,0,0,.7)';
    overlay.style.backdropFilter = 'blur(10px)';
    overlay.innerHTML = `
      <div style="position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:min(980px,92vw); height:min(78vh,820px); background:rgba(2,6,23,.92); border:1px solid rgba(148,163,184,.18); border-radius:16px; display:flex; flex-direction:column; overflow:hidden;">
        <div style="display:flex; align-items:center; justify-content:space-between; padding:12px 14px; border-bottom:1px solid rgba(148,163,184,.12); color:#e2e8f0;">
          <div style="font-weight:700;">${title}</div>
          <button id="close" style="padding:8px 10px; border-radius:10px; background:rgba(148,163,184,.12); border:1px solid rgba(148,163,184,.18); color:#e2e8f0; cursor:pointer;">关闭</button>
        </div>
        <pre style="margin:0; padding:14px; overflow:auto; color:#cbd5e1; font-size:12px; line-height:1.55; white-space:pre-wrap;"></pre>
      </div>
    `;
    overlay.querySelector('pre').textContent = content || '';
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
    overlay.querySelector('#close').addEventListener('click', () => overlay.remove());
    document.body.appendChild(overlay);
  }

  function openPlatformOverlay(job) {
    const drafts = Array.isArray(job?.output?.drafts) ? job.output.drafts.filter((draft) => draft && typeof draft === 'object') : [];
    if (!drafts.length) {
      toast('暂无平台适配内容可预览', 'info');
      return;
    }

    const grouped = groupDraftsByPlatform(drafts);
    const sections = Array.from(grouped.entries()).map(([platform, items]) => {
      const versionItems = items.map((draft) => {
        const versionLabel = VERSION_LABELS[normalizeVersionLabel(draft.version)] || draft.version || 'draft';
        return `
          <article style="border:1px solid rgba(148,163,184,.16); border-radius:12px; padding:12px 14px; background:rgba(15,23,42,.72);">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:8px;">
              <strong style="color:#f8fafc;">${escapeHtml(platform)}</strong>
              <span style="font-size:12px; color:#d4a373;">${escapeHtml(versionLabel)}</span>
            </div>
            <div style="white-space:pre-wrap; color:#cbd5e1; line-height:1.6; font-size:13px;">${escapeHtml(draft.content || '')}</div>
          </article>
        `;
      }).join('');

      return `
        <section style="display:flex; flex-direction:column; gap:10px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
            <h3 style="margin:0; font-size:15px; color:#e2e8f0;">${escapeHtml(platform)}</h3>
            <span style="font-size:12px; color:#94a3b8;">${items.length} 条版本</span>
          </div>
          <div style="display:grid; gap:10px;">${versionItems}</div>
        </section>
      `;
    }).join('');

    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '100000';
    overlay.style.background = 'rgba(0,0,0,.72)';
    overlay.style.backdropFilter = 'blur(10px)';
    overlay.innerHTML = `
      <div style="position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:min(1100px,94vw); height:min(84vh,900px); background:rgba(2,6,23,.96); border:1px solid rgba(148,163,184,.18); border-radius:18px; display:flex; flex-direction:column; overflow:hidden;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 16px; border-bottom:1px solid rgba(148,163,184,.12); color:#e2e8f0;">
          <div>
            <div style="font-weight:700;">平台适配预览（完整）</div>
            <div style="font-size:12px; color:#94a3b8; margin-top:4px;">按平台分组查看每个版本的实际适配结果</div>
          </div>
          <button id="close" style="padding:8px 10px; border-radius:10px; background:rgba(148,163,184,.12); border:1px solid rgba(148,163,184,.18); color:#e2e8f0; cursor:pointer;">关闭</button>
        </div>
        <div style="padding:16px; overflow:auto; display:grid; gap:16px;">${sections}</div>
      </div>
    `;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
    overlay.querySelector('#close').addEventListener('click', () => overlay.remove());
    document.body.appendChild(overlay);
  }

  function download(filename, content, type = 'application/json') {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 0);
  }

  function formatLocalTime(date = new Date()) {
    return date.toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-');
  }

  function openFeedbackModal({ onSubmit } = {}) {
    const openedAt = new Date();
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
              <div style="font-size:18px; font-weight:700; color:#f8fafc; letter-spacing:.02em;">待改进反馈</div>
              <div style="margin-top:6px; font-size:12px; color:#cbd5e1; line-height:1.55;">请补充这条反馈的具体建议，提交时间会一并记录。</div>
            </div>
            <button type="button" data-feedback-close style="flex:0 0 auto; padding:8px 12px; border-radius:999px; border:1px solid rgba(255,255,255,.14); background:rgba(255,255,255,.08); color:#e2e8f0; cursor:pointer; backdrop-filter:blur(12px); -webkit-backdrop-filter:blur(12px);">关闭</button>
          </div>
          <div style="position:relative; padding:18px 20px 20px; display:grid; gap:16px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:10px 12px; border:1px solid rgba(255,255,255,.08); border-radius:18px; background:rgba(255,255,255,.04); color:#cbd5e1; font-size:12px;">
              <span>反馈时间</span>
              <span data-feedback-time style="color:#f8fafc; font-weight:600;">${formatLocalTime(openedAt)}</span>
            </div>
            <label style="display:grid; gap:10px; color:#e2e8f0; font-size:13px; font-weight:600;">
              <span>改进建议</span>
              <textarea data-feedback-input rows="6" placeholder="例如：补充数据来源说明、增加可操作的下一步建议、优化标题表达。" style="width:100%; resize:vertical; min-height:160px; border-radius:22px; border:1px solid rgba(255,255,255,.12); background:rgba(2,6,23,.58); color:#f8fafc; padding:14px 16px; font-size:14px; line-height:1.6; outline:none; box-shadow:inset 0 1px 0 rgba(255,255,255,.04); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px);"></textarea>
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

    const submit = async () => {
      const reason = String(textarea?.value || '').trim();
      if (!reason) {
        toast('请先输入改进建议', 'info');
        textarea?.focus();
        return;
      }
      close();
      await onSubmit?.({ reason, submittedAt: openedAt.toISOString() });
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

    document.addEventListener('keydown', onKeyDown);
    document.body.appendChild(overlay);
    setTimeout(() => textarea?.focus(), 0);
  }

  function buildLocalGrowthPlan(job, selectedDraft = null) {
    const drafts = getPlatformDrafts(job);
    const platforms = Array.from(new Set([
      ...(Array.isArray(job?.input?.platforms) ? job.input.platforms : []),
      ...drafts.map((draft) => normalizePlatform(draft.platform)),
    ].map((platform) => normalizePlatform(platform)).filter(Boolean)));
    const primaryPlatform = platforms[0] || '多平台';
    const sampleDraft = selectedDraft || drafts.find((draft) => normalizeWhitespace(draft?.content)) || drafts[0] || null;
    const sampleText = snippet(sampleDraft?.content || '', 56) || '核心卖点';

    const hookMap = {
      小红书: `把“${sampleText}”放在标题和首段，结尾用评论区口令承接私信。`,
      朋友圈: `用“${sampleText}”做熟人语境分享，结尾补一个低门槛咨询入口。`,
      视频: '把结果点放在前三秒，评论区置顶领取入口或咨询口令。',
      社群: '把内容拆成群公告、FAQ 和复购提醒三段，先答疑再促单。',
      公众号: `用“${sampleText}”做导语，再补案例和证据，最后给出明确 CTA。`,
    };

    const actions = [];
    if (platforms.length > 1) {
      actions.push({
        type: '跨平台接力',
        channel: '全渠道',
        action: `统一主卖点“${sampleText}”，按 ${platforms.join(' → ')} 的顺序接力分发`,
        why: '避免不同平台说法分散，让同一个内容母版覆盖更多触点',
        status: 'TODO',
      });
    }
    actions.push({
      type: '转化补位',
      channel: primaryPlatform,
      action: `围绕“${sampleText}”补一个统一的咨询入口，并保留评论区/私信承接`,
      why: '当前计划需要一个清晰的下一步动作',
      status: 'TODO',
    });

    return {
      title: `经营协同建议 · ${normalizeWhitespace(job?.input?.goods) || primaryPlatform || '生成结果'}`,
      goal: normalizeWhitespace(job?.input?.goal) || '拉新',
      platforms,
      primary_platform: primaryPlatform,
      cadence: platforms.length > 1 ? [`按 ${platforms.join(' → ')} 的顺序做接力分发`, 'D+1复盘优化'] : ['首发发布', 'D+1复盘优化'],
      hook: hookMap[primaryPlatform] || `围绕“${sampleText}”统一口径，在最适合的平台先完成首轮承接。`,
      summary: `${primaryPlatform} 相关内容建议围绕“${sampleText}”先完成首轮承接。`,
      content_insights: [
        `已识别 ${drafts.length} 条草稿，适合先做平台分层。`,
        platforms.length > 1 ? `平台组合为 ${platforms.join(' / ')}。` : `当前聚焦 ${primaryPlatform}。`,
      ],
      actions,
      estimated_uplift: Math.min(18, 10 + platforms.length * 1.5),
      created_at: new Date().toISOString(),
    };
  }

  function renderGrowthPlan(plan, selectedDraft = null) {
    const hookEl = document.querySelector('[data-growth-hook-copy]');
    const upliftEl = document.querySelector('[data-growth-uplift]');
    const barEl = document.querySelector('[data-growth-uplift-bar]');
    const actionsEl = document.querySelector('[data-growth-actions]');
    if (!hookEl || !upliftEl || !barEl || !actionsEl) return;

    const fallbackHook = hookEl.textContent.trim();
    const safePlan = plan || {};
    hookEl.textContent = normalizeWhitespace(safePlan.hook || safePlan.summary || snippet(selectedDraft?.content || '', 56) || fallbackHook) || fallbackHook;

    const upliftValue = Number(safePlan.estimated_uplift);
    if (Number.isFinite(upliftValue)) {
      upliftEl.textContent = `+${upliftValue.toFixed(1)}%`;
      barEl.style.width = `${Math.max(35, Math.min(100, upliftValue * 5))}%`;
    }

    const actions = Array.isArray(safePlan.actions) ? safePlan.actions : [];
    if (!actions.length) return;

    actionsEl.innerHTML = actions.slice(0, 4).map((action) => `
      <li class="flex items-start gap-3">
        <span class="material-symbols-outlined text-primary text-sm mt-1">check_circle</span>
        <span class="text-sm text-slate-300 leading-relaxed">
          <span class="block font-medium text-slate-100">${escapeHtml(action.type || action.channel || '执行动作')}</span>
          <span class="block text-slate-400">${escapeHtml(action.action || action.why || '')}</span>
        </span>
      </li>
    `).join('');
  }

  async function hydrateGrowthPlan(job, selectedDraft = null) {
    if (!job?.id) return;
    state.growthPlan = buildLocalGrowthPlan(job, selectedDraft);
    renderGrowthPlan(state.growthPlan, selectedDraft);
  }

  async function hydrateEnterpriseSnapshot(job) {
    if (!job?.id) {
      renderEnterpriseSnapshot(null);
      return;
    }

    try {
      const res = await api('/api/enterprise/snapshot?limit=1');
      const profile = res?.profile?.profile || res?.profile || null;
      const latestExperiment = Array.isArray(res?.experiments) ? res.experiments[0] || null : null;
      state.enterpriseSnapshot = { profile, decision: latestExperiment?.decision || null };
      renderEnterpriseSnapshot(job, state.enterpriseSnapshot);
    } catch {
      renderEnterpriseSnapshot(job, state.enterpriseSnapshot);
    }
  }

  function renderEnterpriseSnapshot(job, snapshot = state.enterpriseSnapshot) {
    const versionEl = document.querySelector('[data-purpose="results-best-version"]');
    const nextEl = document.querySelector('[data-purpose="results-next-variable"]');
    const profileEl = document.querySelector('[data-purpose="results-profile-summary"]');
    if (!versionEl || !nextEl || !profileEl) return;
    const decision = snapshot?.decision || job?.experiment?.decision || job?.loop?.decision || {};
    const profile = snapshot?.profile || job?.merchant_profile?.profile || job?.merchant_profile || {};
    const prefs = profile?.preferences || {};

    versionEl.textContent = decision.best_version_id || job?.loop?.best_version_id || '等待实验结果';
    nextEl.textContent = decision.next_variable || job?.loop?.next_variable || 'cta_position';
    profileEl.textContent = `${prefs.tone || '自然'} · ${prefs.cta || '低门槛咨询'}${Array.isArray(prefs.platform_mix) && prefs.platform_mix.length ? ` · ${prefs.platform_mix.join(' / ')}` : ''}`;
  }

  function renderCurrentUser(user) {
    state.currentUser = user || null;
    const nameEl = document.querySelector('[data-purpose="results-user-name"]');
    const roleEl = document.querySelector('[data-purpose="results-user-role"]');
    if (!nameEl || !roleEl) return;

    const username = user?.username || user?.email || '访客';
    nameEl.textContent = username;
    roleEl.textContent = user?.email || (user ? '已登录' : '未登录');
  }

  async function hydrateCurrentUser() {
    try {
      const res = await api('/api/me');
      renderCurrentUser(res?.user || res || null);
    } catch {
      renderCurrentUser(null);
    }
  }

  function renderDraft() {
    const d = state.drafts[state.idx];
    if (!d) return;
    const title = document.querySelector('[data-role="draft-title"]');
    const para = document.querySelector('[data-role="draft-body"]');
    if (title) title.textContent = getVersionTitle(d.version) || d.platform || d.version || '生成内容';
    if (para) para.textContent = d.content || '';

    const tabs = Array.from(document.querySelectorAll('[data-tab-index]'));
    tabs.forEach((t) => {
      const active = Number(t.dataset.tabIndex) === state.idx;
      t.className = active
        ? 'flex-1 px-4 py-4 text-sm font-medium border-b-2 border-primary text-slate-100 bg-white/5 whitespace-nowrap'
        : 'flex-1 px-4 py-4 text-sm font-medium border-b-2 border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5 whitespace-nowrap';
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function syncSelectedPanels(job = state.job) {
    if (!job) return;
    const selectedVersionKey = getSelectedVersionKey();
    const selectedDraft = state.drafts[state.idx] || null;
    hydrateAdapters(job, selectedVersionKey);
    void hydrateGrowthPlan(job, selectedDraft);
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }

  function wireButtons(job) {
    const share = document.querySelector('[data-action="share"]');
    const exportBtn = document.querySelector('[data-action="export"]');
    if (share) {
      share.addEventListener('click', async () => {
        const id = job?.id || localStorage.getItem('stitch_last_job_id') || '';
        const url = `${location.origin}${location.pathname}#job=${id}`;
        await navigator.clipboard?.writeText(url).catch(() => fallbackCopy(url));
        await api('/api/analytics/events', {
          method: 'POST',
          body: { name: 'action', path: location.pathname, platform: 'Web', status: 'SUCCESS', meta: { action: 'share_job', job_id: id } },
        }).catch(() => {});
        toast('已复制分享链接', 'success');
      });
    }
    if (exportBtn) {
      exportBtn.addEventListener('click', async () => {
        download('generation-output.json', JSON.stringify({ job }, null, 2));
        await api('/api/analytics/events', {
          method: 'POST',
          body: { name: 'action', path: location.pathname, platform: 'Web', status: 'SUCCESS', meta: { action: 'export_job_json', job_id: job?.id } },
        }).catch(() => {});
        toast('已导出方案 JSON', 'success');
      });
    }

    const back = document.querySelector('[data-action="back"]');
    if (back) back.addEventListener('click', (e) => { e.preventDefault(); navigate('workbench'); });

    const likeBtn = document.querySelector('[data-action="like"]');
    const copyBtn = document.querySelector('[data-action="copy"]');
    const editBtn = document.querySelector('[data-action="edit"]');
    if (likeBtn) {
      likeBtn.addEventListener('click', async () => {
        if (!state.drafts.length) { toast('请先生成文案', 'info'); return; }
        if (!job?.id) {
          toast('请先生成任务后再收藏', 'info');
          return;
        }
        state.liked = !state.liked;
        likeBtn.style.color = state.liked ? '#f87171' : '';
        if (state.liked) {
          try {
            await api('/api/favorites/from-job-draft', {
              method: 'POST',
              body: { job_id: job.id, idx: state.idx, category: '常用内容', draft: state.drafts[state.idx] || null },
            });
          } catch (e) {
            state.liked = false;
            likeBtn.style.color = '';
            toast('收藏失败：请确认已登录且有“常用内容”收藏夹', 'error');
            return;
          }
        }
        await api('/api/analytics/events', {
          method: 'POST',
          body: { name: 'action', path: location.pathname, platform: 'Web', status: 'SUCCESS', meta: { action: state.liked ? 'favorite_draft' : 'unfavorite_draft', job_id: job?.id, idx: state.idx } },
        }).catch(() => {});
        toast(state.liked ? '已收藏到常用内容收藏夹' : '已取消收藏', 'success');
      });
    }
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        if (!state.drafts.length) { toast('没有可复制的文案', 'info'); return; }
        const d = state.drafts[state.idx];
        const text = d?.content || '';
        const ok = await navigator.clipboard?.writeText(text).then(() => true).catch(() => fallbackCopy(text));
        toast(ok ? '已复制文案' : '复制失败，请检查浏览器权限', ok ? 'success' : 'error');
      });
    }
    if (editBtn) {
      editBtn.addEventListener('click', async () => {
        if (!state.drafts.length) { toast('请先生成文案', 'info'); return; }
        const d = state.drafts[state.idx];
        const next = prompt('编辑当前文案', d?.content || '');
        if (next === null) return;
        d.content = next;
        renderDraft();
        try {
          const selectedVersionKey = getSelectedVersionKey();
          const nextOutput = {
            ...(job.output || {}),
            drafts: job.output?.drafts || state.platformDrafts || [],
            logs: job.output?.logs || [],
            stages: {
              ...(job.output?.stages || {}),
              content_generation: {
                ...(job.output?.stages?.content_generation || {}),
                output: {
                  ...((job.output?.stages?.content_generation?.output) || {}),
                  [selectedVersionKey]: next,
                },
              },
            },
          };
          await api(`/api/jobs/${job.id}/output`, { method: 'PUT', body: { output: nextOutput } });
          toast('已保存修改', 'success');
        } catch {
          toast('保存失败：请先登录', 'error');
        }
      });
    }

    const videoFull = document.querySelector('[data-action="video-fullscreen"]');
    if (videoFull) {
      videoFull.addEventListener('click', () => {
        const lines = Array.from(document.querySelectorAll('section'))
          .find((s) => (s.textContent || '').includes('Video Script'))?.innerText || '';
        openOverlay('Video Script', lines);
      });
    }

    const learnMore = document.querySelector('[data-action="learn-more"]');
    if (learnMore) {
      learnMore.addEventListener('click', async () => {
        try {
          if (!state.growthPlanPersisted) {
            const response = await api('/api/growth/plans/from-job', { method: 'POST', body: { job_id: job?.id } });
            state.growthPlan = response?.plan || state.growthPlan || buildLocalGrowthPlan(job);
            state.growthPlanPersisted = true;
          }
          const plan = state.growthPlan || buildLocalGrowthPlan(job);
          const lines = [
            plan.title || '私域增长行动计划',
            '',
            `目标：${plan.goal || ''}`,
            `平台：${Array.isArray(plan.platforms) ? plan.platforms.join(' / ') : ''}`,
            `节奏：${(plan.cadence || []).join(' / ')}`,
            '',
            '内容判断：',
            ...(plan.content_insights || []).map((line) => `- ${line}`),
            '',
            `建议钩子：${plan.hook || ''}`,
            '',
            '行动清单：',
            ...(plan.actions || []).map((a) => `- [${a.status || 'TODO'}] ${a.type} · ${a.channel} · ${a.action}，${a.why || ''}`),
          ].join('\n');
          openOverlay('私域增长行动计划（已入库）', lines);
          await api('/api/analytics/events', {
            method: 'POST',
            body: { name: 'action', path: location.pathname, platform: 'Web', status: 'SUCCESS', meta: { action: 'generate_growth_plan', job_id: job?.id, growth_plan_id: response?.id || state.growthPlan?.id || null } },
          }).catch(() => {});
        } catch {
          toast('生成私域行动计划失败：请先登录', 'error');
        }
      });
    }

    const up = document.querySelector('[data-action="feedback-up"]');
    const down = document.querySelector('[data-action="feedback-down"]');
    if (up) {
      up.addEventListener('click', async () => {
        await api('/api/analytics/events', {
          method: 'POST',
          body: { name: 'action', path: location.pathname, platform: 'Web', status: 'SUCCESS', meta: { action: 'feedback', value: 'up', job_id: job?.id } },
        }).catch(() => {});
        toast('感谢反馈：已记录“有用”', 'success');
      });
    }
    if (down) {
      down.addEventListener('click', async () => {
        openFeedbackModal({
          onSubmit: async ({ reason, submittedAt }) => {
            await api('/api/analytics/events', {
              method: 'POST',
              body: {
                name: 'action',
                path: location.pathname,
                platform: 'Web',
                status: 'SUCCESS',
                meta: {
                  action: 'feedback',
                  value: 'down',
                  reason,
                  submitted_at: submittedAt,
                  job_id: job?.id,
                },
              },
            }).catch(() => {});
            toast('感谢反馈：我们会改进', 'success');
          },
        });
      });
    }
  }

  function fillDrafts(job, { silent = false } = {}) {
    if (!job?.id) return;
    state.job = job;
    state.platformDrafts = getPlatformDrafts(job);
    state.drafts = getContentVersionEntries(job);
    state.idx = 0;

    const tabs = Array.from(document.querySelectorAll('[data-tab-index]')).slice(0, 4);
    const labels = VERSION_ORDER.map((versionKey) => getVersionTitle(versionKey));
    
    // 移除旧的点击事件（通过克隆节点）防止多次绑定
    tabs.forEach((t, i) => {
      const newT = t.cloneNode(true);
      t.parentNode.replaceChild(newT, t);
      newT.textContent = labels[i];
      newT.type = 'button';
      newT.setAttribute('role', 'tab');
      newT.addEventListener('click', () => { state.idx = i; renderDraft(); syncSelectedPanels(job); });
      newT.title = `${state.drafts[i]?.platform || '内容版本'} ${state.drafts[i]?.version || '未知版本'}`;
    });

    renderDraft();
    syncSelectedPanels(job);
    if (!silent) {
      const summary = state.drafts.map((draft) => draft.platform || getVersionTitle(draft.version)).join(' / ');
      toast(`已加载生成结果：${summary || '内容版本'}`, 'success');
    }
  }

  function hydrateAdapters(job, selectedVersionKey = getSelectedVersionKey()) {
    const drafts = state.platformDrafts.length ? state.platformDrafts : getPlatformDrafts(job);
    const fallbackDraft = state.drafts[state.idx] || state.drafts[0] || null;
    const xhs = pickPlatformDraftForVersion(drafts, '小红书', selectedVersionKey) || fallbackDraft || drafts[0];
    const moments = pickPlatformDraftForVersion(drafts, '朋友圈', selectedVersionKey) || fallbackDraft || drafts[0];
    const video = pickPlatformDraftForVersion(drafts, '视频', selectedVersionKey) || pickPlatformDraftForVersion(drafts, '抖音', selectedVersionKey) || fallbackDraft || drafts[0];

    renderPreviewCard(document.querySelector('[data-platform-preview="xiaohongshu"]'), xhs, '小红书', 'xhs');
    renderPreviewCard(document.querySelector('[data-platform-preview="moments"]'), moments, '朋友圈', 'moments');
    renderPreviewCard(document.querySelector('[data-platform-preview="video"]'), video, '视频', 'video');

    const more = document.querySelector('[data-action="platform-fullscreen"]');
    if (more) {
      more.onclick = async () => {
        openPlatformOverlay(job);
        await api('/api/analytics/events', {
          method: 'POST',
          body: { name: 'action', path: location.pathname, platform: 'Web', status: 'SUCCESS', meta: { action: 'open_platform_preview', job_id: job.id } },
        }).catch(() => {});
      };
    }
  }

  loadLastJob().then((job) => {
    if (!job) {
      toast('未找到最近一次生成任务；请先在工作台点击“开始 AI 协作生成”。', 'info');
      wireButtons(null);
      return;
    }
    wireButtons(job);
    fillDrafts(job);
    void hydrateEnterpriseSnapshot(job);
    const status = String(job.status || '').toLowerCase();
    if (!hasRenderablePlatformDrafts(job) || status === 'running' || status.startsWith('running_')) {
      startRefreshTimer(job.id);
    }
  });

  window.addEventListener('stitch:auth-change', (event) => {
    renderCurrentUser(event?.detail?.user || null);
  });

  void hydrateCurrentUser();

  window.addEventListener('beforeunload', stopRefreshTimer);
})();
