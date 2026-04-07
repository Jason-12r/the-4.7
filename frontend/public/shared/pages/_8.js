(function () {
  const { api, toast, navigate } = window.Stitch || {};
  if (!api) return;

  const qs = (sel, root = document) => root.querySelector(sel);
  const createEl = (html) => {
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    return tpl.content.firstElementChild;
  };

  const searchInput = document.getElementById('floating-search-input');
  const searchBtn = document.getElementById('floating-search-btn');
  const exportBtn = document.getElementById('btn-export-csv');
  const newTaskBtn = document.getElementById('btn-new-task');
  const pageSizeSelect = document.getElementById('page-size-select');
  const tableBody = qs('#archive-table tbody');
  const totalEl = qs('[data-purpose="pagination"] span span');
  const paginationBox = document.getElementById('pagination-pages');
  const newTaskModal = document.getElementById('new-task-modal');
  const newTaskForm = document.getElementById('new-task-form');
  const headerSection = document.querySelector('[data-purpose="page-title"]')?.closest('header') || document.querySelector('[data-purpose="archive-page-container"]');

  const state = {
    q: '',
    status: 'all',
    start: '',
    end: '',
    page: 1,
    pageSize: 20,
  };

  const priorityClass = {
    紧急: 'bg-red-500/10 text-red-400 border border-red-500/20',
    高: 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20',
    中: 'bg-slate-500/10 text-slate-400 border border-slate-500/20',
    普通: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
  };

  const statusClass = {
    completed: {
      text: '已完成',
      cls: 'status-tag bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    },
    cancelled: {
      text: '已取消',
      cls: 'status-tag bg-slate-500/10 text-slate-400 border-slate-500/20',
    },
    closed: {
      text: '异常关闭',
      cls: 'status-tag bg-red-500/10 text-red-400 border-red-500/20',
    },
  };

  function fmtDate(s) {
    if (!s) return '';
    return s.replace('T', ' ').slice(0, 16);
  }

  function renderRows(items) {
    if (!tableBody) return;
    tableBody.innerHTML = '';
    if (!items.length) {
      tableBody.appendChild(
        createEl(
          `<tr class="table-row-hover"><td colspan="7" class="px-6 py-6 text-center text-slate-500">暂无数据</td></tr>`
        )
      );
      return;
    }

    items.forEach((it) => {
      const priCls = priorityClass[it.priority] || priorityClass['普通'];
      const statusMeta = statusClass[it.status] || statusClass.closed;
      const row = createEl(`
        <tr class="table-row-hover transition-colors">
          <td class="px-6 py-4 text-sm font-mono text-primary">${it.task_no}</td>
          <td class="px-6 py-4 text-sm font-medium text-slate-200"><span class="title-chip">${it.title}</span></td>
          <td class="px-6 py-4">
            <div class="flex items-center gap-2">
              <div class="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center text-[10px] text-white">${it.owner_initial || '?'}</div>
              <span class="text-sm text-slate-400">${it.owner}</span>
            </div>
          </td>
          <td class="px-6 py-4"><span class="${priCls} text-xs px-2 py-1 rounded">${it.priority}</span></td>
          <td class="px-6 py-4 text-sm text-slate-400">${fmtDate(it.completed_at)}</td>
          <td class="px-6 py-4"><span class="${statusMeta.cls}">${statusMeta.text}</span></td>
          <td class="px-6 py-4 text-right">
            <button class="glass-btn glass-btn--ghost text-sm font-medium px-3 py-2">查看详情</button>
          </td>
        </tr>
      `);
      const btn = qs('button', row);
      btn?.addEventListener('click', () => {
        const jobId = String(it.id || '').trim() || String(it.task_no || '').replace(/^#?TASK-/, 'job_').toLowerCase();
        if (!jobId) return;
        localStorage.setItem('stitch_last_job_id', jobId);
        navigate?.('task-trace');
      });
      tableBody.appendChild(row);
    });
  }

  function renderPagination(total) {
    if (!paginationBox) return;
    const maxPage = Math.max(1, Math.ceil(total / state.pageSize));
    const pages = [1, state.page - 1, state.page, state.page + 1, maxPage]
      .filter((p) => p >= 1 && p <= maxPage)
      .sort((a, b) => a - b)
      .filter((p, i, arr) => (i === 0 ? true : p !== arr[i - 1]));

    const btnBase = 'glass-btn glass-btn--ghost glass-btn--square text-slate-200 text-sm';
    paginationBox.innerHTML = '';

    const prev = createEl(`
      <button class="glass-btn glass-btn--ghost glass-btn--icon" ${state.page === 1 ? 'disabled' : ''}>
        <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 19l-7-7 7-7" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/></svg>
      </button>`);
    prev.addEventListener('click', () => {
      if (state.page > 1) {
        state.page -= 1;
        hydrate();
      }
    });
    paginationBox.appendChild(prev);

    pages.forEach((p, idx) => {
      if (idx > 0 && pages[idx - 1] + 1 < p) {
        paginationBox.appendChild(createEl(`<span class="text-slate-600">...</span>`));
      }
      const btn = createEl(`<button class="${btnBase} ${p === state.page ? 'glass-btn--primary is-active font-bold' : ''}">${p}</button>`);
      btn.addEventListener('click', () => {
        state.page = p;
        hydrate();
      });
      paginationBox.appendChild(btn);
    });

    const next = createEl(`
      <button class="glass-btn glass-btn--ghost glass-btn--icon" ${state.page >= maxPage ? 'disabled' : ''}>
        <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/></svg>
      </button>`);
    next.addEventListener('click', () => {
      if (state.page < maxPage) {
        state.page += 1;
        hydrate();
      }
    });
    paginationBox.appendChild(next);
  }

  function renderEnterpriseOverview(payload) {
    if (!headerSection) return;
    const existing = headerSection.parentElement?.querySelector('[data-purpose="archive-enterprise-overview"]');
    if (existing) existing.remove();

    const experiments = Array.isArray(payload?.experiments) ? payload.experiments : [];
    const latestExperiment = experiments[0] || null;
    const latestDecision = latestExperiment?.decision || {};
    const profile = payload?.profile || null;
    const prefs = profile?.profile?.preferences || profile?.preferences || {};
    const learning = profile?.profile?.learning || profile?.learning || {};

    const panel = createEl(`
      <section data-purpose="archive-enterprise-overview" class="panel-glass p-5 grid gap-3 md:grid-cols-4">
        <div class="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div class="text-[10px] uppercase tracking-widest text-slate-500">最近实验</div>
          <div class="mt-1 text-sm font-semibold text-slate-100">${latestExperiment ? latestExperiment.job_id : '暂无'}</div>
          <div class="text-[11px] text-slate-400">${experiments.length} 个实验记录</div>
        </div>
        <div class="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div class="text-[10px] uppercase tracking-widest text-slate-500">最佳版本</div>
          <div class="mt-1 text-sm font-semibold text-slate-100">${latestDecision.best_version_id || learning.best_version_id || '未决出'}</div>
          <div class="text-[11px] text-slate-400">分数 ${Number(latestDecision.best_score || learning.last_score || 0)}</div>
        </div>
        <div class="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div class="text-[10px] uppercase tracking-widest text-slate-500">下一变量</div>
          <div class="mt-1 text-sm font-semibold text-slate-100">${latestDecision.next_variable || learning.next_variable || 'cta_position'}</div>
          <div class="text-[11px] text-slate-400">${latestDecision.keep_reason || (latestDecision.should_keep ? '建议保留' : '继续微调')}</div>
        </div>
        <div class="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div class="text-[10px] uppercase tracking-widest text-slate-500">画像摘要</div>
          <div class="mt-1 text-sm font-semibold text-slate-100">${prefs.tone || '自然'} · ${prefs.cta || '低门槛咨询'}</div>
          <div class="text-[11px] text-slate-400">${Array.isArray(prefs.platform_mix) && prefs.platform_mix.length ? prefs.platform_mix.join(' / ') : '待学习'}</div>
        </div>
      </section>
    `);
    headerSection?.parentElement?.insertBefore(panel, headerSection.nextSibling);
  }

  let refreshTimer = null;
  let loading = false;

  renderRows([]);
  renderPagination(0);

  async function hydrate({ silent = false } = {}) {
    if (loading) return;
    loading = true;
    state.q = (searchInput?.value || '').trim();
    try {
      const qsObj = new URLSearchParams({
        q: state.q,
        status: state.status,
        start: state.start,
        end: state.end,
        page: String(state.page),
        pageSize: String(state.pageSize),
      });
      const res = await api(`/api/jobs/archive?${qsObj.toString()}`);
      renderRows(res.items || []);
      if (totalEl) totalEl.textContent = (res.total || 0).toLocaleString();
      renderPagination(res.total || 0);
      api('/api/enterprise/snapshot?limit=3').then((snapshotRes) => {
        renderEnterpriseOverview({
          experiments: snapshotRes?.experiments || [],
          profile: snapshotRes?.profile || null,
        });
      }).catch(() => {});
    } catch (err) {
      if (!silent) toast?.('加载历史任务失败，请稍后重试', 'error');
      console.error(err);
      renderRows([]);
      if (totalEl) totalEl.textContent = '0';
      renderPagination(0);
    } finally {
      loading = false;
    }
  }

  // Event bindings
  searchBtn?.addEventListener('click', () => {
    state.page = 1;
    hydrate();
  });
  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      state.page = 1;
      hydrate();
    }
  });

  pageSizeSelect?.addEventListener('change', () => {
    const n = Number(String(pageSizeSelect.value).match(/\d+/)?.[0] || 20);
    state.pageSize = n;
    state.page = 1;
    hydrate();
  });

  exportBtn?.addEventListener('click', () => {
    const qsObj = new URLSearchParams({
      q: state.q,
      status: state.status,
      start: state.start,
      end: state.end,
    });
    const token = localStorage.getItem('stitch_token') || localStorage.getItem('auth_token') || '';
    fetch(`${window.API_BASE || ''}/api/jobs/archive.csv?${qsObj.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: 'no-store',
    })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP_${response.status}`);
        return response.blob();
      })
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'jobs-archive.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 0);
        toast?.('已开始导出 CSV', 'success');
      })
      .catch(() => toast?.('导出失败：请先登录', 'error'));
  });

  function startAutoRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(() => hydrate({ silent: true }), 30000);
  }

  // Modal functions
  window.openNewTaskModal = function () {
    if (newTaskModal) {
      newTaskModal.classList.remove('hidden');
      newTaskModal.classList.add('flex');
    }
  };

  window.closeNewTaskModal = function () {
    if (newTaskModal) {
      newTaskModal.classList.add('hidden');
      newTaskModal.classList.remove('flex');
      if (newTaskForm) {
        newTaskForm.reset();
      }
    }
  };

  // Bind new task button
  if (newTaskBtn) {
    newTaskBtn.addEventListener('click', () => {
      window.openNewTaskModal();
    });
  }

  // Bind form submission
  if (newTaskForm) {
    newTaskForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const title = document.getElementById('task-title')?.value?.trim();
        const owner = document.getElementById('task-owner')?.value?.trim() || '未指定';
        const priority = document.getElementById('task-priority')?.value || '普通';
        
        if (!title) {
          toast?.('请输入任务标题', 'error');
          return;
        }

        const res = await api('/api/jobs', {
          method: 'POST',
          body: {
            name: title,
            input: {
              title,
              owner,
              priority,
              source: 'archive',
            },
          },
        });

        if (res?.id) {
          localStorage.setItem('stitch_last_job_id', res.id);
        }
        toast?.('任务已提交到后端处理', 'success');
        window.closeNewTaskModal();
        
        // Refresh the list
        await hydrate({ silent: true });
        navigate?.('task-trace');
        
      } catch (err) {
        console.error(err);
        toast?.('创建任务失败，请稍后重试', 'error');
      }
    });
  }

  hydrate();
  startAutoRefresh();
  window.__archiveHydrate = hydrate;
})();
