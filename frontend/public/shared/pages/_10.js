(function () {
  const { api, toast } = window.Stitch || {};
  if (!api) return;
  let isApplyingForm = false;

  function qsa(sel, root = document) {
    return Array.from(root.querySelectorAll(sel));
  }
  function qs(sel, root = document) {
    return root.querySelector(sel);
  }

  const I18N = {
    'zh-CN': {
      toastAutoSaved: '设置已自动保存',
      toastSaveFailed: '保存失败：请先登录',
      providerConnected: '已连接',
      providerDisabled: '已停用',
      providerNeedAuth: '需授权',
      actionConfig: '配置',
      actionRemove: '移除',
      actionDisable: '停用',
      actionEnable: '启用',
      toastProviderDisabled: '已停用供应商',
      toastProviderEnabled: '已启用供应商',
      toastProviderRemoved: '已移除供应商',
      toastProviderSaved: '已保存供应商配置',
      toastProviderAdded: '已添加供应商',
      toastProviderAddFailed: '添加失败：请先登录',
      confirmRemoveProvider: '确认移除供应商「{name}」？',
      promptBaseUrl: '基础 URL',
      promptQuota: '配额消耗（0-100）',
      promptStatus: '状态（CONNECTED / NEED_AUTH / DISABLED）',
      promptProviderName: '供应商名称',
      promptBadge: '头像缩写（2个字符）',
      toastResetSuccess: '已从后端重置为已保存配置',
      toastResetFailed: '重置失败：请先登录',
      toastSaved: '已保存更改',
      toastExportSuccess: '已导出 settings.json',
      toastExportFailed: '导出失败',
    },
    'en-US': {
      toastAutoSaved: 'Settings auto-saved',
      toastSaveFailed: 'Save failed: please sign in first',
      providerConnected: 'Connected',
      providerDisabled: 'Disabled',
      providerNeedAuth: 'Needs Authorization',
      actionConfig: 'Configure',
      actionRemove: 'Remove',
      actionDisable: 'Disable',
      actionEnable: 'Enable',
      toastProviderDisabled: 'Provider disabled',
      toastProviderEnabled: 'Provider enabled',
      toastProviderRemoved: 'Provider removed',
      toastProviderSaved: 'Provider settings saved',
      toastProviderAdded: 'Provider added',
      toastProviderAddFailed: 'Add failed: please sign in first',
      confirmRemoveProvider: 'Remove provider "{name}"?',
      promptBaseUrl: 'Base URL',
      promptQuota: 'Quota usage (0-100)',
      promptStatus: 'Status (CONNECTED / NEED_AUTH / DISABLED)',
      promptProviderName: 'Provider name',
      promptBadge: 'Avatar initials (2 chars)',
      toastResetSuccess: 'Reset to saved backend settings',
      toastResetFailed: 'Reset failed: please sign in first',
      toastSaved: 'Changes saved',
      toastExportSuccess: 'Exported settings.json',
      toastExportFailed: 'Export failed',
    },
    'ja-JP': {
      toastAutoSaved: '設定を自動保存しました',
      toastSaveFailed: '保存に失敗しました：先にログインしてください',
      providerConnected: '接続済み',
      providerDisabled: '無効',
      providerNeedAuth: '認証が必要',
      actionConfig: '設定',
      actionRemove: '削除',
      actionDisable: '無効化',
      actionEnable: '有効化',
      toastProviderDisabled: 'プロバイダーを無効化しました',
      toastProviderEnabled: 'プロバイダーを有効化しました',
      toastProviderRemoved: 'プロバイダーを削除しました',
      toastProviderSaved: 'プロバイダー設定を保存しました',
      toastProviderAdded: 'プロバイダーを追加しました',
      toastProviderAddFailed: '追加に失敗しました：先にログインしてください',
      confirmRemoveProvider: 'プロバイダー「{name}」を削除しますか？',
      promptBaseUrl: 'ベースURL',
      promptQuota: '使用率（0-100）',
      promptStatus: '状態（CONNECTED / NEED_AUTH / DISABLED）',
      promptProviderName: 'プロバイダー名',
      promptBadge: '略称（2文字）',
      toastResetSuccess: '保存済み設定にリセットしました',
      toastResetFailed: 'リセットに失敗しました：先にログインしてください',
      toastSaved: '変更を保存しました',
      toastExportSuccess: 'settings.json をエクスポートしました',
      toastExportFailed: 'エクスポートに失敗しました',
    },
  };

  function t(key, vars = {}) {
    const lang = window.Stitch?.getLanguage?.() || 'zh-CN';
    const dict = I18N[lang] || I18N['zh-CN'];
    let text = dict[key] || I18N['zh-CN'][key] || key;
    Object.entries(vars).forEach(([k, v]) => {
      text = text.replace(`{${k}}`, String(v));
    });
    return text;
  }

  async function loadSettingsSafe() {
    try {
      const res = await api('/api/settings');
      return res.settings || {};
    } catch {
      return {};
    }
  }

  async function saveSettings(settings) {
    await api('/api/settings', { method: 'PUT', body: settings });
  }

  function serializeForm() {
    const data = {};
    const els = qsa('input, select, textarea');
    els.forEach((el, idx) => {
      const key = el.id || el.name || el.getAttribute('placeholder') || `field_${idx}`;
      if (el.type === 'checkbox') data[key] = !!el.checked;
      else if (el.type === 'range') data[key] = Number(el.value);
      else data[key] = el.value;
    });
    return data;
  }

  function applyForm(settings) {
    isApplyingForm = true;
    const els = qsa('input, select, textarea');
    els.forEach((el, idx) => {
      const key = el.id || el.name || el.getAttribute('placeholder') || `field_${idx}`;
      if (!(key in settings)) return;
      if (el.type === 'checkbox') el.checked = !!settings[key];
      else el.value = settings[key];
    });
    isApplyingForm = false;
  }

  let saveTimer = null;
  function scheduleSave() {
    if (isApplyingForm) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        const current = await loadSettingsSafe();
        const next = { ...current, ...serializeForm() };
        if (next.global_language && window.Stitch?.setLanguage) {
          window.Stitch.setLanguage(next.global_language);
        }
        await saveSettings(next);
        toast?.(t('toastAutoSaved'), 'success');
      } catch {
        toast?.(t('toastSaveFailed'), 'error');
      }
    }, 500);
  }

  // Auto-save on any change
  qsa('input, select, textarea').forEach((el) => {
    el.addEventListener('change', scheduleSave);
    el.addEventListener('input', scheduleSave);
  });

  const languageSelect = qs('#global_language');
  if (languageSelect && window.Stitch?.getLanguage) {
    languageSelect.value = window.Stitch.getLanguage();
    languageSelect.addEventListener('change', () => {
      if (isApplyingForm) return;
      window.Stitch?.setLanguage?.(languageSelect.value);
    });
  }

  // Load existing settings
  api('/api/settings')
    .then((res) => {
      if (res.settings) applyForm(res.settings);
      if (languageSelect && window.Stitch?.getLanguage) {
        languageSelect.value = res.settings?.global_language || window.Stitch.getLanguage();
      }
    })
    .catch(() => {});

  // Tabs: HTML uses onclick="switchTab('general')"
  function setTabActive(tab) {
    const btnGeneral = qs('#tab-general');
    const btnLlm = qs('#tab-llm');
    const btnWorkflow = qs('#tab-workflow');
    const buttons = [
      ['general', btnGeneral],
      ['llm', btnLlm],
      ['workflow', btnWorkflow],
    ];
    buttons.forEach(([k, b]) => {
      if (!b) return;
      if (k === tab) b.className = 'tab-active py-3 md:py-4 px-4 md:px-6 text-xs md:text-sm leading-tight font-medium transition-colors hover:text-primary whitespace-nowrap';
      else b.className = 'py-3 md:py-4 px-4 md:px-6 text-xs md:text-sm leading-tight font-medium text-slate-400 transition-colors hover:text-primary whitespace-nowrap';
    });

    const panels = [
      ['general', qs('#panel-general')],
      ['llm', qs('#panel-llm')],
      ['workflow', qs('#panel-workflow')],
    ];
    panels.forEach(([k, p]) => {
      if (!p) return;
      if (k === tab) {
        p.classList.remove('hidden');
        p.classList.add('block');
      } else {
        p.classList.add('hidden');
        p.classList.remove('block');
      }
    });
  }

  window.switchTab = window.switchTab || function (tab) {
    setTabActive(tab);
    // Light analytics persistence: remember last tab
    try {
      localStorage.setItem('stitch_settings_tab', tab);
    } catch {
      // ignore
    }
  };

  // Restore last tab
  try {
    const last = localStorage.getItem('stitch_settings_tab');
    if (last) setTabActive(last);
  } catch {
    // ignore
  }

  // LLM providers: make the table backed by /api/settings (llm_providers)
  function normalizeProviders(list) {
    const arr = Array.isArray(list) ? list : [];
    return arr
      .map((p, idx) => ({
        id: String(p.id || `prov_${idx + 1}`),
        name: String(p.name || 'Provider'),
        base_url: String(p.base_url || ''),
        status: String(p.status || 'NEED_AUTH'), // CONNECTED | NEED_AUTH | DISABLED
        quota_pct: Number.isFinite(Number(p.quota_pct)) ? Number(p.quota_pct) : 0,
        badge: String(p.badge || '').slice(0, 2).toUpperCase(),
      }))
      .slice(0, 50);
  }

  function statusToUi(status) {
    if (status === 'CONNECTED') return { text: t('providerConnected'), cls: 'px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded-full' };
    if (status === 'DISABLED') return { text: t('providerDisabled'), cls: 'px-2 py-1 bg-slate-500/20 text-slate-300 text-xs rounded-full' };
    return { text: t('providerNeedAuth'), cls: 'px-2 py-1 bg-yellow-500/20 text-yellow-400 text-xs rounded-full' };
  }

  function renderProviders(tbody, providers, onAction) {
    tbody.innerHTML = '';
    providers.forEach((p) => {
      const tr = document.createElement('tr');
      tr.className = 'hover:bg-darkBg/50 transition-colors';
      const st = statusToUi(p.status);
      const safeUrl = p.base_url || '—';
      // Keep DOM shape close to prototype: 2 action buttons (配置 + 停用/启用/移除)
      const secondLabel = p.status === 'NEED_AUTH' ? t('actionRemove') : p.status === 'DISABLED' ? t('actionEnable') : t('actionDisable');
      const secondAction = p.status === 'NEED_AUTH' ? 'remove' : 'toggle';
      tr.innerHTML = `
        <td class="py-4">
          <div class="flex items-center">
            <div class="w-8 h-8 bg-slate-700 rounded-full mr-3 flex items-center justify-center text-xs">${(p.badge || p.name.slice(0, 2)).toUpperCase()}</div>
            <span class="font-medium">${p.name}</span>
          </div>
        </td>
        <td class="py-4 text-sm text-slate-400 italic">${safeUrl}</td>
        <td class="py-4"><span class="${st.cls}">${st.text}</span></td>
        <td class="py-4">
          <div class="w-32 h-2 bg-slate-700 rounded-full">
            <div class="bg-primary h-full rounded-full" style="width: ${Math.max(0, Math.min(100, p.quota_pct))}%"></div>
          </div>
        </td>
        <td class="py-4 text-right">
          <button class="text-slate-400 hover:text-white mr-3" data-action="config" data-id="${p.id}">${t('actionConfig')}</button>
          <button class="text-red-400 hover:text-red-300" data-action="${secondAction}" data-id="${p.id}">${secondLabel}</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    qsa('button[data-action]', tbody).forEach((b) => {
      b.addEventListener('click', (e) => {
        e.preventDefault();
        const id = b.getAttribute('data-id');
        const action = b.getAttribute('data-action');
        if (!id || !action) return;
        onAction(action, id);
      });
    });
  }

  async function hydrateProviders() {
    const panel = qs('#panel-llm');
    if (!panel) return;
    const tbody = panel.querySelector('tbody');
    if (!tbody) return;

    const settings = await loadSettingsSafe();
    let providers = normalizeProviders(settings.llm_providers);

    // If no saved providers yet, derive from existing DOM once
    if (!providers.length) {
      const rows = qsa('tr', tbody);
      providers = rows
        .map((r, i) => {
          const name = r.querySelector('td span.font-medium')?.textContent?.trim() || `Provider-${i + 1}`;
          const url = r.querySelector('td.text-slate-400.italic')?.textContent?.trim() || '';
          const badge = r.querySelector('div.w-8')?.textContent?.trim() || name.slice(0, 2);
          const statusTxt = r.querySelector('td span.px-2')?.textContent?.trim() || '';
          const status = statusTxt.includes('已连接') ? 'CONNECTED' : statusTxt.includes('停用') ? 'DISABLED' : 'NEED_AUTH';
          const width = r.querySelector('td div.bg-primary')?.getAttribute('style') || '';
          const pct = Number(width.match(/(\d+)\%/)?.[1] || 0);
          return { id: `prov_${i + 1}`, name, base_url: url, status, quota_pct: pct, badge };
        })
        .filter(Boolean);
      // persist initial snapshot so refresh is stable
      await saveSettings({ ...settings, llm_providers: providers });
    }

    async function commit(nextProviders) {
      const current = await loadSettingsSafe();
      await saveSettings({ ...current, llm_providers: nextProviders });
    }

    renderProviders(tbody, providers, async (action, id) => {
      const cur = normalizeProviders((await loadSettingsSafe()).llm_providers);
      const idx = cur.findIndex((p) => p.id === id);
      if (idx < 0) return;
      const p = cur[idx];
      if (action === 'toggle') {
        p.status = p.status === 'DISABLED' ? 'NEED_AUTH' : 'DISABLED';
        await commit(cur);
        toast?.(p.status === 'DISABLED' ? t('toastProviderDisabled') : t('toastProviderEnabled'), 'success');
        hydrateProviders();
        return;
      }
      if (action === 'remove') {
        if (!confirm(t('confirmRemoveProvider', { name: p.name }))) return;
        cur.splice(idx, 1);
        await commit(cur);
        toast?.(t('toastProviderRemoved'), 'success');
        hydrateProviders();
        return;
      }
      if (action === 'config') {
        const base = prompt(t('promptBaseUrl'), p.base_url) ?? p.base_url;
        const quota = prompt(t('promptQuota'), String(p.quota_pct)) ?? String(p.quota_pct);
        const status = prompt(t('promptStatus'), p.status) ?? p.status;
        p.base_url = String(base).trim();
        p.quota_pct = Math.max(0, Math.min(100, Number(quota) || 0));
        p.status = ['CONNECTED', 'NEED_AUTH', 'DISABLED'].includes(String(status).trim()) ? String(status).trim() : p.status;
        await commit(cur);
        toast?.(t('toastProviderSaved'), 'success');
        hydrateProviders();
      }
    });

    const addBtn = qs('#add-provider-btn', panel);
    if (addBtn && !addBtn.__stitchBound) {
      addBtn.__stitchBound = true;
      addBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
          const settings = await loadSettingsSafe();
          const list = normalizeProviders(settings.llm_providers);
          const name = (prompt(t('promptProviderName'), 'New Provider') || '').trim();
          if (!name) return;
          const base_url = (prompt(t('promptBaseUrl'), 'https://api.example.com') || '').trim();
          const badge = (prompt(t('promptBadge'), name.slice(0, 2)) || name.slice(0, 2)).trim().slice(0, 2);
          list.unshift({
            id: `prov_${Date.now()}`,
            name,
            base_url,
            status: 'NEED_AUTH',
            quota_pct: 0,
            badge,
          });
          await saveSettings({ ...settings, llm_providers: list });
          toast?.(t('toastProviderAdded'), 'success');
          hydrateProviders();
        } catch {
          toast?.(t('toastProviderAddFailed'), 'error');
        }
      });
    }
  }

  hydrateProviders().catch(() => {});

  // Footer actions: Reset / Save changes (explicit, user-visible)
  const footer = document.querySelector('footer');
  if (footer) {
    const resetBtn = qs('#reset-settings-btn', footer);
    const saveBtn = qs('#save-settings-btn', footer);
    if (resetBtn && !resetBtn.__stitchBound) {
      resetBtn.__stitchBound = true;
      resetBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
          const settings = await loadSettingsSafe();
          applyForm(settings);
          // Sync slider value labels if present
          const rangeEls = qsa('input[type="range"]');
          const concurrency = rangeEls.find((r) => String(r.max) === '64');
          const cache = rangeEls.find((r) => String(r.max) === '1440');
          if (concurrency) {
            const val = document.getElementById('concurrency-val');
            if (val) val.innerText = concurrency.value;
          }
          if (cache) {
            const val = document.getElementById('cache-val');
            if (val) val.innerText = cache.value;
          }
          await hydrateProviders();
          toast?.(t('toastResetSuccess'), 'success');
        } catch {
          toast?.(t('toastResetFailed'), 'error');
        }
      });
    }
    if (saveBtn && !saveBtn.__stitchBound) {
      saveBtn.__stitchBound = true;
      saveBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
          const current = await loadSettingsSafe();
          const next = { ...current, ...serializeForm() };
          if (next.global_language && window.Stitch?.setLanguage) {
            window.Stitch.setLanguage(next.global_language);
          }
          await saveSettings(next);
          toast?.(t('toastSaved'), 'success');
        } catch {
          toast?.(t('toastSaveFailed'), 'error');
        }
      });
    }
  }

  // Export settings button (if exists)
  const exportBtn = qsa('button').find((b) => (b.textContent || '').includes('导出'));
  if (exportBtn) {
    exportBtn.addEventListener('click', async () => {
      try {
        const settings = await loadSettingsSafe();
        const blob = new Blob([JSON.stringify(settings || {}, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'settings.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast?.(t('toastExportSuccess'), 'success');
      } catch {
        toast?.(t('toastExportFailed'), 'error');
      }
    });
  }
})();
