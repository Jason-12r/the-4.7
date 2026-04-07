(function () {
  const { api, toast, navigate } = window.Stitch || {};
  if (!api) return;

  function qsa(sel, root = document) {
    return Array.from(root.querySelectorAll(sel));
  }

  function formatClock(value) {
    if (!value) return '--';
    const text = String(value).replace('T', ' ').slice(0, 19);
    return text.includes(' ') ? text.split(' ')[1] : text;
  }

  function formatDateTime(value) {
    if (!value) return '--';
    return String(value).replace('T', ' ').slice(0, 19);
  }

  function formatPercent(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return '0.00%';
    return `${(numeric * 100).toFixed(2)}%`;
  }

  function setStatusText(summary) {
    const liveCount = document.querySelector('[data-purpose="live-online-count"]');
    const latestAt = document.querySelector('[data-purpose="latest-event-at"]');
    const refreshedAt = document.querySelector('[data-purpose="dashboard-refreshed-at"]');
    if (liveCount) liveCount.textContent = String(summary.activeUsers5m ?? 0);
    if (latestAt) latestAt.textContent = summary.latestEventAt ? `最近事件: ${formatClock(summary.latestEventAt)}` : '最近事件: --';
    if (refreshedAt) refreshedAt.textContent = `已刷新: ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`;
  }

  function renderKpis(summary, insights) {
    const kpis = qsa('[data-purpose="kpi-cards"] .card-gradient');
    if (kpis[0]) {
      const value = kpis[0].querySelector('p.text-2xl');
      if (value) value.textContent = Number(summary.totalEvents24h || 0).toLocaleString();
    }
    if (kpis[1]) {
      const value = kpis[1].querySelector('p.text-2xl');
      if (value) value.textContent = Number(summary.uv24h || 0).toLocaleString();
    }
    if (kpis[2]) {
      const value = kpis[2].querySelector('p.text-2xl');
      if (value) value.textContent = formatPercent(summary.totalEvents24h ? (summary.failed24h || 0) / summary.totalEvents24h : 0);
    }
    if (kpis[3]) {
      const value = kpis[3].querySelector('p.text-2xl');
      if (value) value.textContent = formatPercent(insights?.conversionRate || 0);
    }
  }

  function renderFunnel(steps) {
    const funnelBlocks = qsa('[data-purpose="funnel-analysis"] .flex-1');
    if (!Array.isArray(steps) || !steps.length) return;
    for (let i = 0; i < Math.min(steps.length, funnelBlocks.length); i++) {
      const uvEl = qsa('p.text-xs', funnelBlocks[i])[0];
      if (uvEl) uvEl.textContent = `${Number(steps[i].uv || 0).toLocaleString()} UV`;
      const pctEl = funnelBlocks[i].querySelector('span.font-bold');
      if (pctEl && steps[0]?.uv) {
        const pct = ((Number(steps[i].uv || 0) / Number(steps[0].uv || 1)) * 100).toFixed(1);
        pctEl.textContent = `${pct}%`;
      }
    }
  }

  function renderTimeline(events) {
    const container = document.querySelector('[data-purpose="path-timeline"] .space-y-6');
    if (!container) return;

    const recent = (events || []).slice(0, 3);
    if (!recent.length) {
      container.innerHTML = '<p class="text-sm text-slate-500">暂无真实事件，等待接入后端埋点。</p>';
      return;
    }

    container.innerHTML = recent
      .map((event, index) => {
        const iconClass = index === 0 ? 'bg-primary' : 'bg-slate-600';
        const title = event.path ? `${event.name} · ${event.path}` : event.name;
        return `
          <div class="flex gap-4 relative">
            ${index < recent.length - 1 ? '<div class="absolute left-[11px] top-6 bottom-0 w-[2px] bg-slate-700"></div>' : ''}
            <div class="z-10 w-6 h-6 rounded-full ${iconClass} flex items-center justify-center text-[10px] text-white font-bold">${index + 1}</div>
            <div class="flex-1">
              <p class="text-sm font-medium">${title}</p>
              <p class="text-xs text-slate-500 mt-1">用户 ID: ${event.user_id} · ${formatClock(event.created_at)}</p>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderEvents(events, totalEvents24h) {
    const tbody = document.querySelector('tbody');
    if (!tbody) return;

    const rows = events || [];
    if (!rows.length) {
      tbody.innerHTML = `
        <tr>
          <td class="px-6 py-8 text-center text-slate-500" colspan="7">暂无真实事件数据</td>
        </tr>`;
    } else {
      tbody.innerHTML = rows
        .map((event) => {
          const statusClass =
            event.status === 'FAILED'
              ? 'px-2 py-1 bg-red-500/10 text-red-500 rounded text-xs border border-red-500/20'
              : 'px-2 py-1 bg-green-500/10 text-green-500 rounded text-xs border border-green-500/20';
          return `
            <tr class="hover:bg-primary/5 transition-colors">
              <td class="px-6 py-4 whitespace-nowrap text-slate-400">${formatDateTime(event.created_at)}</td>
              <td class="px-6 py-4 font-mono text-primary">${String(event.id || '').toUpperCase()}</td>
              <td class="px-6 py-4">${event.name || '--'}</td>
              <td class="px-6 py-4 text-slate-300">${event.user_id || '--'}</td>
              <td class="px-6 py-4">${event.platform || '--'}</td>
              <td class="px-6 py-4"><span class="${statusClass}">${event.status || 'SUCCESS'}</span></td>
              <td class="px-6 py-4">
                <button class="text-primary hover:underline" data-action="detail">详情</button>
                ${event.status === 'FAILED' ? '<button class="ml-3 text-slate-300 hover:underline" data-action="triage">排错</button>' : ''}
              </td>
            </tr>`;
        })
        .join('');

      qsa('tr', tbody).forEach((row, index) => {
        const event = rows[index];
        if (!event) return;
        qsa('button', row).forEach((button) => {
          const action = button.getAttribute('data-action');
          if (action === 'detail') button.onclick = () => toast?.(JSON.stringify(event.meta || {}, null, 2), 'info');
          if (action === 'triage') {
            button.onclick = async () => {
              await api('/api/analytics/events', {
                method: 'POST',
                body: {
                  name: 'action',
                  path: location.pathname,
                  platform: 'Web',
                  status: 'SUCCESS',
                  meta: { action: 'triage', event_id: event.id },
                },
              }).catch(() => {});
              toast?.('已创建排错工单（已记录埋点）', 'success');
            };
          }
        });
      });
    }

    const footer = document.querySelector('[data-purpose="event-log-footer"] span');
    if (footer) footer.textContent = `显示最近 ${rows.length} 条真实事件 · 最近 24h 共 ${Number(totalEvents24h || 0).toLocaleString()} 条`;
  }

  function download(name, content, type = 'text/csv') {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 0);
  }

  // Export report: use analytics summary for a small CSV
  const exportBtn = qsa('button').find((b) => (b.textContent || '').includes('导出数据报告'));
  if (exportBtn) {
    exportBtn.addEventListener('click', async () => {
      try {
        const s = await api('/api/analytics/summary');
        const csv = [
          'metric,value',
          `totalEvents24h,${s.totalEvents24h}`,
          `uv24h,${s.uv24h}`,
          `failed24h,${s.failed24h}`,
        ].join('\n');
        download('analytics-report.csv', csv);
        toast?.('已导出 analytics-report.csv', 'success');
      } catch {
        toast?.('导出失败', 'error');
      }
    });
  }

  async function hydrate() {
    try {
      const [summary, insights, eventsRes, funnelRes] = await Promise.all([
        api('/api/analytics/summary'),
        api('/api/analytics/insights?days=7'),
        api('/api/analytics/events?limit=50'),
        api('/api/analytics/funnel?days=7'),
      ]);
      setStatusText(summary);
      renderKpis(summary, insights);
      renderFunnel(funnelRes.steps || []);
      renderTimeline(eventsRes.events || []);
      renderEvents(eventsRes.events || [], summary.totalEvents24h);

      toast?.('已加载实时埋点数据', 'success');
    } catch (e) {
      toast?.('加载埋点数据失败：请先登录', 'error');
    }
  }

  hydrate();

  setInterval(hydrate, 15000);

})();

