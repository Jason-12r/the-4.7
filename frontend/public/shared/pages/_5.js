(function(){
  const { api, toast } = window.Stitch || {};
  if (!api) return;
  const t = window.Stitch?.t || ((value) => value);

  const RECENT_MERCHANTS_KEY = 'stitch_recent_merchants';
  const readRecentMerchants = () => {
    try{
      const raw = localStorage.getItem(RECENT_MERCHANTS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    }catch{
      return [];
    }
  };

  const state = {
    q: '',
    tier: '全部类别',
    status: '全部状态',
    page: 1,
    pageSize: 10,
    total: 0,
    merchants: [],
    recentMerchants: readRecentMerchants(),
  };

  qsa('[data-purpose="merchant-list-table"] tbody tr, [data-purpose="merchant-info-grid"] > *').forEach((node) => {
    if (node) node.style.display = 'none';
  });

  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const qs = (sel, root = document) => root.querySelector(sel);
  const statusMeta = (status) => status === 'DISABLED'
    ? { label: '已拒绝', className: 'px-2 py-1 bg-red-900/30 text-red-400 text-xs rounded border border-red-800/50' }
    : status === 'RISK'
      ? { label: '审核中', className: 'px-2 py-1 bg-blue-900/30 text-blue-400 text-xs rounded border border-blue-800/50' }
      : { label: '已入驻', className: 'px-2 py-1 bg-green-900/30 text-green-400 text-xs rounded border border-green-800/50' };
  const formatDate = (value) => value ? String(value).slice(0, 10) : '--';
  const BRAND_BACKGROUND_PLACEHOLDER =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stop-color="#1f2937"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs><rect width="960" height="540" fill="url(#g)"/><circle cx="820" cy="110" r="120" fill="rgba(212,163,115,0.20)"/><circle cx="140" cy="420" r="110" fill="rgba(148,163,184,0.12)"/><path d="M0 380 C150 310 310 330 450 388 S760 490 960 330 V540 H0 Z" fill="rgba(212,163,115,0.12)"/><text x="50%" y="50%" fill="#94a3b8" font-family="sans-serif" font-size="34" text-anchor="middle" dominant-baseline="middle">品牌背景</text></svg>'
    );
  const MERCHANT_LOGO_PLACEHOLDER =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stop-color="#1f2937"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs><rect width="96" height="96" rx="24" fill="url(#g)"/><circle cx="48" cy="38" r="18" fill="#d4a373" fill-opacity="0.22"/><path d="M24 74c6-14 18-20 24-20s18 6 24 20" fill="#d4a373" fill-opacity="0.22"/><text x="50%" y="54%" fill="#94a3b8" font-family="sans-serif" font-size="18" text-anchor="middle" dominant-baseline="middle">Logo</text></svg>'
    );

  function parseJsonArray(value) {
    try {
      const parsed = typeof value === 'string' ? JSON.parse(value) : value;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function normalizeCoverUrls(urls) {
    const seen = new Set();
    const output = [];
    for (const item of urls || []) {
      const url = typeof item === 'string' ? item.trim() : '';
      if (!url || seen.has(url)) continue;
      seen.add(url);
      output.push(url);
      if (output.length >= 10) break;
    }
    return output;
  }

  function getMerchantCoverUrls(merchant) {
    return normalizeCoverUrls(parseJsonArray(merchant?.cover_urls || merchant?.cover_urls_json));
  }

  function getDrawerMerchantId(drawer) {
    return drawer?.dataset?.merchantId || localStorage.getItem('stitch_last_merchant_id') || '';
  }

  function getDrawerCoverUrls(drawer) {
    return normalizeCoverUrls(parseJsonArray(drawer?.dataset?.coverUrls));
  }

  function renderBrandCoverGallery(drawer, urls) {
    if (!drawer) return;
    const normalized = normalizeCoverUrls(urls);
    const preview = qs('[data-brand-cover-preview]', drawer);
    const previewLabel = qs('[data-brand-cover-preview-label]', drawer);
    const gallery = qs('[data-brand-cover-thumbnails]', drawer);

    if (preview) {
      preview.src = normalized[0] || BRAND_BACKGROUND_PLACEHOLDER;
    }
    if (previewLabel) {
      previewLabel.textContent = normalized[0] ? '当前主背景' : '暂无背景，点击上传';
    }
    if (!gallery) return;

    gallery.className = 'grid h-[240px] gap-3 overflow-hidden';
    if (normalized.length <= 1) {
      gallery.classList.add('grid-cols-1');
    } else if (normalized.length === 2) {
      gallery.classList.add('grid-cols-2');
    } else if (normalized.length === 3) {
      gallery.classList.add('grid-cols-3');
    } else if (normalized.length === 4) {
      gallery.classList.add('grid-cols-2', 'grid-rows-2');
    } else {
      gallery.classList.add('grid-cols-3', 'grid-rows-2');
    }

    if (!normalized.length) {
      gallery.innerHTML = `
        <div class="flex aspect-video items-center justify-center rounded-custom border border-dashed border-border bg-dark/40 px-4 text-sm text-gray-500 sm:col-span-2 xl:col-span-3">
          暂无已保存背景，先上传一张作为主背景。
        </div>
      `;
      return;
    }

    gallery.innerHTML = normalized.slice(0, 6).map((url, index) => {
      const active = index === 0;
      return `
        <div class="group relative h-full min-h-0 overflow-hidden rounded-custom border ${active ? 'border-primary ring-2 ring-primary' : 'border-border'} bg-surface" data-brand-cover-card="${index}">
          <img alt="品牌背景 ${index + 1}" class="h-full w-full object-cover" data-brand-cover-image="${index}" src="${url}" />
          <div class="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
            <button type="button" class="rounded-full border border-white/20 bg-black/20 px-3 py-1 text-xs text-white transition hover:bg-white/10" data-brand-cover-action="select" data-brand-cover-index="${index}">${active ? '当前主背景' : '设为主背景'}</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function setDrawerCoverUrls(drawer, urls) {
    if (!drawer) return;
    const normalized = normalizeCoverUrls(urls);
    drawer.dataset.coverUrls = JSON.stringify(normalized);
    renderBrandCoverGallery(drawer, normalized);
  }

  function ensureBrandUploadInput(drawer) {
    let input = qs('[data-brand-cover-file-input]', drawer);
    if (input) return input;
    input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.hidden = true;
    input.dataset.brandCoverFileInput = 'true';
    drawer.appendChild(input);
    return input;
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('文件读取失败'));
      reader.readAsDataURL(file);
    });
  }

  function imageFromUrl(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('图片加载失败'));
      img.src = url;
    });
  }

  async function compressImageFile(file) {
    const sourceUrl = await fileToDataUrl(file);
    const img = await imageFromUrl(sourceUrl);
    const maxEdge = 1200;
    const naturalWidth = img.naturalWidth || img.width || 1;
    const naturalHeight = img.naturalHeight || img.height || 1;
    const scale = Math.min(1, maxEdge / Math.max(naturalWidth, naturalHeight));
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return sourceUrl;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    let output = canvas.toDataURL('image/webp', 0.84);
    if (!output.startsWith('data:image/webp')) {
      output = canvas.toDataURL('image/jpeg', 0.84);
    }
    return output;
  }

  async function saveMerchantCovers(drawer, urls) {
    const merchantId = getDrawerMerchantId(drawer);
    if (!merchantId) throw new Error('未选择商家');
    const nextUrls = normalizeCoverUrls(urls);
    await api(`/api/merchants/${merchantId}/details`, {
      method: 'PUT',
      body: { cover_urls: nextUrls },
    });
    setDrawerCoverUrls(drawer, nextUrls);
    return nextUrls;
  }

  function persistRecentMerchants(){
    localStorage.setItem(RECENT_MERCHANTS_KEY, JSON.stringify(state.recentMerchants.slice(0, 6)));
  }

  function rememberMerchant(merchant){
    if(!merchant?.id) return;
    state.recentMerchants = [merchant, ...state.recentMerchants.filter((item) => item.id !== merchant.id)].slice(0, 6);
    persistRecentMerchants();
  }

  function syncRecentMerchants(merchants){
    if(!state.recentMerchants.length || !merchants?.length) return;
    const merchantMap = new Map(merchants.map((item) => [item.id, item]));
    let changed = false;
    state.recentMerchants = state.recentMerchants.map((item) => {
      const next = merchantMap.get(item.id);
      if(!next) return item;
      changed = true;
      return { ...item, ...next };
    });
    if(changed) persistRecentMerchants();
  }

  function renderMerchantInfoPanel(){
    const grid = document.getElementById('merchantInfoGrid');
    const countEl = document.getElementById('merchantInfoCount');
    const latestTimeEl = document.getElementById('merchantInfoLatestTime');
    const tierCountEl = document.getElementById('merchantInfoTierCount');
    if(!grid || !countEl || !latestTimeEl || !tierCountEl) return;

    const recent = state.recentMerchants.slice(0, 6);
    countEl.textContent = String(recent.length);
    latestTimeEl.textContent = recent[0] ? formatDate(recent[0].updated_at || recent[0].created_at) : '等待新增';
    tierCountEl.textContent = `${new Set(recent.map((item) => item.tier).filter(Boolean)).size} 类`;

    if(!recent.length){
      grid.innerHTML = '<div class="border border-dashed border-border rounded-custom p-6 text-sm text-gray-500 bg-dark/40 md:col-span-2 2xl:col-span-3">暂无新增商户，点击上方“新增商家”后会在这里展示商户资料。</div>';
      return;
    }

    grid.innerHTML = recent.map((merchant) => {
      const meta = statusMeta(merchant.status);
      return `
        <article class="bg-dark/70 border border-border rounded-custom p-5 hover:border-primary/40 transition-colors">
          <div class="flex items-start justify-between gap-4 mb-4">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-12 h-12 rounded-custom overflow-hidden bg-surface border border-border flex-shrink-0">
                <img src="${merchant.logo_url || MERCHANT_LOGO_PLACEHOLDER}" alt="${merchant.name || 'Merchant'}" class="w-full h-full object-cover" loading="lazy" />
              </div>
              <div class="min-w-0">
                <h3 class="text-base font-semibold text-white truncate">${merchant.name || '未命名商户'}</h3>
                <p class="text-xs text-gray-500 truncate">ID: ${merchant.id || '--'}</p>
              </div>
            </div>
            <span class="${meta.className}">${meta.label}</span>
          </div>
          <div class="grid grid-cols-2 gap-3 text-sm">
            <div class="rounded-custom border border-border bg-surface/60 p-3">
              <p class="text-gray-500 mb-1">所属行业</p>
              <p class="text-white">${merchant.tier || '--'}</p>
            </div>
            <div class="rounded-custom border border-border bg-surface/60 p-3">
              <p class="text-gray-500 mb-1">店铺评分</p>
              <p class="text-white">${merchant.score ?? '--'}</p>
            </div>
            <div class="rounded-custom border border-border bg-surface/60 p-3">
              <p class="text-gray-500 mb-1">联系人</p>
              <p class="text-white">${merchant.contact_name || '待补充'}</p>
            </div>
            <div class="rounded-custom border border-border bg-surface/60 p-3">
              <p class="text-gray-500 mb-1">联系电话</p>
              <p class="text-white">${merchant.phone || '待补充'}</p>
            </div>
          </div>
          <div class="mt-3 rounded-custom border border-border bg-surface/50 p-3 text-sm">
            <p class="text-gray-500 mb-1">经营地址</p>
            <p class="text-white">${merchant.address || '待补充门店地址'}</p>
          </div>
          <div class="mt-3 flex items-center justify-between text-xs text-gray-500">
            <span>最近更新：${formatDate(merchant.updated_at || merchant.created_at)}</span>
            <button class="text-primary hover:text-primary/80 transition-colors" data-open-merchant="${merchant.id}">查看详情</button>
          </div>
        </article>`;
    }).join('');

    qsa('[data-open-merchant]', grid).forEach((btn) => {
      btn.addEventListener('click', () => openDrawerFor(btn.dataset.openMerchant));
    });
  }

  async function loadMerchants(){
    try{
      const sp = new URLSearchParams();
      if(state.q) sp.set('q', state.q);
      if(state.tier) sp.set('tier', state.tier);
      if(state.status) sp.set('status', state.status);
      sp.set('page', String(state.page));
      sp.set('pageSize', String(state.pageSize));
      const res = await api(`/api/merchants?${sp.toString()}`);
      state.merchants = res.merchants || [];
      state.page = res.page ?? state.page;
      state.pageSize = res.pageSize ?? state.pageSize;
      state.total = res.total ?? state.merchants.length;
      syncRecentMerchants(state.merchants);
      const countP = qsa('p').find((p) => (p.textContent || '').includes(t('共找到')));
      if(countP) countP.textContent = `共找到 ${state.total} 个商家记录`;
      const summary = qsa('div').find((d) => (d.textContent || '').includes(t('显示第')));
      if(summary){
        const from = state.total ? (state.page - 1) * state.pageSize + 1 : 0;
        const to = Math.min(state.page * state.pageSize, state.total);
        summary.textContent = `显示第 ${from} 到 ${to} 条，共 ${state.total} 条`;
      }
      return state.merchants;
    }catch(err){
      console.error('加载商家数据错误:', err);
      toast?.(t('无法加载商家数据：请先登录'), 'error');
      return [];
    }
  }

  async function openDrawerFor(id){
    try{
      const res = await api(`/api/merchants/${id}`);
      const m = res.merchant;
      localStorage.setItem('stitch_last_merchant_id', m.id);
      rememberMerchant(m);
      window.toggleDrawer?.(true);
      const drawer = document.getElementById('merchantDrawer');
      if(drawer){
        drawer.dataset.merchantId = m.id;
        const nameH3 = drawer.querySelector('h3');
        if(nameH3) nameH3.textContent = m.name;
        const idBadge = drawer.querySelector('h2 span.text-xs');
        if(idBadge) idBadge.textContent = `ID: ${m.id}`;
        const subtitle = qsa('p', drawer).find((p) => (p.className || '').includes('text-primary'));
        if(subtitle) subtitle.textContent = m.subtitle || subtitle.textContent;
        const story = drawer.querySelector('textarea');
        if(story) story.value = m.story || '';
        const scoreP = qsa('p', drawer).find((p) => (p.textContent || '').trim() === '4.8');
        if(scoreP) scoreP.textContent = String(m.score ?? '4.8');
        const blocks = qsa('div', drawer).filter((d) => (d.textContent || '').includes(t('联系人')) || (d.textContent || '').includes(t('联系电话')) || (d.textContent || '').includes(t('经营地址')));
        for(const block of blocks){
          if((block.textContent || '').includes(t('联系人'))){ const p = qsa('p', block)[1]; if(p) p.textContent = m.contact_name || p.textContent; }
          if((block.textContent || '').includes(t('联系电话'))){ const p = qsa('p', block)[1]; if(p) p.textContent = m.phone || p.textContent; }
          if((block.textContent || '').includes(t('经营地址'))){ const p = qsa('p', block)[1]; if(p) p.textContent = m.address || p.textContent; }
        }
        const logoImg = drawer.querySelector('img[alt="Merchant Logo"]');
        if(logoImg && m.logo_url) logoImg.src = m.logo_url;
        setDrawerCoverUrls(drawer, getMerchantCoverUrls(m));
      }
      toast?.(`${t('打开商家：')}${m.name}`, 'info');
      renderMerchantInfoPanel();
    }catch(err){
      toast?.(t('打开失败：请先登录'), 'error');
    }
  }

  function renderTable(merchants){
    const tbody = document.querySelector('tbody');
    if(!tbody) return;
    if(!merchants || merchants.length === 0){
      tbody.innerHTML = '<tr class="ant-table-row"><td colspan="6" class="px-6 py-6 text-center text-gray-500">暂无商家，请点击“新增商家”添加</td></tr>';
      return;
    }
    tbody.innerHTML = merchants.map((m) => {
      const meta = statusMeta(m.status);
      return `
      <tr class="ant-table-row">
        <td class="px-6 py-5 text-sm font-mono text-gray-500">#${m.id.toUpperCase()}</td>
        <td class="px-6 py-5">
          <div class="flex items-center">
            <div class="w-10 h-10 rounded-full bg-gray-700 mr-3 flex-shrink-0 overflow-hidden">
              <img src="${m.logo_url || MERCHANT_LOGO_PLACEHOLDER}" alt="Logo" class="w-full h-full object-cover" loading="lazy" />
            </div>
            <div>
              <div class="text-sm font-semibold text-gray-200">${m.name}</div>
              <div class="text-xs text-gray-500">ID: ${m.id}</div>
            </div>
          </div>
        </td>
        <td class="px-6 py-5 text-sm">${m.tier}</td>
        <td class="px-6 py-5 text-sm text-gray-400 font-serif italic">${formatDate(m.updated_at)}</td>
        <td class="px-6 py-5">
          <span class="${meta.className}">${meta.label}</span>
        </td>
        <td class="px-6 py-5 text-center space-x-4">
          <button class="text-primary hover:text-opacity-80 text-sm font-medium">${t('查看详情')}</button>
          <button class="text-red-500 hover:text-opacity-80 text-sm font-medium">${m.status === 'DISABLED' ? t('启用') : t('禁用')}</button>
        </td>
      </tr>`;
    }).join('');

    qsa('tr', tbody).forEach((row, idx) => {
      const merchant = merchants[idx];
      const btns = qsa('button', row);
      const view = btns.find((b) => (b.textContent || '').includes(t('查看详情')));
      const toggle = btns.find((b) => (b.textContent || '').includes(t('禁用')) || (b.textContent || '').includes(t('启用')));
      if(view) view.onclick = () => openDrawerFor(merchant.id);
      if(toggle){
        toggle.onclick = async () => {
          try{
            const cur = await api(`/api/merchants/${merchant.id}`);
            const nextStatus = cur.merchant.status === 'DISABLED' ? 'ACTIVE' : 'DISABLED';
            await api(`/api/merchants/${merchant.id}`, { method: 'PUT', body: { story: cur.merchant.story, score: Number(cur.merchant.score) || 4.5, status: nextStatus } });
            rememberMerchant({ ...cur.merchant, status: nextStatus, updated_at: new Date().toISOString() });
            toast?.(nextStatus === 'DISABLED' ? t('已禁用') : t('已启用'), 'success');
            await refresh();
          }catch(err){
            toast?.(t('操作失败'), 'error');
          }
        };
      }
    });
  }

  function wireTopNav(){
    const form = qs('section[data-purpose="search-filters"] form');
    const nameInput = qs('input[name="merchant_query"]', form || document);
    const tierSel = qs('select[name="merchant_tier"]', form || document);
    const statusSel = qs('select[name="merchant_status"]', form || document);
    const queryBtn = qsa('button', form || document).find((b) => (b.textContent || '').includes(t('查询')));
    const resetBtn = qsa('button', form || document).find((b) => (b.textContent || '').includes(t('重置')));
    if(nameInput) nameInput.addEventListener('input', () => state.q = nameInput.value.trim());
    if(tierSel) tierSel.addEventListener('change', () => state.tier = tierSel.value);
    if(statusSel) statusSel.addEventListener('change', () => state.status = statusSel.value);
    if(queryBtn) queryBtn.addEventListener('click', (e) => { e.preventDefault(); state.page = 1; refresh(); });
    if(resetBtn){
      resetBtn.addEventListener('click', (e) => {
        e.preventDefault();
        state.q = '';
        state.tier = t('全部类别');
        state.status = t('全部状态');
        state.page = 1;
        if(nameInput) nameInput.value = '';
        if(tierSel) tierSel.value = t('全部类别');
        if(statusSel) statusSel.value = t('全部状态');
        refresh();
      });
    }
  }

  function wireToolbar(){
    const addBtn = qsa('button').find((b) => (b.textContent || '').includes(t('新增商家')));
    const exportBtn = qsa('button').find((b) => (b.textContent || '').includes(t('批量导出')));
    
    let modal = document.getElementById('addMerchantModal');
    if (!modal) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="addMerchantModal" class="fixed inset-0 z-[100] hidden items-center justify-center bg-black/40 backdrop-blur-sm transition-opacity duration-300 opacity-0">
          <div class="relative w-full max-w-lg rounded-2xl border border-white/20 bg-white/10 p-8 shadow-[0_8px_32px_0_rgba(31,38,135,0.37)] backdrop-blur-xl transition-all duration-300 scale-95 origin-center text-white" style="background: linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0)); box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37); -webkit-backdrop-filter: blur(20px); border: 1px solid rgba(255, 255, 255, 0.18);">
            <button type="button" id="closeAddMerchant" class="absolute right-4 top-4 text-gray-400 hover:text-white transition-colors">
              <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            <h2 class="mb-6 text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">新增商家</h2>
            <form id="addMerchantForm" class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-1">商家名称 <span class="text-red-400">*</span></label>
                <input type="text" name="mName" required class="w-full rounded-lg border border-white/10 bg-white/5 py-2 px-3 text-white placeholder-gray-500 focus:border-primary focus:bg-white/10 focus:outline-none focus:ring-1 focus:ring-primary backdrop-blur-md transition-all" placeholder="例如：张三餐饮" />
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-1">入驻类别 <span class="text-red-400">*</span></label>
                <select name="mTier" required class="w-full rounded-lg border border-white/10 bg-dark py-2 px-3 text-white focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary backdrop-blur-md transition-all">
                  <option value="餐饮美食">${t('餐饮美食')}</option><option value="休闲娱乐">${t('休闲娱乐')}</option><option value="生活服务">生活服务</option><option value="购物">购物</option><option value="丽人">丽人</option><option value="学习培训">学习培训</option>
                </select>
              </div>
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="block text-sm font-medium text-gray-300 mb-1">联系人</label>
                  <input type="text" name="mContact" class="w-full rounded-lg border border-white/10 bg-white/5 py-2 px-3 text-white placeholder-gray-500 focus:border-primary focus:bg-white/10 focus:outline-none focus:ring-1 focus:ring-primary backdrop-blur-md transition-all" placeholder="例如：张经理" />
                </div>
                <div>
                  <label class="block text-sm font-medium text-gray-300 mb-1">联系电话</label>
                  <input type="text" name="mPhone" class="w-full rounded-lg border border-white/10 bg-white/5 py-2 px-3 text-white placeholder-gray-500 focus:border-primary focus:bg-white/10 focus:outline-none focus:ring-1 focus:ring-primary backdrop-blur-md transition-all" placeholder="例如：13800000000" />
                </div>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-1">经营地址</label>
                <input type="text" name="mAddress" class="w-full rounded-lg border border-white/10 bg-white/5 py-2 px-3 text-white placeholder-gray-500 focus:border-primary focus:bg-white/10 focus:outline-none focus:ring-1 focus:ring-primary backdrop-blur-md transition-all" placeholder="例如：xx省xx市xx区xx路" />
              </div>
              <div class="mt-8 flex justify-end gap-3 pt-4 border-t border-white/10">
                <button type="button" id="cancelAddMerchant" class="rounded-lg px-4 py-2 text-sm font-medium text-gray-300 hover:bg-white/10 hover:text-white transition-all backdrop-blur-sm border border-transparent hover:border-white/10">${t('取消')}</button>
                <button type="submit" class="rounded-lg px-6 py-2 text-sm font-medium text-white shadow-lg transition-all hover:-translate-y-0.5" style="background: linear-gradient(135deg, rgba(82, 113, 255, 0.8), rgba(64, 91, 230, 0.8)); box-shadow: 0 4px 15px rgba(82, 113, 255, 0.3); border: 1px solid rgba(255, 255, 255, 0.2);">${t('确认新增')}</button>
              </div>
            </form>
          </div>
        </div>
      `);
      modal = document.getElementById('addMerchantModal');
      const form = document.getElementById('addMerchantForm');
      const inner = modal.querySelector('.relative');
      
      const closeModal = () => {
        modal.classList.remove('opacity-100');
        inner.classList.remove('scale-100');
        setTimeout(() => modal.classList.add('hidden'), 300);
      };
      
      document.getElementById('closeAddMerchant').addEventListener('click', closeModal);
      document.getElementById('cancelAddMerchant').addEventListener('click', closeModal);
      modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
      
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const name = fd.get('mName')?.trim();
        const tier = fd.get('mTier')?.trim() || '餐饮美食';
        const contact = fd.get('mContact')?.trim() || '';
        const phone = fd.get('mPhone')?.trim() || '';
        const address = fd.get('mAddress')?.trim() || '';
        if(!name) return;
        
        const submitBtn = form.querySelector('[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = t('提交中...');
        submitBtn.disabled = true;
        
        try {
          const created = await api('/api/merchants', { 
            method: 'POST', 
            body: { name, tier, contact_name: contact, phone, address, status: 'ACTIVE', score: 4.6, story: '' } 
          });
          const detail = await api(`/api/merchants/${created.id}`);
          rememberMerchant(detail.merchant);
          toast?.(t('已新增商家'), 'success');
          state.page = 1;
          await refresh();
          closeModal();
          openDrawerFor(created.id);
          form.reset();
        } catch(err) {
          toast?.(t('新增失败：请先登录'), 'error');
        } finally {
          submitBtn.textContent = originalText;
          submitBtn.disabled = false;
        }
      });
    }

    if(addBtn){
      addBtn.addEventListener('click', () => {
        modal.classList.remove('hidden');
        // trigger reflow
        void modal.offsetWidth;
        modal.classList.add('opacity-100');
        modal.querySelector('.relative').classList.add('scale-100');
      });
    }
    if(exportBtn){
      exportBtn.addEventListener('click', () => {
        const sp = new URLSearchParams();
        if(state.q) sp.set('q', state.q);
        if(state.tier) sp.set('tier', state.tier);
        if(state.status) sp.set('status', state.status);
        const token = localStorage.getItem('stitch_token') || localStorage.getItem('auth_token') || '';
        fetch(`${window.API_BASE || ''}/api/merchants.csv?${sp.toString()}`, {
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
            a.download = 'merchants.csv';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 0);
            toast?.(t('已导出 merchants.csv'), 'success');
          })
          .catch(() => toast?.(t('导出失败：请先登录'), 'error'));
      });
    }
  }

  function wirePagination(){
    const pager = document.querySelector('[data-purpose="merchant-list-table"] > div:last-child');
    const btnWrap = pager?.querySelector('div.flex.space-x-2');
    if(!pager || !btnWrap) return;
    const totalPages = Math.max(1, Math.ceil((state.total || state.merchants.length) / state.pageSize));
    btnWrap.innerHTML = '';
    const makeBtn = (label, active, disabled, handler) => {
      const btn = document.createElement('button');
      btn.textContent = label;
      btn.className = (active ? 'px-3 py-1 bg-primary border border-primary rounded text-sm text-white' : 'px-3 py-1 border border-border rounded text-sm hover:bg-dark') + (disabled ? ' disabled:opacity-50 opacity-50' : '');
      btn.disabled = !!disabled;
      if(handler) btn.onclick = handler;
      btnWrap.appendChild(btn);
    };
    makeBtn('上一页', false, state.page === 1, () => { if(state.page > 1){ state.page -= 1; refresh(); } });
    const start = Math.max(1, state.page - 2);
    const end = Math.min(totalPages, start + 4);
    for(let page = start; page <= end; page += 1){
      makeBtn(String(page), page === state.page, false, () => { state.page = page; refresh(); });
    }
    makeBtn('下一页', false, state.page >= totalPages, () => { if(state.page < totalPages){ state.page += 1; refresh(); } });
  }

  function wireSave(){
    const saveBtn = qsa('button').find((b) => (b.textContent || '').includes(t('保存品牌故事')));
    if(!saveBtn) return;
    saveBtn.addEventListener('click', async () => {
      const merchantId = localStorage.getItem('stitch_last_merchant_id');
      if(!merchantId) return toast?.(t('未选择商家'), 'error');
      const drawer = document.getElementById('merchantDrawer');
      const story = drawer?.querySelector('textarea')?.value || '';
      try{
        const current = await api(`/api/merchants/${merchantId}`);
        await api(`/api/merchants/${merchantId}`, { method: 'PUT', body: { story, score: Number(current.merchant.score) || 4.8, status: current.merchant.status || 'ACTIVE' } });
        rememberMerchant({ ...current.merchant, story, updated_at: new Date().toISOString() });
        toast?.(t('已保存'), 'success');
        await refresh(false);
      }catch(err){
        toast?.(t('保存失败：请先登录'), 'error');
      }
    });

    const drawer = document.getElementById('merchantDrawer');
    if (!drawer || drawer.dataset.brandControlsBound === '1') return;
    drawer.dataset.brandControlsBound = '1';

    drawer.addEventListener('click', async (e) => {
      const button = e.target.closest('[data-brand-cover-action]');
      if (!button || !drawer.contains(button)) return;
      const action = button.dataset.brandCoverAction;

      if (action === 'select') {
        e.preventDefault();
        const index = Number(button.dataset.brandCoverIndex || '0');
        const currentUrls = getDrawerCoverUrls(drawer);
        const selected = currentUrls[index];
        if (!selected) return;
        const nextUrls = normalizeCoverUrls([selected, ...currentUrls.filter((_, i) => i !== index)]);
        try {
          await saveMerchantCovers(drawer, nextUrls);
          toast?.('已设为主背景', 'success');
          await refresh();
        } catch {
          toast?.('保存背景失败', 'error');
        }
      }

      if (action === 'upload') {
        e.preventDefault();
        const input = ensureBrandUploadInput(drawer);
        input.value = '';
        input.onchange = async () => {
          const files = Array.from(input.files || []).filter((file) => file && file.type.startsWith('image/'));
          if (!files.length) return;
          try {
            const uploadedUrls = [];
            for (const file of files.slice(0, 5)) {
              const dataUrl = await compressImageFile(file);
              if (dataUrl.length > 1000000) {
                throw new Error('图片过大');
              }
              uploadedUrls.push(dataUrl);
            }
            const nextUrls = normalizeCoverUrls([...uploadedUrls, ...getDrawerCoverUrls(drawer)]);
            await saveMerchantCovers(drawer, nextUrls);
            toast?.('已上传并保存背景图片', 'success');
            await refresh();
          } catch (err) {
            toast?.(err?.message === '图片过大' ? '图片过大，请压缩后再试' : '上传失败', 'error');
          }
        };
        input.click();
      }
    });
  }

  wireTopNav();
  wireToolbar();
  wireSave();

  async function refresh(fetch = true){
    const merchants = fetch ? await loadMerchants() : state.merchants;
    renderTable(merchants);
    wirePagination();
    renderMerchantInfoPanel();
  }

  refresh();
  setInterval(() => refresh(true), 30000);
})();
