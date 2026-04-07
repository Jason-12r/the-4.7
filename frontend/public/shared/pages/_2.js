(function () {
  const { api, toast, navigate } = window.Stitch || {};
  if (!api || !navigate) return;

  const navMap = {
    AI内容工厂: 'factory',
    历史任务档案: 'tasks-archive',
    常用内容收藏夹: 'favorites',
    表现基站监控: 'analytics',
    素材收藏中心: 'favorites',
  };

  Object.entries(navMap).forEach(([label, page]) => {
    const link = Array.from(document.querySelectorAll('a')).find((a) => (a.textContent || '').includes(label));
    if (link) {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        navigate(page);
      });
    }
  });

  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const qs = (sel, root = document) => root.querySelector(sel);
  const setText = (el, text) => {
    if (el) el.textContent = text;
  };

  const formatBytes = (bytes) => {
    const value = Number(bytes) || 0;
    if (value < 1024) return `${value} B`;
    const units = ['KB', 'MB', 'GB', 'TB'];
    let size = value / 1024;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex += 1;
    }
    return `${size.toFixed(size >= 10 ? 1 : 2)} ${units[unitIndex]}`;
  };

  const formatDate = (iso) => (!iso ? '' : iso.replace('T', ' ').slice(0, 16));

  function statusMeta(job) {
    const status = job?.status || 'pending';
    if (status === 'completed') {
      return { label: '已完成', cls: 'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-500' };
    }
    if (status === 'running') {
      return { label: '生成中', cls: 'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-primary/20 text-primary-dark animate-pulse' };
    }
    return { label: '待审核', cls: 'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-500' };
  }

  function renderDonut(dist) {
    const host = qs('.relative.w-44.h-44');
    if (!host) return;

    let ring = host.querySelector('.stitch-donut');
    if (!ring) {
      ring = document.createElement('div');
      ring.className = 'stitch-donut absolute inset-0 rounded-full pointer-events-none';
      ring.style.zIndex = '1';
      host.prepend(ring);
    }

    const total = (dist || []).reduce((s, d) => s + (d.cnt || 0), 0) || 1;
    const top = (dist || []).slice(0, 3);
    const colors = ['#d4a373', '#09b3ba', '#7c3aed', '#475569'];
    let acc = 0;
    const parts = top.map((d, i) => {
      const pct = Math.max(0, Math.round(((d.cnt || 0) / total) * 100));
      const from = acc;
      acc += pct;
      return `${colors[i]} ${from}% ${acc}%`;
    });
    const other = Math.max(0, 100 - acc);
    parts.push(`${colors[3]} ${acc}% ${acc + other}%`);

    ring.style.background = `conic-gradient(${parts.join(',')})`;
    const thickness = 14;
    const mask = `radial-gradient(closest-side, transparent calc(100% - ${thickness}px), #000 calc(100% - ${thickness}px))`;
    ring.style.maskImage = mask;
    ring.style.webkitMaskImage = mask;
    ring.style.transform = 'rotate(-90deg)';

    const center = host.querySelector('.absolute.inset-0');
    if (center) center.style.zIndex = '2';
  }

  function renderLegend(dist) {
    const labels = qsa('.mt-8 .text-sm');
    const total = (dist || []).slice(0, 4).reduce((s, d) => s + (d.cnt || 0), 0) || 1;
    labels.forEach((el, idx) => {
      const item = dist?.[idx];
      if (!item) {
        setText(el, '--');
        return;
      }
      const pct = Math.round(((item.cnt || 0) / total) * 100);
      setText(el, `${item.platform} (${pct}%)`);
    });
  }

  function renderRecent(jobs) {
    const rows = qsa('tbody tr');
    rows.forEach((row, idx) => {
      const job = jobs[idx];
      if (!job) {
        row.style.display = 'none';
        return;
      }
      row.style.display = '';
      const tds = qsa('td', row);
      const nameSpan = row.querySelector('span.text-sm');
      if (nameSpan) setText(nameSpan, job.name);
      if (tds[1]) setText(tds[1], '内容生成');
      if (tds[2]) {
        const tag = tds[2].querySelector('span');
        const meta = statusMeta(job);
        if (tag) {
          tag.className = meta.cls;
          setText(tag, meta.label);
        }
      }
      if (tds[3]) setText(tds[3], formatDate(job.created_at));

      row.onclick = () => {
        localStorage.setItem('stitch_last_job_id', job.id);
        navigate('task-trace');
      };

      const more = row.querySelector('button');
      if (more) {
        more.onclick = async (e) => {
          e.stopPropagation();
          try {
            await api('/api/analytics/events', {
              method: 'POST',
              body: {
                name: 'action',
                path: location.pathname,
                platform: 'Web',
                status: 'SUCCESS',
                meta: { action: 'open_job_menu', job_id: job.id },
              },
            });
            toast?.(`任务 ${job.id} 已记录`, 'info');
          } catch {
            toast?.('记录操作失败', 'error');
          }
        };
      }
    });
  }

  function renderOverview(ov) {
    const generated = qs('[data-purpose="factory-metric-generated"]');
    const distributed = qs('[data-purpose="factory-metric-distributed"]');
    const engagement = qs('[data-purpose="factory-metric-engagement"]');
    const efficiency = qs('[data-purpose="factory-metric-efficiency"]');
    if (generated) setText(generated, Number(ov.generatedToday || 0).toLocaleString());
    if (distributed) setText(distributed, Number(ov.totalDistributed || 0).toLocaleString());
    if (engagement) setText(engagement, Number(ov.avgEngagement || 0).toLocaleString());
    if (efficiency) setText(efficiency, `${((ov.efficiency || 0) * 100).toFixed(1)}%`);

    const centerTotal = qs('.relative.w-44.h-44 p.text-3xl');
    if (centerTotal) setText(centerTotal, Number(ov.totalDistributed || 0).toLocaleString());

    renderLegend(ov.distribution || []);
    renderDonut(ov.distribution || []);
    renderRecent(ov.recentJobs || []);
  }

  function renderUser(user) {
    const username = user?.username || user?.email || '张经理';
    setText(qs('[data-purpose="factory-user-name"]'), username);
    setText(qs('[data-purpose="factory-welcome"]'), `欢迎回来，${username}`);
    const role = qs('[data-purpose="factory-user-role"]');
    if (role && !role.textContent.trim()) setText(role, '首席内容官');
  }

  function renderStorage(storage) {
    const bytesUsed = Number(storage?.bytesUsed || 0);
    const itemCount = Number(storage?.itemCount || 0);
    const breakdown = storage?.breakdown || {};
    setText(qs('[data-purpose="factory-storage-count"]'), `${formatBytes(bytesUsed)} · ${itemCount} 条`);
    setText(qs('[data-purpose="factory-storage-detail"]'), `任务 ${breakdown.jobs || 0} 条 · 收藏 ${breakdown.favorites || 0} 条`);
    const bar = qs('[data-purpose="factory-storage-bar"]');
    if (bar) {
      const width = itemCount <= 0 ? 12 : Math.max(12, Math.min(100, 12 + Math.round(Math.log10(itemCount + 1) * 22)));
      bar.style.width = `${width}%`;
    }
  }

  function renderFactoryState({ user, overview, storage }) {
    renderUser(user);
    renderOverview(overview);
    renderStorage(storage);
  }

  async function loadOverview() {
    try {
      const [me, overview, storage] = await Promise.all([
        api('/api/me'),
        api('/api/dashboard/overview'),
        api('/api/dashboard/storage'),
      ]);
      renderFactoryState({ user: me?.user || me, overview, storage });
    } catch (err) {
      console.error(err);
      toast?.('加载仪表盘数据失败，请先登录', 'error');
    }
  }

  function updateTrendSvg(series) {
    const svg = qsa('svg').find((s) => s.getAttribute('viewBox') === '0 0 100 40');
    if (!svg) return;
    const paths = qsa('path', svg);
    const line = paths[0];
    const area = paths[1];
    if (!line || !area) return;

    const vals = (series || []).map((x) => Number(x.cnt) || 0);
    if (!vals.length) {
      line.setAttribute('d', '');
      area.setAttribute('d', '');
      return;
    }
    const max = Math.max(1, ...vals);
    const pts = vals.map((v, i) => {
      const x = (i / Math.max(1, vals.length - 1)) * 100;
      const y = 35 - (v / max) * 25;
      return { x, y };
    });

    let d = `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const cx = (prev.x + cur.x) / 2;
      const cy = (prev.y + cur.y) / 2;
      d += ` Q${prev.x.toFixed(2)},${prev.y.toFixed(2)} ${cx.toFixed(2)},${cy.toFixed(2)}`;
    }
    d += ` T${pts[pts.length - 1].x.toFixed(2)},${pts[pts.length - 1].y.toFixed(2)}`;

    line.setAttribute('d', d);
    area.setAttribute('d', `${d} L100,40 L0,40 Z`);
  }

  async function loadTrend(days) {
    try {
      const res = await api(`/api/dashboard/trend?days=${days}`);
      updateTrendSvg(res.series || []);
    } catch {
      // ignore quietly
    }
  }

  const trendSelect = qsa('select').find((s) => qsa('option', s).some((o) => (o.textContent || '').includes('最近7天')));
  let currentTrendDays = 7;
  if (trendSelect) {
    trendSelect.addEventListener('change', () => {
      const label = trendSelect.value || trendSelect.selectedOptions?.[0]?.textContent || '';
      currentTrendDays = label.includes('30') ? 30 : 7;
      loadTrend(currentTrendDays);
      api('/api/analytics/events', {
        method: 'POST',
        body: { name: 'action', path: location.pathname, platform: 'Web', status: 'SUCCESS', meta: { action: 'change_trend_days', days: currentTrendDays } },
      }).catch(() => {});
    });
    loadTrend(currentTrendDays);
  }

  const searchInput = document.querySelector('input[placeholder*="搜索"]');
  if (searchInput) {
    let timer = null;
    searchInput.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const q = searchInput.value.trim();
        if (!q) return;
        try {
          const res = await api(`/api/search?q=${encodeURIComponent(q)}`);
          const jobs = res.results?.jobs?.length || 0;
          const favs = res.results?.favorites?.length || 0;
          toast?.(`搜索「${q}」完成：任务 ${jobs} 条，收藏 ${favs} 条`, 'success');
        } catch {
          toast?.('搜索失败，请先登录', 'error');
        }
      }, 300);
    });
  }

  const headerButtons = qsa('header button');
  const notifyBtn = headerButtons.find((b) => b.querySelector('span')?.textContent === 'notifications');
  const settingsBtn = headerButtons.find((b) => b.querySelector('span')?.textContent === 'settings');
  if (notifyBtn) notifyBtn.addEventListener('click', () => navigate('analytics'));
  if (settingsBtn) settingsBtn.addEventListener('click', () => navigate('settings'));

  const viewAllBtn = qsa('button').find((b) => (b.textContent || '').includes('查看全部'));
  if (viewAllBtn) viewAllBtn.addEventListener('click', () => navigate('tasks-archive'));

  loadOverview();
  setInterval(() => {
    loadOverview();
    loadTrend(currentTrendDays);
  }, 15000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      loadOverview();
      loadTrend(currentTrendDays);
    }
  });
})(); 
