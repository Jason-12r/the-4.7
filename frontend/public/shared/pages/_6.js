(function () {
  const { api, toast, navigate } = window.Stitch || {};
  if (!api) return;
  const t = window.Stitch?.t || ((value) => value);

  function qsa(sel, root = document) {
    return Array.from(root.querySelectorAll(sel));
  }
  function qs(sel, root = document) {
    return root.querySelector(sel);
  }
  function setText(el, v) {
    if (el) el.textContent = v;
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
    const maxEdge = 1400;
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
    let output = canvas.toDataURL('image/webp', 0.85);
    if (!output.startsWith('data:image/webp')) {
      output = canvas.toDataURL('image/jpeg', 0.85);
    }
    return output;
  }

  function normalizeProductImageFiles(files) {
    return Array.from(files || [])
      .filter((file) => file && typeof file.type === 'string' && file.type.startsWith('image/'))
      .slice(0, 12);
  }

  function pickProductImageFiles() {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = true;
      input.style.display = 'none';
      document.body.appendChild(input);
      let settled = false;
      const cleanup = () => {
        window.removeEventListener('focus', onFocus);
        input.remove();
      };
      const finish = (files) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(files);
      };
      const onFocus = () => {
        window.setTimeout(() => {
          if (!settled) finish([]);
        }, 0);
      };
      input.addEventListener('change', () => {
        finish(normalizeProductImageFiles(input.files || []));
      }, { once: true });
      window.addEventListener('focus', onFocus, { once: true });
      input.click();
    });
  }

  function renderAddProductImagePreview(preview, files) {
    if (!preview) return;
    preview.replaceChildren();
    const acceptedFiles = normalizeProductImageFiles(files);
    if (!acceptedFiles.length) {
      const empty = document.createElement('div');
      empty.className = 'flex min-h-28 items-center justify-center rounded-2xl border border-dashed border-white/12 bg-white/5 px-4 py-6 text-center text-xs text-slate-500';
      empty.textContent = '还没有选择图片';
      preview.appendChild(empty);
      return;
    }

    acceptedFiles.forEach((file, index) => {
      const card = document.createElement('div');
      card.className = 'overflow-hidden rounded-2xl border border-white/12 bg-white/6 shadow-lg';

      const imgWrap = document.createElement('div');
      imgWrap.className = 'aspect-[4/3] bg-slate-900/60';

      const img = document.createElement('img');
      img.alt = file.name || `图片 ${index + 1}`;
      img.className = 'h-full w-full object-cover';
      img.src = '';
      imgWrap.appendChild(img);

      const meta = document.createElement('div');
      meta.className = 'space-y-1 px-3 py-2';

      const title = document.createElement('p');
      title.className = 'truncate text-xs font-medium text-slate-100';
      title.textContent = file.name || `图片 ${index + 1}`;

      const detail = document.createElement('p');
      detail.className = 'text-[11px] text-slate-400';
      detail.textContent = `${Math.max(1, Math.round(file.size / 1024))} KB`;

      meta.appendChild(title);
      meta.appendChild(detail);
      card.appendChild(imgWrap);
      card.appendChild(meta);
      preview.appendChild(card);

      compressImageFile(file)
        .then((dataUrl) => {
          if (dataUrl) img.src = dataUrl;
        })
        .catch(() => {
          img.src = '';
          detail.textContent = '图片预览失败';
        });
    });
  }

  const state = {
    q: '',
    products: [],
    currentId: null,
    addProductImageFiles: [],
  };

  const productStatCards = qsa('[data-purpose="stats-overview"] > div');
  if (productStatCards[0]) setText(productStatCards[0].querySelector('p.text-3xl'), '0');
  if (productStatCards[1]) setText(productStatCards[1].querySelector('p.text-3xl'), '0');
  if (productStatCards[2]) setText(productStatCards[2].querySelector('p.text-3xl'), '0');
  if (productStatCards[3]) setText(productStatCards[3].querySelector('p.text-3xl'), '¥ 0');

  async function loadProducts() {
    try {
      const sp = new URLSearchParams();
      if (state.q) sp.set('q', state.q);
      const res = await api(`/api/products?${sp.toString()}`);
      state.products = res.products || [];
      return state.products;
    } catch {
      toast?.(t('无法加载商品数据：请先登录'), 'error');
      return [];
    }
  }

  async function loadStats() {
    try {
      const s = await api('/api/products/stats');
      const cards = qsa('[data-purpose="stats-overview"] > div');
      if (cards[0]) setText(cards[0].querySelector('p.text-3xl'), s.onSale.toLocaleString());
      if (cards[1]) setText(cards[1].querySelector('p.text-3xl'), String(s.lowStock));
      if (cards[2]) setText(cards[2].querySelector('p.text-3xl'), String(s.pendingReview));
      if (cards[3]) setText(cards[3].querySelector('p.text-3xl'), `¥ ${s.todaySalesAmount.toLocaleString()}`);
    } catch {
      // ignore
    }
  }

  function wireSearch() {
    const input = document.querySelector('input[name="product_query"]');
    if (!input) return;
    let timer = null;
    input.addEventListener('input', () => {
      state.q = input.value.trim();
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => refresh(), 250);
    });
  }

  async function populateAddProductMerchants() {
    const select = document.getElementById('add-product-merchant');
    if (!select) return false;

    select.replaceChildren();

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = t('请选择商家');
    select.appendChild(placeholder);

    const merchants = await api('/api/merchants?page=1&pageSize=50').then((r) => r.merchants || []);
    if (!merchants.length) {
      const empty = document.createElement('option');
      empty.value = '';
      empty.textContent = t('请先创建商家');
      select.replaceChildren(empty);
      select.disabled = true;
      return false;
    }

    select.disabled = false;
    merchants.forEach((merchant, index) => {
      const option = document.createElement('option');
      option.value = merchant.id;
      option.textContent = merchant.name || merchant.id;
      if (index === 0) option.selected = true;
      select.appendChild(option);
    });

    return true;
  }

  async function openAddProductModal() {
    const modal = document.getElementById('modal-add-product');
    const form = document.getElementById('addProductForm');
    if (!modal || !form) return;

    form.reset();
    const category = form.querySelector('[name="category"]');
    const brand = form.querySelector('[name="brand"]');
    const price = form.querySelector('[name="price"]');
    const listPrice = form.querySelector('[name="list_price"]');
    const stock = form.querySelector('[name="stock"]');
    const description = form.querySelector('[name="description"]');
    const imageInput = form.querySelector('[data-purpose="add-product-image-input"]');
    const imagePreview = form.querySelector('[data-purpose="add-product-image-preview"]');
    if (category) category.value = '智能数码';
    if (brand) brand.value = 'TechMinimal™';
    if (price) price.value = '199';
    if (listPrice) listPrice.value = '299';
    if (stock) stock.value = '100';
    if (description) description.value = '';
    if (imageInput) imageInput.value = '';
    state.addProductImageFiles = [];
    renderAddProductImagePreview(imagePreview, []);

    const ready = await populateAddProductMerchants();
    if (!ready) {
      toast?.(t('请先创建商家'), 'error');
      return;
    }

    window.openModal?.('modal-add-product');
    const nameInput = form.querySelector('[name="name"]');
    nameInput?.focus();
  }

  function closeAddProductModal() {
    window.closeModal?.('modal-add-product');
  }

  async function submitAddProductForm(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const submitBtn = form.querySelector('[type="submit"]');
    const originalText = submitBtn?.textContent || '';
    const fd = new FormData(form);
    const merchantId = String(fd.get('merchant_id') || '').trim();
    const name = String(fd.get('name') || '').trim();
    const category = String(fd.get('category') || '').trim();
    const brand = String(fd.get('brand') || '').trim();
    const description = String(fd.get('description') || '').trim();
    const price = Number(fd.get('price'));
    const listPrice = Number(fd.get('list_price'));
    const stock = Number(fd.get('stock'));
    const imageInput = form.querySelector('[data-purpose="add-product-image-input"]');
    const imageFiles = normalizeProductImageFiles(imageInput?.files || state.addProductImageFiles || []);
    let image_urls = [];

    if (imageFiles.length) {
      try {
        const results = await Promise.all(imageFiles.map((file) => compressImageFile(file)));
        image_urls = results.filter((value) => typeof value === 'string' && value.startsWith('data:image/')).slice(0, 12);
        if (!image_urls.length) {
          toast?.(t('图片处理失败，请重新选择'), 'error');
          return;
        }
      } catch {
        toast?.(t('图片处理失败，请重新选择'), 'error');
        return;
      }
    }

    if (!merchantId || !name || !category || !brand || !Number.isFinite(price) || !Number.isFinite(listPrice) || !Number.isFinite(stock)) {
      toast?.(t('请完整填写商品信息'), 'error');
      return;
    }

    if (submitBtn) {
      submitBtn.textContent = t('提交中...');
      submitBtn.disabled = true;
    }

    try {
      const res = await api('/api/products', {
        method: 'POST',
        body: {
          merchant_id: merchantId,
          name,
          category,
          price,
          list_price: listPrice,
          stock: Math.max(0, Math.floor(stock)),
          brand,
          description,
          specs: {},
          image_urls,
        },
      });
      toast?.(t('已新增商品'), 'success');
      closeAddProductModal();
      state.addProductImageFiles = [];
      await refresh();
      const created = await api(`/api/products/${res.id}`).then((r) => r.product);
      fillModal(created);
      window.openModal?.('modal-product-1');
      form.reset();
    } catch {
      toast?.(t('新增失败：请先登录'), 'error');
    } finally {
      if (submitBtn) {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
      }
    }
  }

  function wireAddMore() {
    qsa('[data-purpose="open-add-product-modal"]').forEach((el) => {
      el.addEventListener('click', (event) => {
        event.preventDefault();
        openAddProductModal();
      });
    });
  }

  async function exportProductsCsv() {
    const token = localStorage.getItem('stitch_token') || localStorage.getItem('auth_token') || '';
    const q = state.q ? `?q=${encodeURIComponent(state.q)}` : '';
    const response = await fetch(`${window.API_BASE || ''}/api/products.csv${q}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`HTTP_${response.status}`);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'products.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function fillModal(product) {
    if (!product) return;
    state.currentId = product.id;
    // header id badge
    const badge = qsa('#modal-product-1 span').find((s) => (s.textContent || '').includes('ID:'));
    if (badge) badge.textContent = `ID: ${product.id.toUpperCase()}`;
    const h1 = document.querySelector('#modal-product-1 h1');
    if (h1) h1.textContent = product.name;
    const cat = qsa('#modal-product-1 span').find((s) => (s.textContent || '').includes(t('分类：')));
    if (cat) cat.textContent = `分类：${product.category}`;
    const brand = qsa('#modal-product-1 div').find((d) => (d.textContent || '').includes(t('商品品牌')));
    if (brand) {
      const span = brand.querySelector('span.text-white');
      if (span) span.textContent = product.brand;
    }
    const priceRow = qsa('#modal-product-1 div').find((d) => (d.textContent || '').includes(t('商品售价')));
    if (priceRow) {
      const span = priceRow.querySelector('span.text-white');
      if (span) span.textContent = `¥ ${Number(product.price).toFixed(2)}`;
    }
    const listRow = qsa('#modal-product-1 div').find((d) => (d.textContent || '').includes(t('划线价')));
    if (listRow) {
      const span = listRow.querySelector('span.text-slate-500');
      if (span) span.textContent = `¥ ${Number(product.list_price).toFixed(2)}`;
    }
    const stockRow = qsa('#modal-product-1 div').find((d) => (d.textContent || '').includes(t('库存状态')));
    if (stockRow) {
      const span = stockRow.querySelector('span');
      if (span) span.textContent = `充裕 (${product.stock} 件)`;
    }
    const quote = qsa('#modal-product-1 p').find((p) => (p.textContent || '').includes(t('重新定义你的智能生活')) || (p.className || '').includes('italic'));
    if (quote) quote.textContent = product.description ? `"${product.description}"` : quote.textContent;

    // Images: main + thumbnails (wire switching)
    const overlay = document.getElementById('modal-product-1');
    const mainImg = overlay?.querySelector('img[alt="主图"]');
    const thumbs = overlay ? qsa('img', overlay).filter((img) => img !== mainImg).slice(0, 4) : [];
    const urls = Array.isArray(product.image_urls) ? product.image_urls : [];
    if (mainImg && urls[0]) mainImg.src = urls[0];
    thumbs.forEach((img, i) => {
      if (urls[i + 1]) img.src = urls[i + 1];
      img.onclick = (e) => {
        e.preventDefault();
        if (mainImg) mainImg.src = img.src;
        thumbs.forEach((t) => t.classList.remove('border-primary/50'));
        img.classList.add('border-primary/50');
      };
    });

    // specs
    const specWrap = qsa('#modal-product-1 [data-purpose="product-specifications"]')[0];
    if (specWrap) {
      const specRows = qsa('div.flex.justify-between', specWrap);
      const entries = Object.entries(product.specs || {});
      for (let i = 0; i < Math.min(specRows.length, entries.length); i++) {
        const [k, v] = entries[i];
        const left = specRows[i].querySelector('span.text-slate-500');
        const right = specRows[i].querySelector('span.text-slate-200');
        if (left) left.textContent = k;
        if (right) right.textContent = String(v);
      }
    }
  }

  function wireEditButton() {
    const edit = qsa('button').find((b) => (b.textContent || '').includes(t('编辑商品')));
    if (!edit) return;
    edit.addEventListener('click', async () => {
      const p = state.products.find((x) => x.id === state.currentId) || state.products[0];
      if (!p) return toast?.(t('无商品可编辑'), 'error');
      const newName = prompt(t('商品名称'), p.name) || p.name;
      const newPrice = Number(prompt(t('商品售价'), String(p.price)) || p.price);
      const newStock = Number(prompt(t('库存'), String(p.stock)) || p.stock);
      try {
        const existingImages = Array.isArray(p.image_urls) ? p.image_urls.slice(0, 12) : [];
        const pickedFiles = await pickProductImageFiles();
        let newImages = existingImages;
        if (pickedFiles.length) {
          const results = await Promise.all(pickedFiles.map((file) => compressImageFile(file)));
          const uploadedImages = results.filter((value) => typeof value === 'string' && value.startsWith('data:image/')).slice(0, 12);
          if (!uploadedImages.length) {
            toast?.(t('图片处理失败，请重新选择'), 'error');
            return;
          }
          newImages = uploadedImages;
        }
        await api(`/api/products/${p.id}`, {
          method: 'PUT',
          body: {
            name: newName,
            category: p.category,
            price: Number(newPrice),
            list_price: Number(p.list_price),
            stock: Number(newStock),
            brand: p.brand,
            description: p.description,
            specs: p.specs || {},
            image_urls: newImages,
          },
        });
        toast?.(t('已保存商品信息'), 'success');
        await refresh();
        const updated = await api(`/api/products/${p.id}`).then((r) => r.product);
        fillModal(updated);
      } catch {
        toast?.(t('保存失败：请先登录'), 'error');
      }
    });
  }

  function wireNewButton() {
    // handled by wireAddMore() via the shared data-purpose hook
  }

  function wireCards() {
    const grid = qsa('[data-purpose="product-list-grid"]')[0];
    if (!grid) return;
    const cards = qsa(':scope > div', grid).filter((d) => d.className.includes('bg-dark-800') && d.querySelector('h3'));
    cards.forEach((card, idx) => {
      const p = state.products[idx];
      if (!p) return;
      // fill basic card fields
      const h3 = card.querySelector('h3');
      if (h3) h3.textContent = p.name;
      const priceSpan = qsa('span', card).find((s) => (s.textContent || '').includes('¥'));
      if (priceSpan) priceSpan.textContent = `¥ ${Number(p.price).toLocaleString()}`;
      const desc = card.querySelector('p');
      if (desc) desc.textContent = p.description || desc.textContent;
      // status badge based on stock
      const badge = qsa('span', card).find((s) => (s.className || '').includes('absolute') && (s.textContent || '').trim().length > 0);
      if (badge) {
        if (p.stock <= 20) {
          badge.textContent = '库存紧张';
          badge.className =
            'absolute top-2 right-2 bg-orange-500/20 text-orange-400 text-xs px-2 py-1 rounded border border-orange-500/50';
        } else {
          badge.textContent = '在售';
          badge.className =
            'absolute top-2 right-2 bg-emerald-500/20 text-emerald-400 text-xs px-2 py-1 rounded border border-emerald-500/50';
        }
      }
      card.onclick = () => {
        fillModal(p);
        window.openModal?.('modal-product-1');
      };
    });
  }

  // route hooks
  const merchantNav = qsa('button').find((b) => (b.textContent || '').includes(t('商家')));
  if (merchantNav) merchantNav.addEventListener('click', () => navigate('merchants'));

  wireSearch();
  wireAddMore();
  wireNewButton();
  wireEditButton();

  const exportBtn = qsa('button').find((b) => (b.textContent || '').includes('批量导出'));
  if (exportBtn) {
    exportBtn.onclick = async () => {
      try {
        await exportProductsCsv();
        toast?.(t('已导出 products.csv'), 'success');
      } catch {
        toast?.(t('导出失败：请先登录'), 'error');
      }
    };
  }

  const addProductForm = document.getElementById('addProductForm');
  const cancelAddProduct = document.getElementById('cancelAddProduct');
  const addProductImageInput = document.querySelector('[data-purpose="add-product-image-input"]');
  const addProductImagePreview = document.querySelector('[data-purpose="add-product-image-preview"]');
  if (addProductForm) addProductForm.addEventListener('submit', submitAddProductForm);
  if (cancelAddProduct) cancelAddProduct.addEventListener('click', closeAddProductModal);
  if (addProductImageInput) {
    addProductImageInput.addEventListener('change', () => {
      state.addProductImageFiles = normalizeProductImageFiles(addProductImageInput.files || []);
      renderAddProductImagePreview(addProductImagePreview, state.addProductImageFiles);
    });
  }

  async function refresh() {
    await loadStats();
    await loadProducts();
    wireCards();
  }

  refresh();
  setInterval(refresh, 30000);
})();
