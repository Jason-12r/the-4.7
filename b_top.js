(() => {
  // API Base URL configuration
  // 优先级：window.API_BASE > VITE_API_BASE > 默认 localhost
  let API_BASE = window.API_BASE || '';
  if (!API_BASE) {
    // 开发环境：端口 5173 连接后端 12347
    if (location.port === '5173') {
      API_BASE = 'http://localhost:12347';
    } else if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      // 本地开发：直接连接后端 12347
      API_BASE = 'http://localhost:12347';
    }
    // 其他环境需要设置 window.API_BASE 或 VITE_API_BASE
  }

  // 暴露给其他脚本使用
  window.API_BASE = API_BASE;

  function ensureGlobalStitchUI() {
    if (document.getElementById('stitch-global-ui')) return;

    if (!document.getElementById('stitch-material-symbols')) {
      const materialFonts = document.createElement('link');
      materialFonts.id = 'stitch-material-symbols';
      materialFonts.rel = 'stylesheet';
      materialFonts.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght@300..700&display=swap';
      document.head.appendChild(materialFonts);
    }

    const style = document.createElement('style');
    style.id = 'stitch-global-ui';
    