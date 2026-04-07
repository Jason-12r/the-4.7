(function () {
  const { api, toast, navigate } = window.Stitch || {};
  if (!api) return;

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
        <div style="padding:14px; overflow:auto; color:#cbd5e1; font-size:12px; line-height:1.55;"></div>
      </div>
    `;
    const body = overlay.querySelector('div[style*="overflow:auto"]');
    body.innerHTML = content || '';
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });
    overlay.querySelector('#close').addEventListener('click', () => overlay.remove());
    document.body.appendChild(overlay);
  }

  function byText(tag, text) {
    return Array.from(document.querySelectorAll(tag)).find((el) => (el.textContent || '').includes(text));
  }

  function byAnyText(tag, texts) {
    return Array.from(document.querySelectorAll(tag)).find((el) => {
      const content = (el.textContent || '').trim();
      return texts.some((text) => content.includes(text));
    });
  }

  const FIELD_LABEL_ALIASES = {
    merchant: ['商家选择', 'Merchant', 'Merchant Selection', '加盟店', '加盟店選択'],
    goods: ['关联商品', 'Product', 'Related Product', '商品', '関連商品'],
    campaign: ['关联活动', 'Campaign', 'Related Campaign', '活動', '関連キャンペーン'],
    style: ['文案风格', 'Copy Style', 'Style', '文体', 'コピーのスタイル'],
    audience: ['目标人群', 'Target Audience', 'Audience', '対象ユーザー', 'ターゲット層'],
    goal: ['营销目标', 'Marketing Goal', 'Goal', '目標', 'マーケティング目標'],
  };

  function getFieldValue(labelText) {
    const aliases = Array.isArray(labelText) ? labelText : [labelText];
    const label = Array.from(document.querySelectorAll('label')).find((l) => aliases.some((name) => (l.textContent || '').includes(name)));
    if (!label) return null;
    const wrap = label.closest('div');
    const input = wrap?.querySelector('input[type="text"]');
    if (input && input.value.trim()) return input.value.trim();
    const sel = wrap?.querySelector('select');
    return sel?.value || sel?.selectedOptions?.[0]?.textContent || null;
  }

  function getCheckedPlatforms() {
    const labels = Array.from(document.querySelectorAll('label')).filter((l) => (l.textContent || '').trim().length > 0);
    const platforms = [];
    for (const l of labels) {
      const input = l.querySelector('input[type="checkbox"]');
      if (input && input.checked && !input.classList.contains('sr-only')) {
        const name = l.textContent.trim();
        if (name) platforms.push(name);
      }
    }
    return platforms;
  }

  const PLATFORM_STORAGE_KEY = 'content_workbench.selected_platforms';

  function getPlatformOptionLabels() {
    return Array.from(document.querySelectorAll('label')).filter((l) => {
      const input = l.querySelector('input[type="checkbox"]');
      return !!input && !input.classList.contains('sr-only');
    });
  }

  function syncPlatformLabelState(label) {
    const input = label?.querySelector('input[type="checkbox"]');
    if (!input) return;
    label.classList.toggle('border-primary/40', input.checked);
    label.classList.toggle('bg-primary/10', input.checked);
    label.classList.toggle('text-primary', input.checked);
  }

  function syncAllPlatformLabelStates() {
    getPlatformOptionLabels().forEach((label) => syncPlatformLabelState(label));
  }

  function readSavedPlatforms() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PLATFORM_STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string' && item.trim()) : [];
    } catch {
      return [];
    }
  }

  function saveSelectedPlatforms() {
    const selected = getCheckedPlatforms();
    localStorage.setItem(PLATFORM_STORAGE_KEY, JSON.stringify(selected));
    syncAllPlatformLabelStates();
  }

  function restoreSelectedPlatforms() {
    const saved = readSavedPlatforms();
    if (!saved.length) {
      syncAllPlatformLabelStates();
      return false;
    }
    const labels = getPlatformOptionLabels();
    for (const label of labels) {
      const input = label.querySelector('input[type="checkbox"]');
      const name = label.textContent.trim();
      if (input) input.checked = saved.includes(name);
      syncPlatformLabelState(label);
    }
    return true;
  }

  function bindPlatformSelectionPersistence() {
    const labels = getPlatformOptionLabels();
    labels.forEach((label) => {
      const input = label.querySelector('input[type="checkbox"]');
      if (!input) return;
      input.addEventListener('change', saveSelectedPlatforms);
      label.addEventListener('click', () => {
        // Native label toggling happens first; sync after the browser updates the checkbox.
        setTimeout(saveSelectedPlatforms, 0);
      });
    });
    if (!restoreSelectedPlatforms()) {
      syncAllPlatformLabelStates();
    }
  }

  function getToggles() {
    const rows = Array.from(document.querySelectorAll('label')).filter((l) => l.querySelector('input[type="checkbox"].sr-only'));
    const toggles = {};
    for (const row of rows) {
      const name = row.querySelector('span')?.textContent?.trim();
      const input = row.querySelector('input[type="checkbox"].sr-only');
      if (name && input) toggles[name] = !!input.checked;
    }
    return toggles;
  }

  function appendLog(line) {
    const terminal = document.querySelector('[data-purpose="live_stream.log"]')?.closest('section')?.querySelector('.p-4.h-64')
      || document.querySelector('.p-4.h-64');
    if (!terminal) return;
    const div = document.createElement('div');
    div.className = 'text-slate-500 mb-1';
    div.textContent = line;
    terminal.insertBefore(div, terminal.lastElementChild);
    terminal.scrollTop = terminal.scrollHeight;
  }

  const stepOrder = ['strategy', 'content', 'platform', 'growth', 'optimization'];
  function setStepState(step, state, subtitle) {
    const root = document.querySelector(`[data-step="${step}"]`);
    if (!root) return;
    const circle = root.querySelector('div.w-8.h-8');
    const icon = circle?.querySelector('.material-symbols-outlined');
    const title = root.querySelector('p.text-xs.font-bold');
    const sub = root.querySelectorAll('p')[1];
    const bar = root.querySelector('div.bg-primary') || root.querySelector('div.bg-slate-100 div');

    const resetClasses = (el, cls) => { if (!el) return; el.className = cls; };
    const resetCircle = () => resetClasses(circle, 'w-8 h-8 rounded-full flex items-center justify-center z-10 shrink-0');

    resetCircle();
    switch (state) {
      case 'done':
        circle.className += ' bg-emerald-500 border border-emerald-400 shadow-lg shadow-emerald-400/30';
        if (icon) { icon.textContent = 'check'; icon.className = 'material-symbols-outlined text-white text-sm'; }
        if (title) title.className = 'text-xs font-bold text-emerald-400';
        if (sub && subtitle) sub.textContent = subtitle;
        if (bar) bar.style.width = '100%';
        break;
      case 'active':
        circle.className += ' bg-primary border border-primary shadow-lg shadow-primary/30';
        if (icon) { icon.textContent = 'bolt'; icon.className = 'material-symbols-outlined text-white text-sm animate-pulse'; }
        if (title) title.className = 'text-xs font-bold text-primary';
        if (sub && subtitle) sub.textContent = subtitle;
        if (bar) bar.style.width = '65%';
        break;
      case 'error':
        circle.className += ' bg-red-500 border border-red-400 shadow-lg shadow-red-400/30';
        if (icon) { icon.textContent = 'error'; icon.className = 'material-symbols-outlined text-white text-sm'; }
        if (title) title.className = 'text-xs font-bold text-red-400';
        if (sub && subtitle) sub.textContent = subtitle;
        if (bar) bar.style.width = '0%';
        break;
      default:
        circle.className += ' bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700';
        if (icon) { icon.textContent = 'more_horiz'; icon.className = 'material-symbols-outlined text-slate-400 text-sm'; }
        if (title) title.className = 'text-xs font-bold text-slate-400';
        if (sub && subtitle) sub.textContent = subtitle;
        if (bar) bar.style.width = '0%';
    }
  }

  function renderPipelineFromStatus(statusText) {
    const status = (statusText || '').toUpperCase();
    const mapping = [
      ['QUEUED', 'strategy'],
      ['PENDING', 'strategy'],
      ['INIT', 'strategy'],
      ['RUNNING_STRATEGY', 'strategy'],
      ['RUNNING', 'content'],
      ['RUNNING_CONTENT', 'content'],
      ['GENERATING', 'content'],
      ['ADAPTING', 'platform'],
      ['RUNNING_PLATFORM', 'platform'],
      ['PLATFORM', 'platform'],
      ['POST', 'growth'],
      ['RUNNING_GROWTH', 'growth'],
      ['RUNNING_OPTIMIZATION', 'optimization'],
      ['SUCCEEDED', 'optimization'],
      ['COMPLETED', 'optimization'],
      ['FAILED', 'optimization'],
    ];
    let current = 'strategy';
    for (const [key, step] of mapping) {
      if (status.includes(key)) { current = step; break; }
    }

    stepOrder.forEach((s) => setStepState(s, 'todo'));
    const idx = stepOrder.indexOf(current);
    stepOrder.forEach((s, i) => {
      if (i < idx) setStepState(s, 'done');
      if (i === idx) setStepState(s, status.includes('FAILED') ? 'error' : 'active');
    });
    if (status.includes('SUCCEEDED') || status.includes('COMPLETED')) stepOrder.forEach((s) => setStepState(s, 'done'));
    if (status.includes('FAILED')) setStepState('optimization', 'error', '任务失败，请检查日志');
  }

  function appendLogsFromJob(job) {
    const logs = job?.output?.logs || [];
    if (!Array.isArray(logs) || !logs.length) return;
    const terminal = document.querySelector('[data-purpose="live_stream.log"]')?.closest('section')?.querySelector('.p-4.h-64')
      || document.querySelector('.p-4.h-64');
    if (!terminal) return;
    const existing = Array.from(terminal.querySelectorAll('div')).map((d) => d.textContent);
    logs.forEach((line) => {
      if (!existing.includes(line)) appendLog(line);
    });
  }

  function pickJobId() {
    try {
      const list = JSON.parse(localStorage.getItem('stitch_job_ids') || '[]');
      if (Array.isArray(list) && list.length) return list[list.length - 1];
    } catch {}
    return localStorage.getItem('stitch_last_job_id');
  }

  async function pollJobStatus() {
    const jobId = pickJobId();
    if (!jobId || !api) return;
    try {
      const res = await api(`/api/jobs/${jobId}`);
      const job = res?.job || res;
      if (!job) return;
      renderPipelineFromStatus(job.status || job.state || '');
      appendLogsFromJob(job);
      return job.status || job.state || '';
    } catch {
      // silent
    }
  }

  // 定时轮询控制
  let pollIntervalId = null;
  function startPolling() {
    if (pollIntervalId) clearInterval(pollIntervalId);
    // 立即执行一次
    pollJobStatus().then((status) => {
      if (status && (status.toUpperCase().includes('COMPLETED') || status.toUpperCase().includes('ERROR') || status.toUpperCase().includes('SUCCEEDED') || status.toUpperCase().includes('FAILED'))) {
        stopPolling();
      }
    });
    // 然后每1秒轮询一次
    pollIntervalId = setInterval(async () => {
      const status = await pollJobStatus();
      if (status && (status.toUpperCase().includes('COMPLETED') || status.toUpperCase().includes('ERROR') || status.toUpperCase().includes('SUCCEEDED') || status.toUpperCase().includes('FAILED'))) {
        stopPolling();
      }
    }, 1000);
  }

  function stopPolling() {
    if (pollIntervalId) {
      clearInterval(pollIntervalId);
      pollIntervalId = null;
    }
  }

  async function runJob() {
    try {
      saveSelectedPlatforms();
      const merchant = getFieldValue(FIELD_LABEL_ALIASES.merchant);
      const goods = getFieldValue(FIELD_LABEL_ALIASES.goods);
      const campaign = getFieldValue(FIELD_LABEL_ALIASES.campaign);
      const style = getFieldValue(FIELD_LABEL_ALIASES.style);
      const audience = getFieldValue(FIELD_LABEL_ALIASES.audience);
      const goal = getFieldValue(FIELD_LABEL_ALIASES.goal);
      const platforms = getCheckedPlatforms();
      const toggles = getToggles();
      const note = document.querySelector('textarea')?.value || '';

      const targets = platforms.length ? platforms : ['多平台'];
      appendLog(`[00:00:00] INFO: Starting job for ${targets.length} platform(s)...`);

      const createdIds = [];
      let idx = 0;
      for (const platform of targets) {
        idx += 1;
        appendLog(`[00:00:${String(idx).padStart(2, '0')}] INFO: Creating job for ${platform}...`);
        const res = await api('/api/jobs', {
          method: 'POST',
          body: {
            name: `${goods || '内容生成'} · ${platform}`,
            input: { merchant, goods, campaign, style, audience, goal, platforms: [platform], toggles, note },
          },
        });
        createdIds.push(res.id);
        appendLog(`[00:00:${String(idx + 1).padStart(2, '0')}] SUCCESS: Job created (${platform}): ${res.id}`);
      }

      if (createdIds.length) {
        localStorage.setItem('stitch_last_job_id', createdIds[createdIds.length - 1]);
        localStorage.setItem('stitch_job_ids', JSON.stringify(createdIds));
        // 启动轮询，实时获取任务状态和日志
        startPolling();
      }
      toast(`已生成 ${createdIds.length} 个平台版本`, 'success');
      navigate('results');
    } catch (e) {
      toast('生成失败：请先登录（或检查后端）', 'error');
    }
  }

  // main CTA
  const cta = byAnyText('button', ['开始 AI 协作生成', 'Start AI Collaboration', 'AI協調生成を開始']);
  if (cta) cta.addEventListener('click', (e) => { e.preventDefault(); runJob(); });

  // header buttons
  const assetBtn = document.querySelector('button[data-page="favorites"]') || byAnyText('button', ['内容资产库', 'Content Asset Library', 'コンテンツ資産ライブラリ']);
  if (assetBtn) assetBtn.addEventListener('click', () => navigate('favorites'));
  const notifyBtn = Array.from(document.querySelectorAll('button')).find((btn) => {
    const icon = btn.querySelector('.material-symbols-outlined');
    return icon && icon.textContent.trim() === 'notifications';
  });
  if (notifyBtn) notifyBtn.addEventListener('click', async () => {
    try {
      const res = await api('/api/notifications');
      const items = res.items || [];
      const html = `
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${items.length ? items.map((n) => `
            <div style="padding:12px; border:1px solid rgba(148,163,184,.14); border-radius:12px; background:rgba(148,163,184,.06);">
              <div style="display:flex; justify-content:space-between; gap:12px;">
                <div style="font-weight:700; color:#e2e8f0;">${n.title}</div>
                <div style="color:#94a3b8;">${String(n.created_at || '').replace('T',' ').slice(0,19)}</div>
              </div>
              <div style="margin-top:6px; color:#cbd5e1;">${n.body}</div>
            </div>
          `).join('') : '<div style="color:#94a3b8;">暂无通知（可先进行登录/生成/收藏等操作产生事件）</div>'}
        </div>
      `;
      openOverlay('通知中心', html);
    } catch {
      toast('加载通知失败：请先登录', 'error');
    }
  });

  // sidebar nav
  const navLinks = Array.from(document.querySelectorAll('a[data-page]'));
  for (const link of navLinks) {
    const page = link.getAttribute('data-page');
    if (!page) continue;
    link.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      navigate(page);
    });
  }

  bindPlatformSelectionPersistence();

  // Personalization: apply backend recommendations to reduce prompt burden
  (async function applyRecommendations() {
    try {
      const res = await api('/api/profile/recommendations');
      const rec = res.recommendations?.defaults || {};

      const setFieldValue = (labelText, want) => {
        if (!want) return false;
        const aliases = Array.isArray(labelText) ? labelText : [labelText];
        const label = Array.from(document.querySelectorAll('label')).find((l) => aliases.some((name) => (l.textContent || '').includes(name)));
        const wrap = label?.closest('div');
        const input = wrap?.querySelector('input[type="text"]');
        if (input) {
          input.value = String(want);
          return true;
        }
        const sel = wrap?.querySelector('select');
        if (!sel) return false;
        const opt = Array.from(sel.options).find((o) => (o.textContent || '').includes(String(want)));
        if (opt) {
          sel.value = opt.value;
          return true;
        }
        return false;
      };

      const applied = [];
      if (setFieldValue(FIELD_LABEL_ALIASES.goal, rec.goal)) applied.push(['goal', rec.goal]);
      if (setFieldValue(FIELD_LABEL_ALIASES.style, rec.style)) applied.push(['style', rec.style]);
      if (setFieldValue(FIELD_LABEL_ALIASES.audience, rec.audience)) applied.push(['audience', rec.audience]);

      // platforms checkboxes
      const savedPlatforms = readSavedPlatforms();
      if (savedPlatforms.length) {
        restoreSelectedPlatforms();
      } else if (Array.isArray(rec.platforms) && rec.platforms.length) {
        const labels = getPlatformOptionLabels();
        for (const p of rec.platforms) {
          const l = labels.find((x) => (x.textContent || '').includes(p));
          const cb = l?.querySelector('input[type="checkbox"]');
          if (cb) cb.checked = true;
        }
        saveSelectedPlatforms();
        applied.push(['platforms', rec.platforms.join(',')]);
      }

      if (applied.length) {
        await api('/api/analytics/events', {
          method: 'POST',
          body: { name: 'action', path: location.pathname, platform: 'Web', status: 'SUCCESS', meta: { action: 'apply_recommendations', applied } },
        }).catch(() => {});
      }
    } catch {
      // ignore (not logged in or no data yet)
    }
  })();

  // Pipeline live watcher
  renderPipelineFromStatus('INIT');
  // 页面加载时，检查是否有正在进行的任务，若有则启动轮询
  const currentJobId = pickJobId();
  if (currentJobId) {
    try {
      api(`/api/jobs/${currentJobId}`).then(res => {
        const job = res?.job || res;
        const status = job?.status || '';
        const statusUpper = status.toUpperCase();
        if (status && !statusUpper.includes('COMPLETED') && !statusUpper.includes('ERROR') && !statusUpper.includes('SUCCEEDED') && !statusUpper.includes('FAILED')) {
          startPolling();
        }
      }).catch(() => {});
    } catch {}
  }
})();

