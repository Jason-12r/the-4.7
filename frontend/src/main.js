const ROUTES = {
  auth: '/pages/_12/index.html',
  factory: '/pages/_2/index.html',
  workbench: '/pages/_1/index.html',
  results: '/pages/_3/index.html',
  'task-trace': '/pages/_4/index.html',
  'tasks-archive': '/pages/_8/index.html',
  merchants: '/pages/_5/index.html',
  products: '/pages/_6/index.html',
  campaigns: '/pages/_7/index.html',
  favorites: '/pages/_9/index.html',
  analytics: '/pages/_14/index.html',
  settings: '/pages/_10/index.html',
  'prompt-lab': '/pages/prompt/index.html',
  assistant: '/pages/_assistant/index.html',
  status: '/pages/_13/index.html',
  404: '/pages/404/index.html',
};

const PAGE_LABELS = {
  auth: '身份验证',
  factory: '内容工厂',
  workbench: '工作台',
  results: '结果跟踪',
  'task-trace': '任务追踪',
  'tasks-archive': '任务档案',
  merchants: '商户管理',
  products: '产品管理',
  campaigns: '营销活动',
  favorites: '收藏库',
  analytics: '数据分析',
  settings: '系统设置',
  'prompt-lab': '提示词实验室',
  assistant: 'AI 助手小E',
  status: '通知状态',
  404: '页面未找到',
};

const LANGUAGE_STORAGE_KEY = 'stitch_global_language';
const DEFAULT_LANGUAGE = 'zh-CN';
const SUPPORTED_LANGUAGES = new Set(['zh-CN', 'en-US', 'ja-JP']);

const HOST_TEXTS = {
  'zh-CN': {
    navTitle: '应用导航中心',
    pageLinks: {
      auth: '身份验证（登录/注册）',
      factory: '智能内容生成工厂',
      workbench: '营销内容生成工作台',
      results: '生成结果跟踪',
      'task-trace': '单个任务追踪',
      'tasks-archive': '历史任务档案库',
      merchants: '商户管理',
      products: '产品管理',
      campaigns: '营销活动规划',
      favorites: '个人收藏与标签库',
      analytics: '数据分析面板',
      settings: '系统设置配置',
      'prompt-lab': '提示词模板实验室',
      assistant: 'AI 助手小E',
      status: '通知与状态',
      404: '页面未找到（404）',
    },
    apiMeta: '默认接口地址: ',
    demoMeta: '默认演示账号: ',
    statusReady: '就绪',
    statusLoaded: '已加载：',
    iframeTitle: '页面内容',
  },
  'en-US': {
    navTitle: 'App Navigation Hub',
    pageLinks: {
      auth: 'Authentication (Login/Register)',
      factory: 'AI Content Factory',
      workbench: 'Content Workbench',
      results: 'Generated Results',
      'task-trace': 'Task Trace',
      'tasks-archive': 'Task Archive',
      merchants: 'Merchant Management',
      products: 'Product Management',
      campaigns: 'Campaign Planning',
      favorites: 'Favorites & Tags',
      analytics: 'Analytics Dashboard',
      settings: 'System Settings',
      'prompt-lab': 'Prompt Lab',
      assistant: 'AI Assistant XiaoE',
      status: 'Notifications & Status',
      404: 'Page Not Found (404)',
    },
    apiMeta: 'Default API: ',
    demoMeta: 'Demo Account: ',
    statusReady: 'Ready',
    statusLoaded: 'Loaded: ',
    iframeTitle: 'Page Content',
  },
  'ja-JP': {
    navTitle: 'アプリナビゲーション',
    pageLinks: {
      auth: '認証（ログイン/登録）',
      factory: 'AIコンテンツ工場',
      workbench: 'コンテンツ作業台',
      results: '生成結果トラッキング',
      'task-trace': '単一タスク追跡',
      'tasks-archive': '履歴タスクアーカイブ',
      merchants: '加盟店管理',
      products: '商品管理',
      campaigns: 'キャンペーン計画',
      favorites: 'お気に入りとタグ',
      analytics: '分析ダッシュボード',
      settings: 'システム設定',
      'prompt-lab': 'プロンプト実験室',
      assistant: 'AI アシスタント 小E',
      status: '通知とステータス',
      404: 'ページが見つかりません（404）',
    },
    apiMeta: '既定API: ',
    demoMeta: 'デモアカウント: ',
    statusReady: '準備完了',
    statusLoaded: '読み込み済み: ',
    iframeTitle: 'ページ内容',
  },
};

let currentLanguage = readStoredLanguage();

function normalizeLanguage(language) {
  return SUPPORTED_LANGUAGES.has(language) ? language : DEFAULT_LANGUAGE;
}

function readStoredLanguage() {
  try {
    return normalizeLanguage(localStorage.getItem(LANGUAGE_STORAGE_KEY) || DEFAULT_LANGUAGE);
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

function applyHostLanguage(language = currentLanguage) {
  currentLanguage = normalizeLanguage(language);
  const texts = HOST_TEXTS[currentLanguage] || HOST_TEXTS[DEFAULT_LANGUAGE];
  const statusEl = document.getElementById('status');
  const frame = document.getElementById('frame');
  const currentPage = getPageFromHash();

  document.documentElement.lang = currentLanguage;
  document.documentElement.setAttribute('data-stitch-language', currentLanguage);

  const navTitle = document.querySelector('.nav h1');
  if (navTitle) navTitle.textContent = texts.navTitle;

  document.querySelectorAll('a[data-page]').forEach((a) => {
    const page = a.getAttribute('data-page');
    if (!page) return;
    a.textContent = texts.pageLinks[page] || a.textContent;
  });

  const metaEls = document.querySelectorAll('.nav .meta > div');
  if (metaEls[0]) metaEls[0].innerHTML = `${texts.apiMeta}<code>http://localhost:12347</code>`;
  if (metaEls[1]) metaEls[1].innerHTML = `${texts.demoMeta}<code>demo</code> / <code>demo123456</code>`;

  if (frame) frame.title = texts.iframeTitle;

  if (statusEl) {
    const loadedLabel = texts.statusLoaded + (texts.pageLinks[currentPage] || PAGE_LABELS[currentPage] || currentPage);
    statusEl.textContent = loadedLabel;
  }
}

function getPageFromHash() {
  const raw = (location.hash || '').replace(/^#\/?/, '');
  const page = raw.split('?')[0] || 'auth';
  return ROUTES[page] ? page : 'auth';
}

function setActive(page) {
  document.querySelectorAll('a[data-page]').forEach((a) => {
    a.classList.toggle('active', a.getAttribute('data-page') === page);
  });
}

function setFrame(page) {
  const frame = document.getElementById('frame');
  frame.src = ROUTES[page];
  setActive(page);
  const hostTexts = HOST_TEXTS[currentLanguage] || HOST_TEXTS[DEFAULT_LANGUAGE];
  const label = hostTexts.pageLinks[page] || PAGE_LABELS[page] || page;
  document.getElementById('status').textContent = `${hostTexts.statusLoaded}${label}`;
}

window.addEventListener('hashchange', () => setFrame(getPageFromHash()));

const refreshBtn = document.getElementById('btn-refresh');
if (refreshBtn) {
  refreshBtn.addEventListener('click', () => {
    const frame = document.getElementById('frame');
    frame.src = frame.src;
  });
}

const openBtn = document.getElementById('btn-open');
if (openBtn) {
  openBtn.addEventListener('click', () => {
    const page = getPageFromHash();
    window.open(ROUTES[page], '_blank', 'noopener,noreferrer');
  });
}

// Bridge from embedded pages to host navigation
window.addEventListener('message', (event) => {
  if (!event?.data || typeof event.data !== 'object') return;
  if (event.data.type === 'NAVIGATE' && typeof event.data.page === 'string') {
    location.hash = `#/${event.data.page}`;
  }
  if (event.data.type === 'AUTH_CHANGE') {
    const frame = document.getElementById('frame');
    frame?.contentWindow?.postMessage({ type: 'AUTH_CHANGE', token: event.data.token || '', user: event.data.user || null }, '*');
  }
  if (event.data.type === 'LANGUAGE_CHANGE' && typeof event.data.language === 'string') {
    applyHostLanguage(event.data.language);
  }
});

window.addEventListener('storage', (event) => {
  if (event.key !== LANGUAGE_STORAGE_KEY) return;
  applyHostLanguage(event.newValue || DEFAULT_LANGUAGE);
});

applyHostLanguage(currentLanguage);
setFrame(getPageFromHash());
