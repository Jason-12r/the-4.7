(function () {
  const { api, toast, navigate } = window.Stitch || {};
  if (!api) return;

  function qsa(sel, root = document) {
    return Array.from(root.querySelectorAll(sel));
  }

  qsa('article.content-card').forEach((card) => {
    card.style.display = 'none';
  });

  const state = {
    favorites: [],
    selected: new Set(),
    currentCategory: '全部内容',
    query: '',
    currentId: null,
    currentFavorite: null,
    coverImageDataUrl: null,
    drawerMode: 'preview',
  };

  const DRAWER_PLACEHOLDER_COVER = 'https://lh3.googleusercontent.com/aida-public/AB6AXuB0FuK-nkL4z9cB6QsEfqpLI-1sG3Kn6MK5qdLMCt84ILq2UUFmcQI2GMmdysspDedFbBpH4DzxgffJpQMV1E3QaCmCE0CdymiUhubgtM2VRRmaCjm2dXQH5IZ5oExETXAl8spu0fgVNBdwEdebIv5CUNoAcBsURlNITfskL6wbqnBVLVbD0K-sugUQcP9F-z743ex3pFLy4xVCQXwK2oxGduCY7LdnI5E0PYqd7kGQ8-k7ZGpDSePO0fETPC4XjeFncUq4Ojr2iR0';

  function extractCoverSrc(contentHtml) {
    const match = String(contentHtml || '').match(/<img[^>]+src=["']([^"']+)["']/i);
    return match ? match[1] : '';
  }

  function stripLeadingImage(contentHtml) {
    return String(contentHtml || '').replace(/^\s*<img[^>]*>\s*/i, '').trim();
  }

  function stripLeadingHeading(contentHtml) {
    return String(contentHtml || '').replace(/^\s*<h[1-6][^>]*>.*?<\/h[1-6]>\s*/i, '').trim();
  }

  function normalizeDate(value) {
    if (!value) return '';
    return String(value).slice(0, 10);
  }

  function safeUrl(value, fallback) {
    const candidate = String(value || '').trim();
    try {
      const parsed = new URL(candidate || fallback);
      return parsed.href;
    } catch {
      try {
        return new URL(fallback).href;
      } catch {
        return 'https://example.com';
      }
    }
  }

  function hydrateDrawer(fav) {
    const titleInput = document.getElementById('drawer-title-input');
    const coverInput = document.getElementById('drawer-cover-input');
    const coverPreview = document.getElementById('drawer-cover-preview');
    const contentEditor = document.getElementById('drawer-content-editor');
    const previewCover = document.getElementById('drawer-preview-cover');
    const previewCategory = document.getElementById('drawer-preview-category');
    const previewDate = document.getElementById('drawer-preview-date');
    const previewSource = document.getElementById('drawer-preview-source');
    const previewTitle = document.getElementById('drawer-preview-title');
    const previewTags = document.getElementById('drawer-preview-tags');
    const previewExcerpt = document.getElementById('drawer-preview-excerpt');
    const previewContent = document.getElementById('drawer-preview-content');

    const contentHtml = fav?.content_html || '';
    const coverSrc = extractCoverSrc(contentHtml);
    const bodyHtml = stripLeadingHeading(stripLeadingImage(contentHtml)) || '<p>暂无正文内容</p>';
    const tags = Array.isArray(fav?.tags) ? fav.tags.filter(Boolean) : [];
    const sourceUrl = safeUrl(fav?.source_url, location.href);

    if (titleInput) titleInput.value = fav?.title || '';
    if (coverInput) coverInput.value = '';
    if (coverPreview) coverPreview.src = coverSrc || DRAWER_PLACEHOLDER_COVER;
    if (contentEditor) contentEditor.innerHTML = bodyHtml;
    if (previewCover) previewCover.src = coverSrc || DRAWER_PLACEHOLDER_COVER;
    if (previewCategory) previewCategory.textContent = fav?.category || '收藏内容';
    if (previewDate) previewDate.textContent = normalizeDate(fav?.published_at || fav?.created_at || '');
    if (previewSource) previewSource.href = sourceUrl;
    if (previewTitle) previewTitle.textContent = fav?.title || '未命名收藏';
    if (previewTags) {
      previewTags.innerHTML = tags.length
        ? tags.map((tag) => `<span class="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-white/70">${String(tag)}</span>`).join('')
        : '<span class="text-xs text-white/35">暂无标签</span>';
    }
    if (previewExcerpt) previewExcerpt.textContent = fav?.excerpt || '暂无摘要';
    if (previewContent) previewContent.innerHTML = bodyHtml;

    state.coverImageDataUrl = coverSrc || null;
  }

  function setDrawerMode(mode) {
    state.drawerMode = mode;
    const preview = document.getElementById('favorite-drawer-preview');
    const editFields = document.getElementById('favorite-drawer-edit-fields');
    const editBtn = document.getElementById('drawer-edit-btn');
    const cancelBtn = document.getElementById('drawer-cancel-edit-btn');
    const saveBtn = document.getElementById('drawer-save-btn');
    const footerHint = document.getElementById('drawer-footer-hint');
    const contentEditor = document.getElementById('drawer-content-editor');
    if (preview) preview.classList.toggle('hidden', mode !== 'preview');
    if (editFields) editFields.classList.toggle('hidden', mode !== 'edit');
    if (editBtn) editBtn.classList.toggle('hidden', mode !== 'preview');
    if (cancelBtn) cancelBtn.classList.toggle('hidden', mode !== 'edit');
    if (saveBtn) saveBtn.classList.toggle('hidden', mode !== 'edit');
    if (footerHint) {
      footerHint.textContent = mode === 'preview'
        ? '点击“编辑收藏”可修改标题、封面和正文。'
        : '修改完成后点击“保存修改”。';
    }
    if (contentEditor) {
      contentEditor.contentEditable = mode === 'edit' ? 'true' : 'false';
      contentEditor.setAttribute('aria-readonly', mode === 'edit' ? 'false' : 'true');
    }
  }

  async function loadFavorites() {
    try {
      const qs = new URLSearchParams();
      if (state.query) qs.set('q', state.query);
      if (state.currentCategory && state.currentCategory !== '全部内容') qs.set('category', state.currentCategory);
      const res = await api(`/api/favorites?${qs.toString()}`);
      state.favorites = res.favorites || [];
      return state.favorites;
    } catch {
      toast?.('无法加载收藏：请先登录', 'error');
      state.favorites = [];
      return [];
    }
  }

  async function openFavorite(fav) {
    state.currentId = fav?.id || null;
    state.currentFavorite = fav || null;
    window.toggleDrawer?.(true);
    hydrateDrawer(fav);
    setDrawerMode('preview');
  }

  async function saveFromDrawer() {
    const title = document.getElementById('drawer-title-input')?.value?.trim() || '未命名';
    const contentEditor = document.getElementById('drawer-content-editor');
    const rawContentBody = contentEditor?.innerHTML?.trim() || '';
    const contentBody = rawContentBody.includes('暂无正文内容') || rawContentBody.includes('请输入正文内容') ? '' : rawContentBody;
    const coverSrc = state.coverImageDataUrl || extractCoverSrc(state.currentFavorite?.content_html) || '';
    const content_html = `${coverSrc ? `<img src="${coverSrc}" alt="cover"/>` : ''}${contentBody ? (contentBody.startsWith('<') ? contentBody : `<p>${contentBody}</p>`) : '<p></p>'}`;
    const excerpt = (contentEditor?.textContent || '').trim().slice(0, 120);
    const category = state.currentFavorite?.category || state.currentCategory || '全部内容';
    const author = state.currentFavorite?.author || 'Unknown';
    const published_at = normalizeDate(state.currentFavorite?.published_at) || new Date().toISOString().slice(0, 10);
    const tags = Array.isArray(state.currentFavorite?.tags) ? state.currentFavorite.tags : [];
    const source_url = safeUrl(state.currentFavorite?.source_url, location.href);
    const nextFavorite = {
      ...(state.currentFavorite || {}),
      id: state.currentId,
      category,
      title,
      author,
      published_at,
      tags,
      excerpt,
      content_html,
      source_url,
    };

    if (!state.currentId) {
      const res = await api('/api/favorites', {
        method: 'POST',
        body: { category, title, author, published_at, tags, excerpt, content_html, source_url },
      });
      state.currentId = res.id;
      nextFavorite.id = res.id;
    } else {
      await api(`/api/favorites/${state.currentId}`, {
        method: 'PUT',
        body: { category, title, author, published_at, tags, excerpt, content_html, source_url },
      });
    }
    state.currentFavorite = nextFavorite;
    hydrateDrawer(nextFavorite);
    setDrawerMode('preview');
    await refresh();
  }

  function updateCoverFromInput(input) {
    const file = input?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const preview = document.getElementById('drawer-cover-preview');
      const value = event.target?.result;
      if (!value || !preview) return;
      state.coverImageDataUrl = String(value);
      preview.src = state.coverImageDataUrl;
    };
    reader.readAsDataURL(file);
  }

  function wireCards(favs) {
    const cards = qsa('article.content-card');
    cards.forEach((card, idx) => {
      const fav = favs[idx] || favs[0];
      if (!fav) {
        card.style.display = 'none';
        card.onclick = null;
        const checkbox = card.querySelector('input[type="checkbox"]');
        if (checkbox) checkbox.onchange = null;
        return;
      }
      card.style.display = '';
      const title = card.querySelector('h3');
      if (title) title.textContent = fav.title;
      const date = card.querySelector('span.text-[10px].text-slate-500');
      if (date) date.textContent = fav.published_at;
      
      const img = card.querySelector('img');
      if (img && fav.content_html) {
        const match = fav.content_html.match(/<img[^>]+src=["']([^"']+)["']/);
        if (match && match[1]) {
          img.src = match[1];
        }
      }

      const checkbox = card.querySelector('input[type="checkbox"]');
      if (checkbox) {
        checkbox.checked = state.selected.has(fav.id);
        checkbox.onchange = (e) => {
          e.stopPropagation();
          if (checkbox.checked) state.selected.add(fav.id);
          else state.selected.delete(fav.id);
        };
      }
      card.onclick = () => {
        localStorage.setItem('stitch_last_fav_id', fav.id);
        openFavorite(fav);
      };
    });
  }

  const drawerForm = document.getElementById('favorite-drawer-form');
  if (drawerForm) {
    drawerForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      try {
        await saveFromDrawer();
        toast?.('保存成功', 'success');
      } catch (err) {
        toast?.(err?.message || '保存失败', 'error');
      }
    });
  }

  const coverInput = document.getElementById('drawer-cover-input');
  if (coverInput) {
    coverInput.addEventListener('change', () => updateCoverFromInput(coverInput));
  }

  const editBtn = document.getElementById('drawer-edit-btn');
  if (editBtn) {
    editBtn.addEventListener('click', () => setDrawerMode('edit'));
  }

  const cancelEditBtn = document.getElementById('drawer-cancel-edit-btn');
  if (cancelEditBtn) {
    cancelEditBtn.addEventListener('click', () => {
      if (state.currentFavorite) hydrateDrawer(state.currentFavorite);
      setDrawerMode('preview');
    });
  }

  // Header: search + add
  const search = document.querySelector('input[placeholder*="搜索收藏"]');
  if (search) {
    let timer = null;
    search.addEventListener('input', () => {
      state.query = search.value.trim();
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => refresh(), 200);
    });
  }
  const addBtn = qsa('button').find((b) => (b.textContent || '').includes('新增收藏'));
  if (addBtn) {
    addBtn.addEventListener('click', async () => {
      if (window.toggleAddFavoriteModal) {
        window.toggleAddFavoriteModal(true);
      }
    });
  }

  // Batch actions
  const selectAll = qsa('label').find((l) => (l.textContent || '').includes('全选'))?.querySelector('input[type="checkbox"]');
  if (selectAll) {
    selectAll.addEventListener('change', () => {
      if (selectAll.checked) state.favorites.forEach((f) => state.selected.add(f.id));
      else state.selected.clear();
      refresh(false);
    });
  }
  const bulkDelete = qsa('button').find((b) => (b.textContent || '').includes('批量删除'));
  if (bulkDelete) {
    bulkDelete.addEventListener('click', async () => {
      const ids = Array.from(state.selected);
      if (!ids.length) return toast?.('请先勾选要删除的内容', 'error');
      if (!confirm(`确认删除 ${ids.length} 条收藏？`)) return;
      try {
        const res = await api('/api/favorites/bulk-delete', { method: 'POST', body: { ids } });
        toast?.(`已删除 ${res.deleted} 条`, 'success');
        state.selected.clear();
        await refresh();
      } catch {
        toast?.('删除失败：请先登录', 'error');
      }
    });
  }
  const moveBtn = qsa('button').find((b) => (b.textContent || '').includes('移动分类'));
  const categorySel = qsa('select').find((s) => qsa('option', s).some((o) => (o.textContent || '').includes('全部内容')));
  if (moveBtn && categorySel) {
    moveBtn.addEventListener('click', async () => {
      const ids = Array.from(state.selected);
      if (!ids.length) return toast?.('请先勾选要移动的内容', 'error');
      const to = categorySel.value || '全部内容';
      try {
        for (const id of ids) {
          const fav = await api(`/api/favorites/${id}`).then((r) => r.favorite);
          await api(`/api/favorites/${id}`, {
            method: 'PUT',
            body: {
              category: to,
              title: fav.title,
              author: fav.author,
              published_at: fav.published_at,
              tags: fav.tags || [],
              excerpt: fav.excerpt,
              content_html: fav.content_html,
              source_url: fav.source_url,
            },
          });
        }
        toast?.('已移动分类', 'success');
        await refresh();
      } catch {
        toast?.('移动失败', 'error');
      }
    });
  }

  if (categorySel) {
    categorySel.addEventListener('change', () => {
      state.currentCategory = categorySel.value;
      refresh();
    });
  }

  // header actions
  const backHome = qsa('button').find((b) => (b.textContent || '').includes('返回') || (b.textContent || '').includes('首页'));
  if (backHome) backHome.addEventListener('click', () => navigate('factory'));

  async function refresh(fetch = true) {
    const favs = fetch ? await loadFavorites() : state.favorites;
    wireCards(favs);
  }

  window._refreshFavorites = refresh;
  refresh();
})();

