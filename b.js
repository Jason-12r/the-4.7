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
    style.textContent = `
      :root{
        --stitch-primary:#d4a373;
        --stitch-bg:#0a0c10;
        --stitch-fg:#e2e8f0;
        --stitch-border:rgba(148,163,184,.14);
        --stitch-border-soft:rgba(148,163,184,.22);
        --stitch-scroll-friction:0px;
      }
      body{
        background:var(--stitch-bg) !important;
        color:var(--stitch-fg) !important;
        font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif !important;
      }
      body::before{
        content:'';
        position:fixed;
        inset:-40px;
        pointer-events:none;
        z-index:-1;
        background:
          radial-gradient(1200px 600px at 15% 10%, rgba(212,163,115,.10) 0%, rgba(212,163,115,0) 60%),
          radial-gradient(900px 500px at 85% 25%, rgba(9,179,186,.10) 0%, rgba(9,179,186,0) 55%),
          radial-gradient(700px 420px at 50% 95%, rgba(99,102,241,.06) 0%, rgba(99,102,241,0) 55%);
      }
      /* ultra-fine carbon fiber texture (~5% strength) */
      html::before{
        content:'';
        position:fixed;
        inset:0;
        pointer-events:none;
        z-index:-1;
        opacity:.05;
        background:
          repeating-linear-gradient(0deg, rgba(255,255,255,.32) 0 1px, transparent 1px 7px),
          repeating-linear-gradient(90deg, rgba(255,255,255,.18) 0 1px, transparent 1px 7px),
          repeating-linear-gradient(45deg, rgba(0,0,0,.14) 0 1px, transparent 1px 6px),
          repeating-linear-gradient(-45deg, rgba(0,0,0,.12) 0 1px, transparent 1px 6px);
        mix-blend-mode:soft-light;
        filter:contrast(120%) saturate(110%);
      }

      a{ color:var(--stitch-primary) !important; }
      .material-symbols-outlined{
        font-family:'Material Symbols Outlined' !important;
        font-weight:400;
        font-style:normal;
        font-size:inherit;
        line-height:1;
        letter-spacing:normal;
        text-transform:none;
        white-space:nowrap;
        direction:ltr;
        -webkit-font-smoothing:antialiased;
        text-rendering:optimizeLegibility;
        font-feature-settings:'liga' 1;
        font-variation-settings:'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;
      }
      [data-stitch-metal="1"]{
        background:
          linear-gradient(180deg, rgba(198,203,209,.22), rgba(122,129,136,.16)),
          repeating-linear-gradient(180deg, rgba(255,255,255,.14) 0px, rgba(255,255,255,.14) 1px, rgba(0,0,0,.04) 1px, rgba(0,0,0,.04) 3px) !important;
        border-bottom:1px solid rgba(180,188,196,.28) !important;
        backdrop-filter:blur(10px) saturate(120%) !important;
        -webkit-backdrop-filter:blur(10px) saturate(120%) !important;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.35), inset 0 -1px 0 rgba(0,0,0,.25), 0 8px 24px rgba(0,0,0,.25) !important;
        position:relative;
        transform: translateY(calc(var(--stitch-scroll-friction) * -1));
        will-change: transform;
      }
      [data-stitch-metal="1"]::before{
        content:'';
        position:absolute;
        inset:0;
        pointer-events:none;
        background:linear-gradient(120deg, rgba(255,255,255,.45), rgba(255,255,255,0) 35%);
        opacity:.35;
      }
      aside{
        background:rgba(17,19,23,.55) !important;
        border-right:1px solid rgba(212,163,115,.18) !important;
      }

      ::-webkit-scrollbar{ width:6px; height:6px; }
      ::-webkit-scrollbar-track{ background:#111317; }
      ::-webkit-scrollbar-thumb{ background:rgba(212,163,115,.30); border-radius:10px; }
      ::-webkit-scrollbar-thumb:hover{ background:rgba(212,163,115,.55); }

      input, select, textarea{
        background:rgba(17,19,23,.42) !important;
        color:var(--stitch-fg) !important;
        border:1px solid var(--stitch-border-soft) !important;
        border-radius:10px !important;
        backdrop-filter:blur(12px) saturate(140%) !important;
        -webkit-backdrop-filter:blur(12px) saturate(140%) !important;
      }
      input:focus, select:focus, textarea:focus{
        outline:none !important;
        border-color:rgba(212,163,115,.65) !important;
        box-shadow:0 0 0 3px rgba(212,163,115,.12) !important;
      }

      button,
      [role="button"]{
        font:inherit !important;
        display:inline-flex;
        align-items:center;
        justify-content:center;
        gap:.5rem;
        min-height:2.5rem;
        padding:.625rem 1rem;
        line-height:1.1;
        border-radius:12px;
      }
      button[data-stitch-icon-button="1"],
      [role="button"][data-stitch-icon-button="1"]{
        padding-inline: .9rem;
      }
      button[data-stitch-icon-button="1"]::after,
      [role="button"][data-stitch-icon-button="1"]::after{
        content: attr(data-stitch-icon-label);
        font-size: .875rem;
        font-weight: 600;
        line-height: 1;
        white-space: nowrap;
      }
      button:disabled,
      [role="button"]:disabled{
        cursor:default;
        opacity:.65;
      }
      button .material-symbols-outlined,
      [role="button"] .material-symbols-outlined{
        flex:none;
      }

      [data-stitch-glass="1"]{
        background:linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.03)) !important;
        border:1px solid rgba(212,163,115,.20) !important;
        box-shadow:0 18px 60px rgba(0,0,0,.35), 0 0 0 1px rgba(212,163,115,.07) inset, 0 0 24px rgba(212,163,115,.08) !important;
        backdrop-filter:blur(18px) saturate(140%) !important;
        -webkit-backdrop-filter:blur(18px) saturate(140%) !important;
        position:relative;
        overflow:hidden;
        transform:translateY(var(--stitch-scroll-friction));
      }
      [data-stitch-glass="1"][data-stitch-glass-level="2"]{
        box-shadow:0 26px 90px rgba(0,0,0,.45), 0 0 0 1px rgba(212,163,115,.09) inset, 0 0 32px rgba(212,163,115,.10) !important;
        backdrop-filter:blur(22px) saturate(155%) !important;
        -webkit-backdrop-filter:blur(22px) saturate(155%) !important;
      }
      [data-stitch-glass="1"][data-stitch-glass-level="0"]{
        box-shadow:0 14px 44px rgba(0,0,0,.28), 0 0 0 1px rgba(212,163,115,.06) inset, 0 0 18px rgba(212,163,115,.06) !important;
        backdrop-filter:blur(14px) saturate(130%) !important;
        -webkit-backdrop-filter:blur(14px) saturate(130%) !important;
      }
      [data-stitch-glass="1"]::before{
        content:'';
        position:absolute;
        inset:-2px;
        pointer-events:none;
        opacity:.65;
        background:
          radial-gradient(500px 200px at 20% 10%, rgba(212,163,115,.26) 0%, rgba(212,163,115,0) 60%),
          radial-gradient(420px 180px at 85% 30%, rgba(9,179,186,.18) 0%, rgba(9,179,186,0) 58%);
        transform:translateY(calc(var(--stitch-scroll-friction) * -1));
      }
      [data-stitch-glass="1"]::after{
        content:'';
        position:absolute;
        left:-30%;
        top:-40%;
        width:70%;
        height:140%;
        pointer-events:none;
        background:linear-gradient(120deg, rgba(255,255,255,.45), rgba(255,255,255,0) 60%);
        transform:rotate(12deg);
        opacity:.18;
      }

      /* Chart refraction glints inside glass */
      [data-stitch-glass="1"] svg path,
      [data-stitch-glass="1"] svg line,
      [data-stitch-glass="1"] svg circle{
        filter: drop-shadow(0 0 10px rgba(212,163,115,.12));
        opacity: .98;
      }
      /* numbers catch a bit of light */
      [data-stitch-glass="1"] .text-3xl,
      [data-stitch-glass="1"] .text-4xl,
      [data-stitch-glass="1"] .text-2xl{
        text-shadow: 0 0 18px rgba(212,163,115,.15), 0 1px 0 rgba(255,255,255,.04);
      }

      [data-stitch-anodized="1"]{
        position:relative;
        display:inline-flex;
        align-items:center;
        justify-content:center;
        gap:.5rem;
        min-height:2.5rem;
        padding:.625rem 1rem;
        overflow:hidden;
        background:linear-gradient(160deg, rgba(212,163,115,.85), rgba(146,101,60,.86)) !important;
        color:#f8fafc !important;
        border:1px solid rgba(255,216,178,.40) !important;
        border-radius:12px;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.28), inset 0 -2px 0 rgba(73,48,25,.32), 0 10px 24px rgba(120,78,39,.26) !important;
        transition:transform .18s ease, box-shadow .25s ease, filter .25s ease;
        text-shadow:none;
        white-space:nowrap;
        cursor:pointer;
      }
      [data-stitch-anodized="1"]:hover{ filter:brightness(1.05); transform:translateY(-1px); }
      [data-stitch-anodized="1"]:active{
        transform:translateY(1px) scale(.995);
        box-shadow:inset 0 3px 10px rgba(0,0,0,.35), 0 4px 10px rgba(0,0,0,.22) !important;
      }
      .stitch-ripple{
        position:absolute;
        border-radius:9999px;
        transform:translate(-50%,-50%) scale(0);
        background:radial-gradient(circle, rgba(255,255,255,.48) 0%, rgba(255,255,255,.08) 60%, rgba(255,255,255,0) 75%);
        animation:stitch-ripple .55s ease-out forwards;
        pointer-events:none;
      }
      @keyframes stitch-ripple{ to{ transform:translate(-50%,-50%) scale(14); opacity:0; } }

      [data-stitch-rubber="1"]{
        position:relative;
        background:
          radial-gradient(circle at 15% 20%, rgba(255,255,255,.08), rgba(255,255,255,0) 35%),
          linear-gradient(180deg, rgba(45,49,54,.86), rgba(22,25,29,.92)) !important;
        border:1px solid rgba(90,96,104,.35) !important;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.12), inset 0 -1px 0 rgba(0,0,0,.35) !important;
      }
      [data-stitch-rubber="1"]::before{
        content:'';
        position:absolute;
        inset:0;
        pointer-events:none;
        opacity:.22;
        background:radial-gradient(circle, rgba(255,255,255,.20) 0 1px, rgba(0,0,0,0) 1px) 0 0 / 8px 8px;
      }

      /* rubber elastic deformation on hover-near */
      @keyframes stitch-rubber-bounce{
        0%{ transform:scale(1); }
        40%{ transform:scale(1.01) translateZ(0); }
        100%{ transform:scale(1); }
      }
      [data-stitch-rubber="1"].stitch-rubber-hot{
        box-shadow:
          inset 0 1px 0 rgba(255,255,255,.14),
          inset 0 -1px 0 rgba(0,0,0,.40),
          0 18px 40px rgba(0,0,0,.30) !important;
        animation: stitch-rubber-bounce .35s cubic-bezier(.2,.9,.3,1.2);
      }

      [data-stitch-alertpatch="1"]{ position:relative; overflow:hidden; }
      [data-stitch-alertpatch="1"]::before{
        content:'';
        position:absolute;
        inset:8% 3% 10% 3%;
        background:linear-gradient(165deg, rgba(251,146,60,.28), rgba(234,88,12,.17));
        border:1px dashed rgba(251,146,60,.45);
        border-radius:16px 13px 15px 12px / 13px 16px 12px 17px;
        backdrop-filter:blur(6px);
        -webkit-backdrop-filter:blur(6px);
        pointer-events:none;
      }

      #stitch-global-pet{
        position:fixed;
        left:0;
        top:0;
        z-index:99998;
        display:flex;
        align-items:flex-end;
        gap:12px;
        max-width:min(360px, calc(100vw - 24px));
        pointer-events:auto;
        user-select:none;
        touch-action:none;
        opacity:1;
        transition:opacity .2s ease, transform .2s ease;
      }
      #stitch-global-pet[data-dock="left"]{
        flex-direction:row-reverse;
      }
      #stitch-global-pet[data-dock="left"] .stitch-global-pet-bubble{
        border-radius:18px 18px 6px 18px;
      }
      #stitch-global-pet[data-dock="right"] .stitch-global-pet-bubble::before,
      #stitch-global-pet[data-dock="left"] .stitch-global-pet-bubble::before{
        content:'';
        position:absolute;
        bottom:18px;
        width:16px;
        height:16px;
        background:linear-gradient(135deg, rgba(26,31,42,.94), rgba(13,16,22,.90));
        border-left:1px solid rgba(212,163,115,.14);
        border-bottom:1px solid rgba(212,163,115,.14);
        transform:rotate(45deg);
        pointer-events:none;
        opacity:.96;
        z-index:0;
      }
      #stitch-global-pet[data-dock="right"] .stitch-global-pet-bubble::before{
        left:-7px;
        border-radius:0 0 0 4px;
      }
      #stitch-global-pet[data-dock="left"] .stitch-global-pet-bubble::before{
        right:-7px;
        border-radius:0 4px 0 0;
      }
      #stitch-global-pet[data-hidden="1"]{
        opacity:0;
        pointer-events:none;
        transform:translateY(10px) scale(.98);
      }
      #stitch-global-pet[data-collapsed="1"] .stitch-global-pet-bubble{
        display:none;
      }
      #stitch-global-pet[data-mood="helping"] .stitch-global-pet-core{
        filter:saturate(1.05) brightness(1.03);
      }
      #stitch-global-pet[data-mood="thinking"] .stitch-global-pet-core{
        filter:hue-rotate(6deg) saturate(.98) brightness(.98);
      }
      #stitch-global-pet[data-mood="focused"] .stitch-global-pet-core{
        filter:contrast(1.02) saturate(1.02);
      }
      #stitch-global-pet[data-mood="resting"] .stitch-global-pet-core{
        filter:saturate(.92) brightness(.97);
      }
      .stitch-global-pet-avatar{
        position:relative;
        width:64px;
        height:64px;
        flex:none;
        border:none;
        border-radius:22px;
        padding:0;
        cursor:grab;
        background:linear-gradient(180deg, rgba(255,255,255,.16), rgba(255,255,255,.04));
        box-shadow:0 18px 40px rgba(0,0,0,.32), 0 0 0 1px rgba(212,163,115,.20) inset;
        backdrop-filter:blur(18px) saturate(140%);
        -webkit-backdrop-filter:blur(18px) saturate(140%);
        animation:stitch-pet-bob 5.6s ease-in-out infinite;
      }
      .stitch-global-pet-avatar:active{ cursor:grabbing; }
      .stitch-global-pet-core{
        position:absolute;
        inset:10px;
        border-radius:20px 20px 18px 18px / 18px 18px 22px 22px;
        background:
          radial-gradient(circle at 30% 26%, rgba(255,255,255,.42) 0 10%, rgba(255,255,255,0) 11%),
          linear-gradient(180deg, rgba(212,163,115,.95), rgba(145,94,52,.92));
        box-shadow:inset 0 1px 0 rgba(255,255,255,.35), inset 0 -8px 20px rgba(0,0,0,.18);
      }
      .stitch-global-pet-core::after{
        content:'';
        position:absolute;
        left:50%;
        bottom:9px;
        width:18px;
        height:8px;
        margin-left:-9px;
        border-radius:0 0 18px 18px;
        border-bottom:2px solid rgba(10,12,16,.34);
        opacity:.9;
      }
      .stitch-global-pet-eye{
        position:absolute;
        top:28px;
        width:7px;
        height:7px;
        border-radius:50%;
        background:#0a0c10;
        box-shadow:0 0 0 2px rgba(255,255,255,.12);
        animation:stitch-pet-blink 6.2s infinite;
        transform-origin:center center;
      }
      .stitch-global-pet-eye.left{ left:22px; }
      .stitch-global-pet-eye.right{ right:22px; }
      .stitch-global-pet-mouth{
        position:absolute;
        left:50%;
        top:38px;
        width:12px;
        height:7px;
        margin-left:-6px;
        border-bottom:2px solid rgba(10,12,16,.82);
        border-radius:0 0 12px 12px;
      }
      .stitch-global-pet-ring{
        position:absolute;
        inset:-8px;
        border-radius:28px;
        background:radial-gradient(circle, rgba(212,163,115,.22) 0%, rgba(212,163,115,0) 65%);
        filter:blur(2px);
        z-index:-1;
        animation:stitch-pet-pulse 4.8s ease-in-out infinite;
      }
      @keyframes stitch-pet-pulse{
        0%,100%{ transform:scale(.92); opacity:.6; }
        50%{ transform:scale(1.08); opacity:1; }
      }
      @keyframes stitch-pet-bob{
        0%,100%{ transform:translateY(0px); }
        50%{ transform:translateY(-4px); }
      }
      @keyframes stitch-pet-blink{
        0%, 4%, 100%{ transform:scaleY(1); }
        2%{ transform:scaleY(.16); }
      }
      .stitch-global-pet-bubble{
        min-width:min(260px, calc(100vw - 112px));
        max-width:min(320px, calc(100vw - 112px));
        padding:13px 14px 12px;
        border-radius:20px 20px 20px 8px;
        background:
          linear-gradient(180deg, rgba(26,31,42,.94), rgba(13,16,22,.90)),
          radial-gradient(120px 80px at 20% 0%, rgba(212,163,115,.10), rgba(212,163,115,0) 70%);
        border:1px solid rgba(212,163,115,.24);
        box-shadow:
          0 22px 50px rgba(0,0,0,.38),
          0 0 0 1px rgba(255,255,255,.04) inset,
          0 0 24px rgba(212,163,115,.08);
        backdrop-filter:blur(22px) saturate(150%);
        -webkit-backdrop-filter:blur(22px) saturate(150%);
        animation:stitch-pet-bubble-drift 6s ease-in-out infinite;
        position:relative;
        overflow:hidden;
      }
      .stitch-global-pet-bubble[data-loading="1"]{
        box-shadow:
          0 22px 50px rgba(0,0,0,.38),
          0 0 0 1px rgba(212,163,115,.16) inset,
          0 0 0 1px rgba(212,163,115,.12),
          0 0 24px rgba(212,163,115,.12);
      }
      @keyframes stitch-pet-bubble-drift{
        0%,100%{ transform:translateY(0px); }
        50%{ transform:translateY(-2px); }
      }
      .stitch-global-pet-bubble::before{
        content:'';
        position:absolute;
        inset:0;
        pointer-events:none;
        background:
          linear-gradient(135deg, rgba(255,255,255,.13), rgba(255,255,255,0) 42%),
          linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,0) 22%);
        opacity:.8;
      }
      .stitch-global-pet-bubble::after{
        content:'';
        position:absolute;
        left:0;
        top:0;
        width:100%;
        height:3px;
        background:linear-gradient(90deg, rgba(212,163,115,.0), rgba(212,163,115,.55), rgba(9,179,186,.36), rgba(212,163,115,.0));
        opacity:.85;
      }
      .stitch-global-pet-head{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        margin-bottom:10px;
        padding-bottom:9px;
        border-bottom:1px solid rgba(255,255,255,.08);
      }
      .stitch-global-pet-title{
        display:flex;
        flex-direction:column;
        gap:4px;
        min-width:0;
      }
      .stitch-global-pet-name{
        font-size:13px;
        font-weight:700;
        letter-spacing:.02em;
        color:#f8fafc;
      }
      .stitch-global-pet-meta{
        display:inline-flex;
        align-self:flex-start;
        align-items:center;
        gap:6px;
        font-size:11px;
        line-height:1;
        color:rgba(226,232,240,.88);
        background:rgba(255,255,255,.06);
        border:1px solid rgba(255,255,255,.08);
        border-radius:999px;
        padding:5px 8px;
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
      }
      .stitch-global-pet-meta::before{
        content:'';
        width:6px;
        height:6px;
        border-radius:50%;
        background:rgba(212,163,115,.95);
        box-shadow:0 0 0 3px rgba(212,163,115,.15);
        flex:none;
      }
      .stitch-global-pet-close,
      .stitch-global-pet-refresh,
      .stitch-global-pet-open{
        border:none;
        min-height:30px;
        height:30px;
        padding:0 12px;
        border-radius:999px;
        background:rgba(255,255,255,.07);
        color:#e2e8f0;
        font-size:12px;
        font-weight:600;
        cursor:pointer;
        transition:transform .16s ease, background .16s ease, box-shadow .16s ease, color .16s ease;
      }
      .stitch-global-pet-close{
        background:rgba(255,255,255,.05);
      }
      .stitch-global-pet-message{
        margin:0;
        padding:2px 0 1px;
        font-size:12.5px;
        line-height:1.7;
        color:#edf2f7;
        display:-webkit-box;
        -webkit-line-clamp:4;
        -webkit-box-orient:vertical;
        overflow:hidden;
        min-height:4.4em;
        text-shadow:0 1px 0 rgba(0,0,0,.18);
      }
      .stitch-global-pet-actions{
        display:flex;
        gap:8px;
        margin-top:12px;
        flex-wrap:wrap;
      }
      .stitch-global-pet-actions button{
        flex:1 1 auto;
        min-height:32px;
        padding:.42rem .8rem;
        border:none;
        border-radius:999px;
        background:linear-gradient(180deg, rgba(212,163,115,.28), rgba(212,163,115,.16));
        color:#fff8ef;
        font-size:12px;
        font-weight:700;
        cursor:pointer;
        box-shadow:0 10px 18px rgba(0,0,0,.16), 0 0 0 1px rgba(255,255,255,.05) inset;
        transition:transform .16s ease, filter .16s ease, box-shadow .16s ease;
      }
      .stitch-global-pet-actions button[data-action="open"]{
        background:linear-gradient(180deg, rgba(9,179,186,.24), rgba(9,179,186,.12));
      }
      .stitch-global-pet-bubble > *{
        position:relative;
        z-index:1;
      }
      .stitch-global-pet-close:hover,
      .stitch-global-pet-refresh:hover,
      .stitch-global-pet-open:hover,
      .stitch-global-pet-actions button:hover{
        filter:brightness(1.06);
        transform:translateY(-1px);
      }
      .stitch-global-pet-actions button:active,
      .stitch-global-pet-close:active,
      .stitch-global-pet-refresh:active,
      .stitch-global-pet-open:active{
        transform:translateY(0px) scale(.99);
        filter:brightness(.98);
      }
    `;
    document.head.appendChild(style);

    const applyMaterialTags = () => {
      const candidates = document.querySelectorAll('div,section,main,aside,footer,header');
      for (const el of candidates) {
        if (!el || !el.className) continue;
        const tag = (el.tagName || '').toLowerCase();
        if (tag === 'button' || tag === 'input' || tag === 'select' || tag === 'textarea') continue;
        const cls = String(el.className || '');
        const hasRounded = cls.includes('rounded');
        const hasBorder = cls.includes('border');
        const hasSurface = cls.includes('bg-surface') || cls.includes('bg-background-dark') || cls.includes('bg-background-light') || cls.includes('bg-surface-dark') || cls.includes('bg-darkSurface');
        const hasCardHint = cls.includes('card-gradient') || cls.includes('ant-table-wrapper') || cls.includes('table') || cls.includes('rounded-xl') || cls.includes('rounded-2xl');
        if (!(hasRounded && (hasBorder || hasSurface || hasCardHint))) continue;
        if (el === document.body) continue;
        const text = (el.textContent || '').trim();
        const looksEmpty = !text || text.length < 6;
        if (looksEmpty && !el.querySelector('table') && !el.querySelector('form')) continue;
        el.setAttribute('data-stitch-glass', '1');
        // Elevation: 2 (deep cards) / 1 (mid cards) / 0 (light glass)
        const level = cls.includes('rounded-2xl') ? '2' : cls.includes('rounded-xl') ? '1' : '0';
        el.setAttribute('data-stitch-glass-level', level);
      }

      // Brushed titanium: top bars and card title strips
      document.querySelectorAll('header').forEach((h) => h.setAttribute('data-stitch-metal', '1'));
      document.querySelectorAll('div,section').forEach((el) => {
        const cls = String(el.className || '');
        const isSeam = cls.includes('border-b') || cls.includes('pb-') || cls.includes('pt-');
        if (!isSeam) return;
        const titleChild = Array.from(el.children || []).find((c) => {
          const t = (c.tagName || '').toLowerCase();
          return t === 'h1' || t === 'h2' || t === 'h3' || t === 'h4';
        });
        if (titleChild) el.setAttribute('data-stitch-metal', '1');
      });

      const actionKeywords = ['导出数据报告', '导出', '发布', '保存', '开始', '生成', '提交'];
      document.querySelectorAll('button').forEach((btn) => {
        const txt = (btn.textContent || '').trim();
        const cls = String(btn.className || '');
        if (cls.includes('bg-primary') || cls.includes('text-primary') || actionKeywords.some((k) => txt.includes(k))) {
          btn.setAttribute('data-stitch-anodized', '1');
        }
      });

      document.querySelectorAll('footer, nav, div').forEach((el) => {
        const tag = (el.tagName || '').toLowerCase();
        const cls = String(el.className || '');
        const isRubber =
          tag === 'footer' ||
          (cls.includes('fixed') && cls.includes('bottom')) ||
          cls.includes('bottom-0');
        if (isRubber) el.setAttribute('data-stitch-rubber', '1');
      });

      document.querySelectorAll('[data-stitch-alertpatch="1"]').forEach((el) => {
        el.setAttribute('data-stitch-alertpatch', '1');
      });
    };

    const bindButtonRipple = () => {
      const findClosestRubber = (start) => {
        let cur = start;
        for (let i = 0; i < 8 && cur; i++) {
          if (cur.getAttribute && cur.getAttribute('data-stitch-rubber') === '1') return cur;
          cur = cur.parentElement;
        }
        return null;
      };

      document.querySelectorAll('[data-stitch-anodized="1"]').forEach((btn) => {
        if (btn.getAttribute('data-stitch-ripple-bind') === '1') return;
        btn.setAttribute('data-stitch-ripple-bind', '1');
        btn.addEventListener('pointerdown', (e) => {
          const rect = btn.getBoundingClientRect();
          const dot = document.createElement('span');
          dot.className = 'stitch-ripple';
          dot.style.left = `${e.clientX - rect.left}px`;
          dot.style.top = `${e.clientY - rect.top}px`;
          dot.style.width = '18px';
          dot.style.height = '18px';
          btn.appendChild(dot);
          setTimeout(() => dot.remove(), 620);
        });

        // Metal button hover -> elastic rubber border deformation
        let hotRubber = null;
        btn.addEventListener('pointerenter', () => {
          hotRubber = findClosestRubber(btn);
          if (hotRubber) hotRubber.classList.add('stitch-rubber-hot');
        });
        btn.addEventListener('pointerleave', () => {
          if (hotRubber) hotRubber.classList.remove('stitch-rubber-hot');
          hotRubber = null;
        });
      });
    };

    const bindScrollFriction = () => {
      const update = () => {
        const y = window.scrollY || document.documentElement.scrollTop || 0;
        // +/-0.5px subtle friction mismatch between metal and glass
        const shift = Math.sin(y / 140) * 0.5;
        document.documentElement.style.setProperty('--stitch-scroll-friction', `${shift.toFixed(3)}px`);
      };
      update();
      window.addEventListener('scroll', update, { passive: true });
    };

    const initGlobalPet = () => {
      if (location.pathname.includes('/_assistant/')) return;
      if (document.getElementById('stitch-global-pet')) return;

      const STORAGE_KEY = 'stitch_global_pet_state';
      const ADVICE_CACHE_KEY = 'stitch_global_pet_advice_cache';
      const petState = {
        xRatio: 0.82,
        yRatio: 0.74,
        collapsed: false,
        hidden: false,
        lastPageKey: '',
      };
      let moveState = null;
      let dragMoved = false;
      let ignoreNextClick = false;
      let adviceRequestSeq = 0;
      let collapseTimer = null;
      let refreshTimer = null;
      let pageObserver = null;
      let titleObserver = null;

      const normalizeNumber = (value, fallback) => {
        const num = Number(value);
        return Number.isFinite(num) ? num : fallback;
      };

      const safeParse = (value, fallback) => {
        try {
          const parsed = JSON.parse(value || 'null');
          return parsed && typeof parsed === 'object' ? parsed : fallback;
        } catch {
          return fallback;
        }
      };

      const readStoredPetState = () => {
        const stored = safeParse(localStorage.getItem(STORAGE_KEY), {});
        return {
          xRatio: normalizeNumber(stored.xRatio, petState.xRatio),
          yRatio: normalizeNumber(stored.yRatio, petState.yRatio),
          collapsed: !!stored.collapsed,
          hidden: !!stored.hidden,
          lastPageKey: String(stored.lastPageKey || ''),
        };
      };

      const writeStoredPetState = (nextState) => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      };

      const readAdviceCache = () => safeParse(localStorage.getItem(ADVICE_CACHE_KEY), {});

      const writeAdviceCache = (cache) => {
        localStorage.setItem(ADVICE_CACHE_KEY, JSON.stringify(cache));
      };

      const getPageKey = () => `${location.pathname || '/'}${location.hash || ''}`;

      const getPageLabel = () => {
        const path = String(location.pathname || '');
        const title = (document.title || '').trim();
        const heading = (document.querySelector('h1, h2')?.textContent || '').trim();
        const routeMatch = path.match(/\/_([0-9]+|assistant)\//i);
        const route = routeMatch?.[1] || '';
        const routeLabels = {
          '1': '工作台',
          '2': '内容生成',
          '3': '结果页',
          '4': '配置页',
          '5': '趋势页',
          '6': '看板',
          '7': '预览页',
          '8': '任务档案',
          '9': '收藏夹',
          '10': '通知中心',
          '11': '系统页',
          '12': '编辑页',
          '13': '分析页',
          '14': '执行页',
          assistant: 'AI 助手',
        };
        return heading || routeLabels[route] || title || '当前页面';
      };

      const getLocalAdvice = () => {
        const title = getPageLabel();
        const lowered = `${location.pathname} ${location.hash} ${title}`.toLowerCase();
        if (lowered.includes('assistant')) return '你可以直接问我问题，或者上传图片让我帮你看。';
        if (lowered.includes('favorites') || lowered.includes('_9')) return '先把高价值内容收藏起来，再回头做复用。';
        if (lowered.includes('archive') || lowered.includes('_8')) return '优先查看最近生成的任务，找到可复用的输入结构。';
        if (lowered.includes('result') || lowered.includes('_3')) return '把点击高、转化高的版本留下来，下一轮就沿着这个方向优化。';
        if (lowered.includes('workbench') || lowered.includes('_1')) return '先补齐商家、商品和目标平台，生成会更稳。';
        if (lowered.includes('settings') || lowered.includes('_4')) return '配置类页面优先检查模型供应商和全局语言是否一致。';
        return `这里是「${title}」：先看最重要的操作区，再决定下一步。`;
      };

      const getPetMood = () => {
        const lowered = `${location.pathname} ${location.hash} ${getPageLabel()}`.toLowerCase();
        if (lowered.includes('assistant')) return 'helping';
        if (lowered.includes('settings') || lowered.includes('_4')) return 'focused';
        if (lowered.includes('archive') || lowered.includes('_8') || lowered.includes('result') || lowered.includes('_3')) return 'thinking';
        return 'resting';
      };

      const compactText = (text) => String(text || '')
        .replace(/\s+/g, ' ')
        .replace(/^[\s\-•\d.、]+/g, '')
        .replace(/\s+$/g, '')
        .slice(0, 220);

      const petRoot = document.createElement('div');
      petRoot.id = 'stitch-global-pet';
      petRoot.setAttribute('aria-label', '小E 全局桌宠');
      petRoot.innerHTML = `
        <div class="stitch-global-pet-ring" aria-hidden="true"></div>
        <button type="button" class="stitch-global-pet-avatar" data-role="drag-handle" aria-label="拖动小E">
          <span class="stitch-global-pet-core" aria-hidden="true"></span>
          <span class="stitch-global-pet-eye left" aria-hidden="true"></span>
          <span class="stitch-global-pet-eye right" aria-hidden="true"></span>
          <span class="stitch-global-pet-mouth" aria-hidden="true"></span>
        </button>
        <div class="stitch-global-pet-bubble" data-role="bubble">
          <div class="stitch-global-pet-head">
            <div class="stitch-global-pet-title">
              <div class="stitch-global-pet-name">小E · 全局桌宠</div>
              <div class="stitch-global-pet-meta" data-role="meta">正在观察当前页面</div>
            </div>
            <button type="button" class="stitch-global-pet-close" data-action="collapse">收起</button>
          </div>
          <p class="stitch-global-pet-message" data-role="message">我会跟着页面出现，也会记住你把我放在哪。</p>
          <div class="stitch-global-pet-actions">
            <button type="button" data-action="refresh">给我建议</button>
            <button type="button" data-action="open">打开小E</button>
          </div>
        </div>
      `;
      document.body.appendChild(petRoot);

      const avatar = petRoot.querySelector('[data-role="drag-handle"]');
      const bubble = petRoot.querySelector('[data-role="bubble"]');
      const messageEl = petRoot.querySelector('[data-role="message"]');
      const metaEl = petRoot.querySelector('[data-role="meta"]');

      const updatePosition = (state = readStoredPetState()) => {
        const rect = petRoot.getBoundingClientRect();
        const maxX = Math.max(8, window.innerWidth - rect.width - 8);
        const maxY = Math.max(8, window.innerHeight - rect.height - 8);
        const x = Math.round(Math.max(8, Math.min(maxX, state.xRatio * maxX)));
        const y = Math.round(Math.max(8, Math.min(maxY, state.yRatio * maxY)));
        petRoot.style.transform = `translate(${x}px, ${y}px)`;
        petRoot.dataset.dock = x > window.innerWidth / 2 ? 'left' : 'right';
        petRoot.dataset.collapsed = state.collapsed ? '1' : '0';
        petRoot.dataset.hidden = state.hidden ? '1' : '0';
        petRoot.dataset.mood = state.collapsed ? 'resting' : getPetMood();
        return { x, y, maxX, maxY };
      };

      const persistState = (patch = {}) => {
        Object.assign(petState, readStoredPetState(), patch);
        writeStoredPetState(petState);
        updatePosition(petState);
      };

      const setCollapsed = (collapsed) => {
        persistState({ collapsed });
        petRoot.dataset.mood = collapsed ? 'resting' : getPetMood();
      };

      const setHidden = (hidden) => {
        persistState({ hidden });
      };

      const scheduleAutoCollapse = () => {
        clearTimeout(collapseTimer);
        if (petState.collapsed || petState.hidden) return;
        collapseTimer = setTimeout(() => {
          setCollapsed(true);
        }, 12000);
      };

      const renderAdvice = (text, source = '本地建议') => {
        const output = compactText(text) || getLocalAdvice();
        messageEl.textContent = output;
        metaEl.textContent = `${source} · ${getPageLabel()}`;
        petRoot.dataset.mood = getPetMood();
      };

      const refreshAdvice = async (force = false) => {
        const pageKey = getPageKey();
        petRoot.dataset.mood = 'thinking';
        const cache = readAdviceCache();
        const cached = cache[pageKey];
        const freshEnough = cached && cached.updatedAt && (Date.now() - cached.updatedAt) < 10 * 60 * 1000;

        if (!force && freshEnough) {
          renderAdvice(cached.text, '缓存建议');
          return cached.text;
        }

        if (refreshTimer) clearTimeout(refreshTimer);

        const seq = ++adviceRequestSeq;
        bubble?.setAttribute('data-loading', '1');
        renderAdvice('我正在看一下当前页面，马上给你一点可执行的建议。', '准备中');

        try {
          const response = await api('/api/assistant/chat', {
            method: 'POST',
            body: {
              message: `你是全局桌宠小E。请根据当前页面给用户一条不超过40字的中文建议，必须具体、可执行、语气友好，不要分点，不要解释过程。当前页面标题：${getPageLabel()}。页面路径：${location.pathname}${location.hash || ''}。`,
              history: [],
              context: {
                source: 'global-pet',
                pageKey,
                pageTitle: getPageLabel(),
                pagePath: location.pathname,
                pageHash: location.hash || '',
                viewport: { width: window.innerWidth, height: window.innerHeight },
              },
              page: 'global-pet',
              scene: pageKey,
              petMood: '巡场建议中',
              forceRefresh: true,
            },
          });

          if (seq !== adviceRequestSeq) return null;

          const reply = compactText(response?.reply || response?.suggestions?.[0] || '');
          const finalText = reply || getLocalAdvice();
          renderAdvice(finalText, response?.model ? `AI建议 · ${response.model}` : 'AI建议');
          cache[pageKey] = { text: finalText, updatedAt: Date.now() };
          writeAdviceCache(cache);
          return finalText;
        } catch {
          if (seq !== adviceRequestSeq) return null;
          const fallback = getLocalAdvice();
          renderAdvice(fallback, '本地建议');
          cache[pageKey] = { text: fallback, updatedAt: Date.now() };
          writeAdviceCache(cache);
          return fallback;
        } finally {
          if (seq === adviceRequestSeq) {
            bubble?.removeAttribute('data-loading');
            petRoot.dataset.mood = getPetMood();
            scheduleAutoCollapse();
          }
        }
      };

      const refreshAdviceSoon = (force = false) => {
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          refreshAdvice(force);
        }, 180);
      };

      const openAssistant = () => {
        try {
          if (window.Stitch?.navigate) {
            window.Stitch.navigate('assistant');
            return;
          }
        } catch {
          // ignore
        }
        location.href = '/pages/_assistant/index.html';
      };

      const startDrag = (event) => {
        if (event.button !== undefined && event.button !== 0) return;
        const rect = petRoot.getBoundingClientRect();
        dragMoved = false;
        ignoreNextClick = false;
        moveState = {
          pointerId: event.pointerId,
          offsetX: event.clientX - rect.left,
          offsetY: event.clientY - rect.top,
          width: rect.width,
          height: rect.height,
        };
        avatar.setPointerCapture?.(event.pointerId);
        setCollapsed(false);
        clearTimeout(collapseTimer);
      };

      const moveDrag = (event) => {
        if (!moveState || moveState.pointerId !== event.pointerId) return;
        const maxX = Math.max(8, window.innerWidth - moveState.width - 8);
        const maxY = Math.max(8, window.innerHeight - moveState.height - 8);
        const x = Math.max(8, Math.min(maxX, event.clientX - moveState.offsetX));
        const y = Math.max(8, Math.min(maxY, event.clientY - moveState.offsetY));
        if (Math.abs(x - petRoot.getBoundingClientRect().left) > 3 || Math.abs(y - petRoot.getBoundingClientRect().top) > 3) {
          dragMoved = true;
        }
        petRoot.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
        petState.xRatio = maxX <= 0 ? 0 : x / maxX;
        petState.yRatio = maxY <= 0 ? 0 : y / maxY;
      };

      const endDrag = (event) => {
        if (!moveState || moveState.pointerId !== event.pointerId) return;
        const offsetX = moveState.offsetX;
        const offsetY = moveState.offsetY;
        try {
          avatar.releasePointerCapture?.(event.pointerId);
        } catch {
          // ignore
        }
        moveState = null;
        ignoreNextClick = dragMoved;
        const rect = petRoot.getBoundingClientRect();
        const maxX = Math.max(8, window.innerWidth - rect.width - 8);
        const maxY = Math.max(8, window.innerHeight - rect.height - 8);
        let snappedX = Math.max(8, Math.min(maxX, event.clientX - offsetX));
        let snappedY = Math.max(8, Math.min(maxY, event.clientY - offsetY));
        const snapThreshold = Math.min(120, Math.max(48, Math.round(window.innerWidth * 0.14)));
        if (snappedX < snapThreshold) {
          snappedX = 8;
        } else if (snappedX > maxX - snapThreshold) {
          snappedX = maxX;
        }
        petState.xRatio = maxX <= 0 ? 0 : snappedX / maxX;
        petState.yRatio = maxY <= 0 ? 0 : snappedY / maxY;
        petRoot.style.transform = `translate(${Math.round(snappedX)}px, ${Math.round(snappedY)}px)`;
        petRoot.dataset.dock = snappedX > window.innerWidth / 2 ? 'left' : 'right';
        writeStoredPetState({
          xRatio: Math.max(0, Math.min(1, petState.xRatio)),
          yRatio: Math.max(0, Math.min(1, petState.yRatio)),
          collapsed: petState.collapsed,
          hidden: petState.hidden,
          lastPageKey: getPageKey(),
        });
        dragMoved = false;
        scheduleAutoCollapse();
      };

      petRoot.querySelector('[data-action="collapse"]').addEventListener('click', () => setCollapsed(true));
      petRoot.querySelector('[data-action="refresh"]').addEventListener('click', () => {
        setCollapsed(false);
        refreshAdvice(true);
      });
      petRoot.querySelector('[data-action="open"]').addEventListener('click', openAssistant);

      avatar.addEventListener('pointerdown', startDrag);
      avatar.addEventListener('pointermove', moveDrag);
      avatar.addEventListener('pointerup', endDrag);
      avatar.addEventListener('pointercancel', endDrag);
      avatar.addEventListener('click', (event) => {
        if (ignoreNextClick) {
          ignoreNextClick = false;
          return;
        }
        if (moveState) return;
        event.preventDefault();
        setCollapsed(!petState.collapsed);
      });

      petRoot.addEventListener('mouseenter', () => {
        clearTimeout(collapseTimer);
      });
      petRoot.addEventListener('mouseleave', () => {
        scheduleAutoCollapse();
      });

      window.addEventListener('resize', () => updatePosition(readStoredPetState()));
      window.addEventListener('hashchange', () => {
        const nextPageKey = getPageKey();
        if (nextPageKey !== petState.lastPageKey) {
          petState.lastPageKey = nextPageKey;
          writeStoredPetState({
            xRatio: petState.xRatio,
            yRatio: petState.yRatio,
            collapsed: petState.collapsed,
            hidden: petState.hidden,
            lastPageKey: nextPageKey,
          });
          setCollapsed(false);
          refreshAdviceSoon(false);
        }
      });

      window.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          setCollapsed(false);
          refreshAdviceSoon(false);
        }
      });

      const observePageSignals = () => {
        if (pageObserver) pageObserver.disconnect();
        if (titleObserver) titleObserver.disconnect();

        if (window.MutationObserver) {
          pageObserver = new MutationObserver(() => {
            const nextLabel = getPageLabel();
            const currentLabel = String(metaEl.textContent || '');
            if (nextLabel && !currentLabel.includes(nextLabel)) {
              refreshAdviceSoon(false);
            }
          });
          pageObserver.observe(document.body, { childList: true, subtree: true, characterData: true });

          titleObserver = new MutationObserver(() => {
            refreshAdviceSoon(false);
          });
          const titleNode = document.querySelector('title');
          if (titleNode) {
            titleObserver.observe(titleNode, { childList: true, characterData: true, subtree: true });
          }
        }
      };

      const stored = readStoredPetState();
      petState.xRatio = stored.xRatio;
      petState.yRatio = stored.yRatio;
      petState.collapsed = stored.collapsed;
      petState.hidden = stored.hidden;
      petState.lastPageKey = stored.lastPageKey || getPageKey();
      updatePosition(petState);
      setHidden(false);

      const pageKey = getPageKey();
      const cache = readAdviceCache();
      const cached = cache[pageKey];
      if (cached?.text) {
        renderAdvice(cached.text, '缓存建议');
      } else {
        renderAdvice(getLocalAdvice(), '本地建议');
      }

      refreshTimer = setTimeout(() => {
        refreshAdvice(false);
      }, 220);

      observePageSignals();

      scheduleAutoCollapse();

      window.Stitch = window.Stitch || {};
      window.Stitch.pet = {
        refresh: () => refreshAdvice(true),
        speak: (text, source = '手动呼唤') => renderAdvice(text, source),
        collapse: () => setCollapsed(true),
        expand: () => setCollapsed(false),
        hide: () => setHidden(true),
        show: () => setHidden(false),
      };
    };

    requestAnimationFrame(() => {
      applyMaterialTags();
      bindButtonRipple();
      bindScrollFriction();
      initGlobalPet();
    });
    setTimeout(() => {
      applyMaterialTags();
      bindButtonRipple();
      initGlobalPet();
    }, 500);
  }

  function getToken() {
    // 同时检查两个可能的 token 存储键
    return localStorage.getItem('stitch_token') || localStorage.getItem('auth_token') || '';
  }

  function emitAuthChange(user = null) {
    const detail = { token: getToken(), user };
    try {
      window.dispatchEvent(new CustomEvent('stitch:auth-change', { detail }));
    } catch {
      // ignore
    }
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'AUTH_CHANGE', ...detail }, '*');
      }
    } catch {
      // ignore cross-context errors
    }
  }

  async function syncCurrentUserFromServer() {
    if (!getToken()) {
      emitAuthChange(null);
      return null;
    }

    try {
      const res = await api('/api/me');
      const user = res?.user || null;
      emitAuthChange(user);
      return user;
    } catch {
      emitAuthChange(null);
      return null;
    }
  }

  async function api(path, { method = 'GET', body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      cache: 'no-store',
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    if (!res.ok) {
      const code = json?.error || `HTTP_${res.status}`;
      const language = document.documentElement.getAttribute('data-stitch-language') || localStorage.getItem('stitch_global_language') || 'zh-CN';
      const errorMap = {
        'zh-CN': {
          UNAUTHENTICATED: '未认证，请先登录',
          MISSING_CODE: '缺少授权码',
          OAUTH_FAILED: '第三方授权失败',
          VALIDATION: '请求参数校验失败',
          USER_EXISTS: '用户已存在',
          INVALID_CREDENTIALS: '账号或密码错误',
          NOT_FOUND: '未找到对应资源',
          BASE_VERSION_NOT_FOUND: '未找到基线版本',
          NO_DRAFT: '未找到草稿版本',
        },
        'en-US': {
          UNAUTHENTICATED: 'Unauthenticated. Please sign in first.',
          MISSING_CODE: 'Missing authorization code.',
          OAUTH_FAILED: 'Third-party authorization failed.',
          VALIDATION: 'Request validation failed.',
          USER_EXISTS: 'User already exists.',
          INVALID_CREDENTIALS: 'Invalid username or password.',
          NOT_FOUND: 'Requested resource was not found.',
          BASE_VERSION_NOT_FOUND: 'Base version not found.',
          NO_DRAFT: 'Draft version not found.',
        },
        'ja-JP': {
          UNAUTHENTICATED: '未認証です。先にログインしてください。',
          MISSING_CODE: '認可コードがありません。',
          OAUTH_FAILED: '外部認証に失敗しました。',
          VALIDATION: 'リクエスト検証に失敗しました。',
          USER_EXISTS: 'ユーザーは既に存在します。',
          INVALID_CREDENTIALS: 'アカウントまたはパスワードが正しくありません。',
          NOT_FOUND: '対象リソースが見つかりません。',
          BASE_VERSION_NOT_FOUND: 'ベースバージョンが見つかりません。',
          NO_DRAFT: 'ドラフトが見つかりません。',
        },
      };
      const translated = errorMap[language]?.[code] || errorMap['zh-CN'][code] || code;
      const err = new Error(translated);
      err.status = res.status;
      err.payload = json;
      throw err;
    }
    return json;
  }

  function toast(message, type = 'info') {
    const language = normalizeLanguage(document.documentElement.getAttribute('data-stitch-language') || localStorage.getItem('stitch_global_language') || DEFAULT_LANGUAGE);
    let localizedMessage = translateValue(String(message || ''), language);
    if (language === 'en-US') {
      localizedMessage = localizedMessage
        .replace(/已生成\s*(\d+)\s*个平台版本/g, 'Generated $1 platform versions')
        .replace(/第(\d+)行，第(\d+)列/g, 'Line $1, Col $2');
    }
    if (language === 'ja-JP') {
      localizedMessage = localizedMessage
        .replace(/已生成\s*(\d+)\s*个平台版本/g, '$1件のプラットフォーム版を生成しました')
        .replace(/第(\d+)行，第(\d+)列/g, '$1行 $2列');
    }

    const el = document.createElement('div');
    el.textContent = localizedMessage;
    el.style.position = 'fixed';
    el.style.right = '16px';
    el.style.bottom = '16px';
    el.style.zIndex = '99999';
    el.style.padding = '10px 12px';
    el.style.borderRadius = '10px';
    el.style.fontSize = '12px';
    el.style.maxWidth = '60vw';
    el.style.border = '1px solid rgba(148,163,184,.25)';
    el.style.backdropFilter = 'blur(10px)';
    el.style.background =
      type === 'error'
        ? 'rgba(239,68,68,.18)'
        : type === 'success'
          ? 'rgba(16,185,129,.18)'
          : 'rgba(15,23,42,.78)';
    el.style.color = '#e2e8f0';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  const CHINESE_REPLACEMENTS = [
    ['System Settings', '系统设置'],
    ['System Ready', '系统就绪'],
    ['Dashboard', '仪表板'],
    ['Merchant Management', '商户管理'],
    ['Merchant Snapshot', '商户快照'],
    ['Overview', '概览'],
    ['Admin', '管理员'],
    ['All Rights Reserved.', '保留所有权利。'],
    ['Identity Auth Services', '身份认证服务'],
    ['Prompt 模板实验室', '提示词模板实验室'],
    ['Prompt 编辑器', '提示词编辑器'],
    ['Prompt Template Lab', '提示词模板实验室'],
    ['Prompt Lab', '提示词实验室'],
    ['AI 内容生成中心', '智能内容生成中心'],
    ['AI内容工厂', '智能内容工厂'],
    ['AI 内容生成工厂', '智能内容生成工厂'],
    ['AI Content Hub Pro', '智能内容中心专业版'],
    ['AI 转化效率', '智能转化效率'],
    ['AI技术趋势', '智能技术趋势'],
    ['AI 实验室', '智能实验室'],
    ['AI Content Generation Hub', '智能内容生成中心'],
    ['Behavioral Analytics Dashboard', '行为分析仪表板'],
    ['Advanced Data Insights Engine', '高级数据洞察引擎'],
    ['VISUALIZATION DATA', '可视化数据'],
    ['Real-time Logs', '实时日志'],
    ['live_stream.log', '实时日志流'],
    ['Search-Agent', '检索智能体'],
    ['Analyst-Agent', '分析智能体'],
    ['Writer-Agent', '写作智能体'],
    ['模型供应商 (LLM)', '模型供应商'],
    ['模型供应商（LLM）', '模型供应商'],
    ['全局语言 (Language)', '全局语言'],
    ['全局语言（Language）', '全局语言'],
    ['简体中文 (zh-CN)', '简体中文'],
    ['简体中文（zh-CN）', '简体中文'],
    ['English (en-US)', 'English'],
    ['English（en-US）', 'English'],
    ['日本語 (ja-JP)', '日本語'],
    ['日本語（ja-JP）', '日本語'],
    [/模型供应商(?![（(]大模型[)）])/g, '模型供应商（大模型）'],
    [/全局语言(?![（(]语言[)）])/g, '全局语言（语言）'],
    ['最大并行并发数 (Max Concurrency)', '最大并发数'],
    ['工作流超市缓存时长 (Minutes)', '工作流缓存时长（分钟）'],
    ['节点超时策略 (Node Timeout Policy)', '节点超时策略'],
    ['HTTP Request', '网络请求'],
    ['LLM Processing', '大模型处理'],
    ['A/B 测试对比 (Diff View)', '双版本测试对比（差异视图）'],
    ['A/B 对比完成（已生成 Diff）', '双版本对比完成（已生成差异）'],
    ['A/B 对比失败：请确认已登录且后端可用', '双版本对比失败：请确认已登录且后端可用'],
    ['开始运行并发对比测试', '开始运行双版本并发对比测试'],
    ['A/B', '双版本'],
    ['Diff View', '差异视图'],
    ['Diff', '差异'],
    ['(当前) vs', '（当前）对比'],
    ['Loaded:', '已加载：'],
    ['Ready', '就绪'],
    ['COMPLETED', '已完成'],
    ['Role:', '角色：'],
    ['Context:', '背景：'],
    ['Task:', '任务：'],
    ['Input:', '输入：'],
    ['Output Format:', '输出格式：'],
    ['Input Prompt', '输入提示词'],
    ['Output Response', '输出结果'],
    ['Xiaohongshu Preview', '小红书预览'],
    ['Moments Preview', '朋友圈预览'],
    ['Preview', '预览'],
    ['Video Script (Shorts)', '短视频脚本'],
    ['Processing next batch...', '正在处理下一批内容...'],
    ['OpenAI (GPT-4)', '开放智能（四代模型）'],
    ['Anthropic (Claude)', '拟人智能（克劳德）'],
    ['GPT-4o', '通用模型四代'],
    ['Claude 3.5 Sonnet', '克劳德3.5模型'],
    ['DeepSeek V3', '深度求索V3'],
    ['Token', '词元'],
    ['Tokens', '词元'],
    ['demo 账号', '演示账号'],
    ['demo', '演示'],
    ['API', '接口'],
    ['URL', '链接'],
    ['CSV', '表格文件'],
    ['JSON', '结构化数据'],
    ['PRD', '产品需求文档'],
    ['KOC', '关键意见消费者'],
    ['VIP', '高级会员'],
    ['UI', '界面'],
    ['Web', '网页'],
    ['OS', '系统'],
    ['beta', '测试版'],
    ['UTF-8', '统一编码'],
    ['Line ', '第'],
    [', Col ', '行，第'],
    ['User Story', '用户故事'],
    ['Draft', '草稿'],
    ['INFO', '信息'],
    ['WARN', '警告'],
    ['SUCCESS', '成功'],
    ['FAILED', '失败'],
    ['System Stable', '系统稳定'],
    ['NEW', '新'],
    ['Design', '设计'],
    ['Tech', '技术'],
    ['Business', '商业'],
    ['Note', '备注']
  ];

  let ENGLISH_TO_CHINESE_REPLACEMENTS = null;

  function getEnglishToChineseReplacements() {
    if (ENGLISH_TO_CHINESE_REPLACEMENTS) return ENGLISH_TO_CHINESE_REPLACEMENTS;

    const replacements = new Map();
    const addReplacement = (from, to) => {
      if (!from || !to || replacements.has(from)) return;
      replacements.set(from, to);
    };

    CHINESE_REPLACEMENTS.forEach(([from, to]) => addReplacement(from, to));
    Object.entries(TRANSLATIONS).forEach(([source, targets]) => {
      const english = targets['en-US'];
      if (english && english !== source) addReplacement(english, source);
    });

    ENGLISH_TO_CHINESE_REPLACEMENTS = Array.from(replacements.entries());
    return ENGLISH_TO_CHINESE_REPLACEMENTS;
  }

  const CHINESE_REGEX_REPLACEMENTS = [
    [/\b(\d+)m\s*(\d+)s\b/g, '$1分$2秒'],
    [/\b(\d+(?:\.\d+)?)s\b/g, '$1秒'],
    [/~(\d+(?:\.\d+)?)k\b/gi, '~$1千'],
    [/\b(\d+)h\b/gi, '$1小时'],
    [/\bV(\d+\.\d+\.\d+)\b/g, '版本$1'],
    [/Line\s*(\d+)\s*,\s*Col\s*(\d+)/g, '第$1行，第$2列'],
    [/\s*[（(][A-Za-z0-9][A-Za-z0-9 .\/&+-]*[)）]/g, ''],
    [/共找到\s*(\d+)\s*个商家记录/g, 'Found $1 merchant records'],
    [/显示第\s*(\d+)\s*到\s*(\d+)\s*条，\s*共\s*(\d+)\s*条/g, 'Showing $1 to $2, $3 items'],
    [/(\d+)\s*类/g, '$1 categories'],
    [/库存:\s*(\d+)\s*\/\s*概率:\s*(\d+)%/g, 'Stock: $1 / Probability: $2%'],
    [/最近更新：/g, 'Last updated: '],
    [/共找到/g, 'Found'],
    [/个商家记录/g, 'merchant records']
  ];

  function clearMaterialIcons() {
    // Preserve the icon glyph text so Material Symbols continue to render.
  }

  function applyReplacements(text, replacements) {
    return replacements.reduce((value, [from, to]) => {
      if (typeof from === 'string') {
        return value.includes(from) ? value.split(from).join(to) : value;
      }
      return value.replace(from, to);
    }, text);
  }

  const ICON_BUTTON_ACTION_LABELS = {
    back: '返回',
    share: '分享',
    export: '导出',
    like: '收藏',
    copy: '复制',
    edit: '编辑',
    refresh: '刷新',
    search: '搜索',
    settings: '系统设置',
    notifications: '通知中心',
    'platform-fullscreen': '完整预览',
    'video-fullscreen': '全屏查看',
    'feedback-up': '有用',
    'feedback-down': '改进',
    'view-details': '查看详情',
    'view-all': '查看全部',
  };

  const ICON_BUTTON_ICON_LABELS = {
    arrow_back: '返回',
    arrow_forward: '下一页',
    notifications: '通知中心',
    settings: '系统设置',
    share: '分享',
    ios_share: '分享',
    download: '导出',
    favorite: '收藏',
    content_copy: '复制',
    edit: '编辑',
    edit_note: '编辑',
    open_in_full: '完整预览',
    fullscreen: '全屏查看',
    refresh: '刷新',
    search: '搜索',
    more_horiz: '更多',
    visibility: '查看',
    close: '关闭',
    thumb_up: '有用',
    thumb_down: '改进',
    cloud_upload: '上传',
    dashboard: '仪表板',
    insights: '概览',
    analytics: '分析',
    group: '用户',
    person_search: '搜索用户',
    auto_awesome: '智能生成',
    database: '收藏夹',
    tune: '配置',
    route: '流程',
    settings_input_component: '配置',
    view_object_track: '查看',
  };

  const ICON_BUTTON_TITLE_LABELS = {
    wechat: '微信',
    'wechat pay': '微信',
    github: 'GitHub',
    'qq邮箱': 'QQ邮箱',
    'qq mail': 'QQ邮箱',
    'notification center': '通知中心',
    'system settings': '系统设置',
    'full screen': '全屏查看',
    'open in full': '完整预览',
    'share result': '分享结果',
    'export plan': '导出方案',
    'edit copy': '编辑文案',
    'view details': '查看详情',
    'add provider': '添加供应商',
  };

  function syncIconButtonLabels(language = currentLanguage) {
    document.querySelectorAll('button, [role="button"]').forEach((btn) => {
      const icon = btn.querySelector('.material-symbols-outlined');
      if (!icon) return;

      const clone = btn.cloneNode(true);
      clone.querySelectorAll('.material-symbols-outlined, .sr-only').forEach((node) => node.remove());
      const visibleText = (clone.textContent || '').trim();
      if (visibleText) return;

      const action = String(btn.getAttribute('data-action') || '').trim().toLowerCase();
      const iconName = String(icon.textContent || '').trim().toLowerCase();
      const titleKey = String(btn.getAttribute('title') || btn.getAttribute('aria-label') || '').trim().toLowerCase();

      const baseLabel = ICON_BUTTON_ACTION_LABELS[action]
        || ICON_BUTTON_TITLE_LABELS[titleKey]
        || ICON_BUTTON_ICON_LABELS[iconName]
        || '';
      if (!baseLabel) return;

      if (!btn.getAttribute('data-stitch-icon-label-original')) {
        btn.setAttribute('data-stitch-icon-label-original', baseLabel);
      }

      const original = btn.getAttribute('data-stitch-icon-label-original') || baseLabel;
      const translated = translateValue(original, language);
      btn.setAttribute('data-stitch-icon-button', '1');
      btn.setAttribute('data-stitch-icon-label', translated);
      btn.setAttribute('aria-label', translated);
      btn.setAttribute('title', translated);
    });
  }

  function navigate(page) {
    try {
      window.parent?.postMessage({ type: 'NAVIGATE', page }, '*');
    } catch {
      // ignore
    }
  }

  const LANGUAGE_STORAGE_KEY = 'stitch_global_language';
  const DEFAULT_LANGUAGE = 'zh-CN';
  const SUPPORTED_LANGUAGES = new Set(['zh-CN', 'en-US', 'ja-JP']);
  const TEXT_NODE_ORIGINALS = new WeakMap();
  const ELEMENT_ATTR_ORIGINALS = new WeakMap();
  let documentTitleOriginal = document.title || '';
  let currentLanguage = readStoredLanguage();
  let languageObserver = null;
  let languageQueued = false;
  let isApplyingLanguage = false;

  const TRANSLATIONS = {
    '\u7cfb\u7edf\u914d\u7f6e\u4e2d\u5fc3': {
      'en-US': 'System Settings Center',
      'ja-JP': '\u30b7\u30b9\u30c6\u30e0\u8a2d\u5b9a\u30bb\u30f3\u30bf\u30fc',
    },
    '返回': { 'en-US': 'Back', 'ja-JP': '戻る' },
    '分享': { 'en-US': 'Share', 'ja-JP': '共有' },
    '导出': { 'en-US': 'Export', 'ja-JP': 'エクスポート' },
    '收藏': { 'en-US': 'Favorite', 'ja-JP': 'お気に入り' },
    '复制': { 'en-US': 'Copy', 'ja-JP': 'コピー' },
    '编辑': { 'en-US': 'Edit', 'ja-JP': '編集' },
    '预览': { 'en-US': 'Preview', 'ja-JP': 'プレビュー' },
    '刷新': { 'en-US': 'Refresh', 'ja-JP': '更新' },
    '搜索': { 'en-US': 'Search', 'ja-JP': '検索' },
    '更多': { 'en-US': 'More', 'ja-JP': 'もっと見る' },
    '查看': { 'en-US': 'View', 'ja-JP': '表示' },
    '通知中心': { 'en-US': 'Notification Center', 'ja-JP': '通知センター' },
    '微信': { 'en-US': 'WeChat', 'ja-JP': 'WeChat' },
    'GitHub': { 'en-US': 'GitHub', 'ja-JP': 'GitHub' },
    'QQ邮箱': { 'en-US': 'QQ Mail', 'ja-JP': 'QQメール' },
    '完整预览': { 'en-US': 'Full Preview', 'ja-JP': 'プレビュー全体' },
    '全屏查看': { 'en-US': 'Full Screen', 'ja-JP': '全画面表示' },
    '有用': { 'en-US': 'Helpful', 'ja-JP': '役に立つ' },
    '改进': { 'en-US': 'Improve', 'ja-JP': '改善' },
    '添加供应商': { 'en-US': 'Add Provider', 'ja-JP': 'プロバイダーを追加' },
    '系统设置': { 'en-US': 'System Settings', 'ja-JP': 'システム設定' },
    '配置': { 'en-US': 'Configure', 'ja-JP': '設定' },
    '\u7ba1\u7406\u5168\u5c40\u7cfb\u7edf\u53c2\u6570\u3001\u6a21\u578b\u4f9b\u5e94\u5546\u53ca\u5de5\u4f5c\u6d41\u6267\u884c\u903b\u8f91': {
      'en-US': 'Manage global parameters, model providers, and workflow execution logic.',
      'ja-JP': '\u30b0\u30ed\u30fc\u30d0\u30eb\u8a2d\u5b9a\u3001\u30e2\u30c7\u30eb\u30d7\u30ed\u30d0\u30a4\u30c0\u30fc\u3001\u30ef\u30fc\u30af\u30d5\u30ed\u30fc\u5b9f\u884c\u30ed\u30b8\u30c3\u30af\u3092\u7ba1\u7406\u3057\u307e\u3059\u3002',
    },
    '\u901a\u7528\u8bbe\u7f6e': { 'en-US': 'General Settings', 'ja-JP': '\u4e00\u822c\u8a2d\u5b9a' },
    '\u6a21\u578b\u4f9b\u5e94\u5546': { 'en-US': 'Model Providers (LLM)', 'ja-JP': '\u30e2\u30c7\u30eb\u30d7\u30ed\u30d0\u30a4\u30c0\u30fc (LLM)' },
    '\u5de5\u4f5c\u6d41\u914d\u7f6e': { 'en-US': 'Workflow Settings', 'ja-JP': '\u30ef\u30fc\u30af\u30d5\u30ed\u30fc\u8a2d\u5b9a' },
    '\u7cfb\u7edf\u663e\u793a\u540d\u79f0': { 'en-US': 'System Display Name', 'ja-JP': '\u30b7\u30b9\u30c6\u30e0\u8868\u793a\u540d' },
    '\u5168\u5c40\u8bed\u8a00': { 'en-US': 'Global Language', 'ja-JP': '\u5168\u4f53\u8a00\u8a9e' },
    '\u7b80\u4f53\u4e2d\u6587': { 'en-US': 'Simplified Chinese (zh-CN)', 'ja-JP': '\u7c21\u4f53\u5b57\u4e2d\u56fd\u8a9e (zh-CN)' },
    'English': { 'en-US': 'English (en-US)', 'ja-JP': '\u82f1\u8a9e (en-US)' },
    '\u65e5\u672c\u8a9e': { 'en-US': 'Japanese (ja-JP)', 'ja-JP': '\u65e5\u672c\u8a9e (ja-JP)' },
    '\u4fee\u6539\u901a\u7528\u8bbe\u7f6e\u53ef\u80fd\u9700\u8981\u91cd\u65b0\u542f\u52a8\u7cfb\u7edf\u670d\u52a1\u4ee5\u751f\u6548\u3002': {
      'en-US': 'Changes to general settings may require restarting services to take effect.',
      'ja-JP': '\u4e00\u822c\u8a2d\u5b9a\u306e\u5909\u66f4\u3092\u53cd\u6620\u3059\u308b\u306b\u306f\u3001\u30b5\u30fc\u30d3\u30b9\u306e\u518d\u8d77\u52d5\u304c\u5fc5\u8981\u306a\u5834\u5408\u304c\u3042\u308a\u307e\u3059\u3002',
    },
    '\u8c03\u8bd5\u6a21\u5f0f': { 'en-US': 'Debug Mode', 'ja-JP': '\u30c7\u30d0\u30c3\u30b0\u30e2\u30fc\u30c9' },
    '\u542f\u7528\u540e\u5c06\u5728\u63a7\u5236\u53f0\u8f93\u51fa\u8be6\u7ec6\u7684\u8fd0\u884c\u65e5\u5fd7': {
      'en-US': 'When enabled, detailed runtime logs will be printed to the console.',
      'ja-JP': '\u6709\u52b9\u306b\u3059\u308b\u3068\u3001\u8a73\u7d30\u306a\u5b9f\u884c\u30ed\u30b0\u304c\u30b3\u30f3\u30bd\u30fc\u30eb\u306b\u51fa\u529b\u3055\u308c\u307e\u3059\u3002',
    },
    '\u670d\u52a1\u4f9b\u5e94\u5546\u5217\u8868': { 'en-US': 'Provider List', 'ja-JP': '\u30d7\u30ed\u30d0\u30a4\u30c0\u30fc\u4e00\u89a7' },
    '\u6dfb\u52a0\u4f9b\u5e94\u5546': { 'en-US': 'Add Provider', 'ja-JP': '\u30d7\u30ed\u30d0\u30a4\u30c0\u30fc\u3092\u8ffd\u52a0' },
    '\u4f9b\u5e94\u5546': { 'en-US': 'Provider', 'ja-JP': '\u30d7\u30ed\u30d0\u30a4\u30c0\u30fc' },
    '\u57fa\u7840 URL': { 'en-US': 'Base URL', 'ja-JP': '\u30d9\u30fc\u30b9 URL' },
    '\u72b6\u6001': { 'en-US': 'Status', 'ja-JP': '\u72b6\u614b' },
    '\u914d\u989d\u6d88\u8017': { 'en-US': 'Quota Usage', 'ja-JP': '\u30af\u30a9\u30fc\u30bf\u4f7f\u7528\u7387' },
    '\u64cd\u4f5c': { 'en-US': 'Actions', 'ja-JP': '\u64cd\u4f5c' },
    '\u5df2\u8fde\u63a5': { 'en-US': 'Connected', 'ja-JP': '\u63a5\u7d9a\u6e08\u307f' },
    '\u9700\u6388\u6743': { 'en-US': 'Needs Authorization', 'ja-JP': '\u8a8d\u53ef\u304c\u5fc5\u8981' },
    '\u914d\u7f6e': { 'en-US': 'Configure', 'ja-JP': '\u8a2d\u5b9a' },
    '\u505c\u7528': { 'en-US': 'Disable', 'ja-JP': '\u7121\u52b9\u5316' },
    '\u79fb\u9664': { 'en-US': 'Remove', 'ja-JP': '\u524a\u9664' },
    '\u91cd\u7f6e': { 'en-US': 'Reset', 'ja-JP': '\u30ea\u30bb\u30c3\u30c8' },
    '\u4fdd\u5b58\u66f4\u6539': { 'en-US': 'Save Changes', 'ja-JP': '\u5909\u66f4\u3092\u4fdd\u5b58' },
    '\u7cfb\u7edf\u8bbe\u7f6e': { 'en-US': 'System Settings', 'ja-JP': '\u30b7\u30b9\u30c6\u30e0\u8a2d\u5b9a' },
    '\u4eea\u8868\u76d8': { 'en-US': 'Dashboard', 'ja-JP': '\u30c0\u30c3\u30b7\u30e5\u30dc\u30fc\u30c9' },
    '\u5b9e\u65f6\u65e5\u5fd7': { 'en-US': 'Real-time Logs', 'ja-JP': '\u30ea\u30a2\u30eb\u30bf\u30a4\u30e0\u30ed\u30b0' },
    '\u68c0\u7d22\u667a\u80fd\u4f53': { 'en-US': 'Search Agent', 'ja-JP': '\u691c\u7d22\u30a8\u30fc\u30b8\u30a7\u30f3\u30c8' },
    '\u5206\u6790\u667a\u80fd\u4f53': { 'en-US': 'Analyst Agent', 'ja-JP': '\u5206\u6790\u30a8\u30fc\u30b8\u30a7\u30f3\u30c8' },
    '\u5199\u4f5c\u667a\u80fd\u4f53': { 'en-US': 'Writer Agent', 'ja-JP': '\u57f7\u7b46\u30a8\u30fc\u30b8\u30a7\u30f3\u30c8' },
    '\u7cfb\u7edf\u5c31\u7eea': { 'en-US': 'System Ready', 'ja-JP': '\u30b7\u30b9\u30c6\u30e0\u6e96\u5099\u5b8c\u4e86' },
    '\u7248\u672c\u8bb0\u5f55': { 'en-US': 'Version History', 'ja-JP': '\u30d0\u30fc\u30b8\u30e7\u30f3\u5c65\u6b74' },
    '\u4fdd\u5b58\u54c1\u7261\u6545\u4e8b': { 'en-US': 'Save Brand Story', 'ja-JP': '\u30d6\u30e9\u30f3\u30c9\u30b9\u30c8\u30fc\u30ea\u30fc\u3092\u4fdd\u5b58' },
    '\u4fdd\u5b58\u65b0\u7248\u672c': { 'en-US': 'Save New Version', 'ja-JP': '\u65b0\u3057\u3044\u30d0\u30fc\u30b8\u30e7\u30f3\u3092\u4fdd\u5b58' },
    '\u7f16\u8f91\u6587\u6848': { 'en-US': 'Edit Copy', 'ja-JP': '\u30b3\u30d4\u30fc\u3092\u7f16\u96c6' },
    '\u67e5\u770b\u5168\u90e8': { 'en-US': 'View All', 'ja-JP': '\u5168\u3066\u3092\u8a73\u8f28\u3080' },
    '\u67e5\u770b\u8be6\u60c5': { 'en-US': 'View Details', 'ja-JP': '\u8a73\u7d30\u3092\u7a76\u3081\u308b' },
    '\u67e5\u8be2': { 'en-US': 'Search', 'ja-JP': '\u691c\u7d22' },
    '\u4fc3\u9500\u7248': { 'en-US': 'Promotion Version', 'ja-JP': '\u4fc3\u9500\u7248' },
    '\u5bfc\u51faCSV': { 'en-US': 'Export CSV', 'ja-JP': '\u30a8\u30af\u30b9\u30dd\u30fc\u30c8CSV' },
    '\u5b98\u65b9\u53e3\u5440': { 'en-US': 'Official Tone', 'ja-JP': '\u516c\u5f0f\u30c8\u30fc\u30f3' },
    '\u8fc7\u6ee4': { 'en-US': 'Filter', 'ja-JP': '\u30d5\u30a3\u30eb\u30bf\u30fc' },
    '\u8fd17\u5929': { 'en-US': 'Last 7 Days', 'ja-JP': '\u904e\u53bb7\u65e5' },
    '\u8fd130\u5929': { 'en-US': 'Last 30 Days', 'ja-JP': '\u904e\u53bb30\u65e5' },
    '\u8001\u677f\u53e3\u5440': { 'en-US': 'Boss Tone', 'ja-JP': '\u4e0a\u53f8\u30c8\u30fc\u30f3' },
    '\u6a21\u578b\u4f9b\u5e94\u5546': { 'en-US': 'Model Providers', 'ja-JP': '\u30e2\u30c7\u30eb\u30d7\u30ed\u30d0\u30a4\u30c0\u30fc' },
    '\u6392\u9519': { 'en-US': 'Debug', 'ja-JP': '\u30c7\u30d0\u30c3\u30b0' },
    '\u6279\u91cf\u5bfc\u51fa': { 'en-US': 'Batch Export', 'ja-JP': '\u4e00\u62ec\u30a8\u30af\u30b9\u30dd\u30fc\u30c8' },
    '\u53d6\u6d88': { 'en-US': 'Cancel', 'ja-JP': '\u30ad\u30e3\u30f3\u30bb\u30eb' },
    '\u5168\u5c4f\u67e5\u770b': { 'en-US': 'Full Screen', 'ja-JP': '\u5168\u753b\u9762\u8868\u793a' },
    '\u4e0a\u4e00\u9875': { 'en-US': 'Previous', 'ja-JP': '\u524d\u306e\u30da\u30fc\u30b8' },
    '\u66f4\u6362': { 'en-US': 'Replace', 'ja-JP': '\u7f6e\u63db\u3048' },
    '\u6587\u6863': { 'en-US': 'Documentation', 'ja-JP': '\u30c9\u30ad\u30e5\u30e1\u30f3\u30c6\u30fc\u30b7\u30e7\u30f3' },
    '\u4e0b\u4e00\u9875': { 'en-US': 'Next', 'ja-JP': '\u6b21\u306e\u30da\u30fc\u30b8' },
    '\u65b0\u5efa\u6a21\u677f': { 'en-US': 'New Template', 'ja-JP': '\u65b0\u3057\u3044\u30c6\u30f3\u30d7\u30ec\u30fc\u30c8' },
    '\u79cd\u8349\u7248': { 'en-US': 'Trending Version', 'ja-JP': '\u30c8\u30ec\u30f3\u30c9\u7248' },
    '\u6dfb\u52a0\u4f9b\u5e94\u5546': { 'en-US': 'Add Provider', 'ja-JP': '\u30d7\u30ed\u30d0\u30a4\u30c0\u30fc\u3092\u8ffd\u52a0' },
    '\u5f00\u59cb AI \u534f\u4f5c\u751f\u6210': { 'en-US': 'Start AI Collaboration', 'ja-JP': 'AI\u5354\u8abf\u751f\u6210\u3092\u958b\u59cb' },
    '\u5185\u5bb9\u8d44\u4ea7\u5e93': { 'en-US': 'Content Asset Library', 'ja-JP': '\u30b3\u30f3\u30c6\u30f3\u30c4\u8cc7\u7523\u30e9\u30a4\u30d6\u30e9\u30ea' },
    '\u901a\u77e5\u4e2d\u5fc3': { 'en-US': 'Notification Center', 'ja-JP': '\u901a\u77e5\u30bb\u30f3\u30bf\u30fc' },
    '\u5173\u95ed': { 'en-US': 'Close', 'ja-JP': '\u9589\u3058\u308b' },
    '\u591a\u5e73\u53f0': { 'en-US': 'Multi-platform', 'ja-JP': '\u30de\u30eb\u30c1\u30d7\u30e9\u30c3\u30c8\u30d5\u30a9\u30fc\u30e0' },
    '\u5185\u5bb9\u751f\u6210': { 'en-US': 'Content Generation', 'ja-JP': '\u30b3\u30f3\u30c6\u30f3\u30c4\u751f\u6210' },
    '\u52a0\u8f7d\u901a\u77e5\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Failed to load notifications: please sign in first', 'ja-JP': '\u901a\u77e5\u306e\u8aad\u307f\u8fbc\u307f\u306b\u5931\u6557\u3057\u307e\u3057\u305f\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u751f\u6210\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55\uff08\u6216\u68c0\u67e5\u540e\u7aef\uff09': { 'en-US': 'Generation failed: please sign in first (or check backend)', 'ja-JP': '\u751f\u6210\u306b\u5931\u6557\u3057\u307e\u3057\u305f\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3059\u308b\u304b\u30d0\u30c3\u30af\u30a8\u30f3\u30c9\u3092\u78ba\u8a8d\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u4efb\u52a1\u5931\u8d25\uff0c\u8bf7\u68c0\u67e5\u65e5\u5fd7': { 'en-US': 'Task failed, please check logs', 'ja-JP': '\u30bf\u30b9\u30af\u304c\u5931\u6557\u3057\u307e\u3057\u305f\u3002\u30ed\u30b0\u3092\u78ba\u8a8d\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u6682\u65e0\u901a\u77e5\uff08\u53ef\u5148\u8fdb\u884c\u767b\u5f55/\u751f\u6210/\u6536\u85cf\u7b49\u64cd\u4f5c\u4ea7\u751f\u4e8b\u4ef6\uff09': { 'en-US': 'No notifications yet (try login/generation/favorite actions to create events)', 'ja-JP': '\u901a\u77e5\u306f\u307e\u3060\u3042\u308a\u307e\u305b\u3093\uff08\u30ed\u30b0\u30a4\u30f3\u3001\u751f\u6210\u3001\u304a\u6c17\u306b\u5165\u308a\u64cd\u4f5c\u3067\u30a4\u30d9\u30f3\u30c8\u3092\u4f5c\u6210\u3067\u304d\u307e\u3059\uff09' },
    '\u9875\u9762\u672a\u627e\u5230\uff08404\uff09': { 'en-US': 'Page not found (404)', 'ja-JP': '\u30da\u30fc\u30b8\u304c\u898b\u3064\u304b\u308a\u307e\u305b\u3093\uff08404\uff09' },
    '404 - \u9875\u9762\u672a\u627e\u5230': { 'en-US': '404 - Page Not Found', 'ja-JP': '404 - \u30da\u30fc\u30b8\u304c\u898b\u3064\u304b\u308a\u307e\u305b\u3093' },
    '\u62b1\u6b49\uff0c\u60a8\u8bbf\u95ee\u7684\u9875\u9762\u4e0d\u5b58\u5728': { 'en-US': 'Sorry, the page you requested does not exist.', 'ja-JP': '\u304a\u63a2\u3057\u306e\u30da\u30fc\u30b8\u306f\u5b58\u5728\u3057\u307e\u305b\u3093\u3002' },
    '"\u5728\u8fd9\u7247\u6570\u5b57\u8352\u539f\u4e2d\uff0c\u6211\u4eec\u8981\u627e\u7684\u8def\u5f84\u4f3c\u4e4e\u5df2\u7ecf\u6d88\u5931\u5728\u4ee3\u7801\u7684\u5c18\u57c3\u91cc\u3002"': { 'en-US': '"In this digital wasteland, the path we sought has vanished into the dust of code."', 'ja-JP': '\u300c\u3053\u306e\u30c7\u30b8\u30bf\u30eb\u306e\u8352\u91ce\u3067\u3001\u79c1\u305f\u3061\u304c\u63a2\u3057\u3066\u3044\u305f\u9053\u306f\u30b3\u30fc\u30c9\u306e\u5875\u306e\u4e2d\u306b\u6d88\u3048\u3066\u3057\u307e\u3063\u305f\u3088\u3046\u3060\u3002\u300d' },
    '\u8fd4\u56de\u9996\u9875': { 'en-US': 'Back to Home', 'ja-JP': '\u30db\u30fc\u30e0\u3078\u623b\u308b' },
    '\u4e0a\u4e00\u9875': { 'en-US': 'Previous', 'ja-JP': '\u524d\u306e\u30da\u30fc\u30b8' },
    '\u5185\u5bb9\u751f\u6210\u5de5\u4f5c\u53f0 - AI \u5185\u5bb9\u751f\u6210\u4e2d\u5fc3': { 'en-US': 'Content Workbench - AI Content Hub', 'ja-JP': '\u30b3\u30f3\u30c6\u30f3\u30c4\u4f5c\u696d\u53f0 - AI\u30b3\u30f3\u30c6\u30f3\u30c4\u30cf\u30d6' },
    '\u5185\u5bb9\u751f\u6210\u5de5\u4f5c\u53f0': { 'en-US': 'Content Workbench', 'ja-JP': '\u30b3\u30f3\u30c6\u30f3\u30c4\u4f5c\u696d\u53f0' },
    '\u5e38\u7528\u5185\u5bb9\u6536\u85cf\u5939': { 'en-US': 'Frequent Content Favorites', 'ja-JP': '\u3088\u304f\u4f7f\u3046\u30b3\u30f3\u30c6\u30f3\u30c4\u304a\u6c17\u306b\u5165\u308a' },
    '\u8868\u73b0\u57fa\u7ad9\u76d1\u63a7': { 'en-US': 'Performance Monitor', 'ja-JP': '\u30d1\u30d5\u30a9\u30fc\u30de\u30f3\u30b9\u76e3\u8996' },
    'API \u989d\u5ea6': { 'en-US': 'API Quota', 'ja-JP': 'API\u30af\u30a9\u30fc\u30bf' },
    '\u672c\u6708\u5269\u4f59:': { 'en-US': 'Remaining this month:', 'ja-JP': '\u4eca\u6708\u6b8b\u308a:' },
    '\u7ed3\u6784\u5316\u914d\u7f6e\u8f93\u5165': { 'en-US': 'Structured Configuration Input', 'ja-JP': '\u69cb\u9020\u5316\u8a2d\u5b9a\u5165\u529b' },
    '\u5546\u5bb6\u9009\u62e9': { 'en-US': 'Merchant Selection', 'ja-JP': '\u52a0\u76df\u5e97\u9078\u629e' },
    '\u8bf7\u8f93\u5165\u5546\u5bb6\u540d\u79f0': { 'en-US': 'Enter merchant name', 'ja-JP': '\u52a0\u76df\u5e97\u540d\u3092\u5165\u529b' },
    '\u5173\u8054\u5546\u54c1': { 'en-US': 'Related Product', 'ja-JP': '\u95a2\u9023\u5546\u54c1' },
    '\u8bf7\u8f93\u5165\u5546\u54c1\u540d\u79f0': { 'en-US': 'Enter product name', 'ja-JP': '\u5546\u54c1\u540d\u3092\u5165\u529b' },
    '\u5173\u8054\u6d3b\u52a8': { 'en-US': 'Related Campaign', 'ja-JP': '\u95a2\u9023\u30ad\u30e3\u30f3\u30da\u30fc\u30f3' },
    '\u8bf7\u8f93\u5165\u6d3b\u52a8\u540d\u79f0': { 'en-US': 'Enter campaign name', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u540d\u3092\u5165\u529b' },
    '\u76ee\u6807\u5206\u53d1\u5e73\u53f0 (\u591a\u9009)': { 'en-US': 'Target Platforms (Multiple)', 'ja-JP': '\u914d\u4fe1\u5bfe\u8c61\u30d7\u30e9\u30c3\u30c8\u30d5\u30a9\u30fc\u30e0\uff08\u8907\u6570\u9078\u629e\uff09' },
    '\u5c0f\u7ea2\u4e66': { 'en-US': 'Xiaohongshu', 'ja-JP': '\u5c0f\u7d05\u66f8' },
    '\u670b\u53cb\u5708': { 'en-US': 'Moments', 'ja-JP': '\u30e2\u30fc\u30e1\u30f3\u30c4' },
    '\u6296\u97f3': { 'en-US': 'Douyin', 'ja-JP': '\u6296\u97f3' },
    '\u5fae\u535a': { 'en-US': 'Weibo', 'ja-JP': '\u5fae\u535a' },
    '\u89c6\u9891\u53f7': { 'en-US': 'Video Channel', 'ja-JP': '\u30d3\u30c7\u30aa\u30c1\u30e3\u30cd\u30eb' },
    '\u6587\u6848\u98ce\u683c': { 'en-US': 'Copy Style', 'ja-JP': '\u30b3\u30d4\u30fc\u30b9\u30bf\u30a4\u30eb' },
    '\u8bf7\u8f93\u5165\u6587\u6848\u98ce\u683c': { 'en-US': 'Enter copy style', 'ja-JP': '\u30b3\u30d4\u30fc\u30b9\u30bf\u30a4\u30eb\u3092\u5165\u529b' },
    '\u76ee\u6807\u4eba\u7fa4': { 'en-US': 'Target Audience', 'ja-JP': '\u30bf\u30fc\u30b2\u30c3\u30c8\u30e6\u30fc\u30b6\u30fc' },
    '\u8bf7\u8f93\u5165\u76ee\u6807\u4eba\u7fa4': { 'en-US': 'Enter target audience', 'ja-JP': '\u30bf\u30fc\u30b2\u30c3\u30c8\u30e6\u30fc\u30b6\u30fc\u3092\u5165\u529b' },
    '\u8425\u9500\u76ee\u6807': { 'en-US': 'Marketing Goal', 'ja-JP': '\u30de\u30fc\u30b1\u30c6\u30a3\u30f3\u30b0\u76ee\u6a19' },
    '\u8bf7\u8f93\u5165\u8425\u9500\u76ee\u6807': { 'en-US': 'Enter marketing goal', 'ja-JP': '\u30de\u30fc\u30b1\u30c6\u30a3\u30f3\u30b0\u76ee\u6a19\u3092\u5165\u529b' },
    '\u5f3a\u4fc3\u9500\u6a21\u5f0f': { 'en-US': 'Strong Promotion Mode', 'ja-JP': '\u5f37\u529b\u30d7\u30ed\u30e2\u30fc\u30b7\u30e7\u30f3\u30e2\u30fc\u30c9' },
    '\u5546\u5bb6\u7ba1\u7406\u4e2d\u5fc3': { 'en-US': 'Merchant Management Center', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u7ba1\u7406\u30bb\u30f3\u30bf\u30fc' },
    'Merchant Management': { 'en-US': 'Merchant Management', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u7ba1\u7406' },
    '\u5546\u5bb6\u540d\u79f0': { 'en-US': 'Merchant Name', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u540d' },
    '\u8bf7\u8f93\u5165\u5546\u5bb6\u540d\u79f0...': { 'en-US': 'Enter merchant name...', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u540d\u3092\u5165\u529b...' },
    '\u5165\u9a7b\u7c7b\u522b': { 'en-US': 'Merchant Category', 'ja-JP': '\u7d76\u5bfe\u30ab\u30c6\u30b4\u30ea' },
    '\u5ba1\u6838\u72b6\u6001': { 'en-US': 'Review Status', 'ja-JP': '\u5be9\u67fb\u72b6\u614b' },
    '\u5168\u90e8\u7c7b\u522b': { 'en-US': 'All Categories', 'ja-JP': '\u5168\u30ab\u30c6\u30b4\u30ea' },
    '\u9910\u996e\u7f8e\u98df': { 'en-US': 'Food & Dining', 'ja-JP': '\u9910\u996e\u7f8e\u98df' },
    '\u4f11\u95f2\u5a31\u4e50': { 'en-US': 'Leisure & Entertainment', 'ja-JP': '\u30ec\u30b8\u30e3\u30fc\u30fb\u30a8\u30f3\u30bf\u30fc\u30c6\u30a4\u30f3\u30e1\u30f3\u30c8' },
    '\u7f8e\u5bb9\u7f8e\u53d1': { 'en-US': 'Beauty & Salon', 'ja-JP': '\u30d3\u30e5\u30fc\u30c6\u30a3\u30fb\u30b5\u30ed\u30f3' },
    '\u5168\u90e8\u72b6\u6001': { 'en-US': 'All Statuses', 'ja-JP': '\u5168\u72b6\u614b' },
    '\u67e5\u8be2': { 'en-US': 'Search', 'ja-JP': '\u691c\u7d22' },
    '\u91cd\u7f6e': { 'en-US': 'Reset', 'ja-JP': '\u30ea\u30bb\u30c3\u30c8' },
    '\u65b0\u589e\u5546\u5bb6': { 'en-US': 'Add Merchant', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u3092\u8ffd\u52a0' },
    '\u6279\u91cf\u5bfc\u51fa': { 'en-US': 'Batch Export', 'ja-JP': '\u4e00\u62ec\u30a8\u30af\u30b9\u30dd\u30fc\u30c8' },
    '\u5546\u6237\u7f16\u53f7': { 'en-US': 'Merchant ID', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8ID' },
    '\u5546\u5bb6\u4fe1\u606f': { 'en-US': 'Merchant Info', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u60c5\u5831' },
    '\u6240\u5c5e\u884c\u4e1a': { 'en-US': 'Industry', 'ja-JP': '\u696d\u754c' },
    '\u5165\u9a7b\u65f6\u95f4': { 'en-US': 'Onboarding Time', 'ja-JP': '\u5165\u5e97\u6642\u9593' },
    '\u72b6\u6001': { 'en-US': 'Status', 'ja-JP': '\u72b6\u614b' },
    '\u64cd\u4f5c': { 'en-US': 'Actions', 'ja-JP': '\u64cd\u4f5c' },
    '\u6682\u65e0\u5546\u5bb6\uff0c\u8bf7\u70b9\u51fb\u201c\u65b0\u589e\u5546\u5bb6\u201d\u6dfb\u52a0': { 'en-US': 'No merchants yet, click "Add Merchant" to add one.', 'ja-JP': '\u307e\u3060\u30de\u30fc\u30b1\u30c3\u30c8\u304c\u3042\u308a\u307e\u305b\u3093\u3002\u300c\u30de\u30fc\u30b1\u30c3\u30c8\u3092\u8ffd\u52a0\u300d\u3092\u30af\u30ea\u30c3\u30af\u3057\u3066\u8ffd\u52a0\u3057\u3066\u304f\u3060\u3055\u3044\u3002' },
    '\u65b0\u589e\u5546\u6237\u4fe1\u606f': { 'en-US': 'New Merchant Info', 'ja-JP': '\u65b0\u898f\u30de\u30fc\u30b1\u30c3\u30c8\u60c5\u5831' },
    '\u65b0\u5efa\u7684\u5546\u6237\u4f1a\u4f18\u5148\u5c55\u793a\u5728\u8fd9\u91cc\uff0c\u65b9\u4fbf\u7ee7\u7eed\u5b8c\u5584\u8d44\u6599\u4e0e\u8ddf\u8fdb\u72b6\u6001\u3002': { 'en-US': 'New merchants will appear here first so you can keep polishing details and tracking status.', 'ja-JP': '\u65b0\u898f\u30de\u30fc\u30b1\u30c3\u30c8\u306f\u3053\u3053\u306b\u512a\u5148\u8868\u793a\u3055\u308c\u3001\u8cc7\u6599\u306e\u5b8c\u6210\u3084\u72b6\u614b\u30c8\u30e9\u30c3\u30ad\u30f3\u30b0\u3092\u7d9a\u3051\u3089\u308c\u307e\u3059\u3002' },
    '\u5b9e\u65f6\u540c\u6b65': { 'en-US': 'Real-time Sync', 'ja-JP': '\u30ea\u30a2\u30eb\u30bf\u30a4\u30e0\u540c\u671f' },
    '\u5ef6\u7eed\u5f53\u524d\u9875\u9762\u98ce\u683c': { 'en-US': 'Keep Current Page Style', 'ja-JP': '\u73fe\u5728\u306e\u30da\u30fc\u30b8\u30b9\u30bf\u30a4\u30eb\u3092\u7dad\u6301' },
    '\u5df2\u8bb0\u5f55\u7684\u65b0\u589e\u5546\u6237': { 'en-US': 'Recorded New Merchants', 'ja-JP': '\u8a18\u9332\u6e08\u307f\u306e\u65b0\u898f\u30de\u30fc\u30b1\u30c3\u30c8' },
    '\u6700\u8fd1\u52a8\u4f5c': { 'en-US': 'Latest Activity', 'ja-JP': '\u6700\u8fd1\u306e\u52d5\u4f5c' },
    '\u8986\u76d6\u884c\u4e1a': { 'en-US': 'Covered Industries', 'ja-JP': '\u30ab\u30d0\u30fc\u3057\u305f\u696d\u754c' },
    '\u7b49\u5f85\u65b0\u589e': { 'en-US': 'Waiting for New Entries', 'ja-JP': '\u65b0\u898f\u8ffd\u52a0\u5f85\u3061' },
    '\u6682\u65e0\u65b0\u589e\u5546\u6237\uff0c\u70b9\u51fb\u4e0a\u65b9\u201c\u65b0\u589e\u5546\u5bb6\u201d\u540e\u4f1a\u5728\u8fd9\u91cc\u5c55\u793a\u5546\u6237\u8d44\u6599\u3002': { 'en-US': 'No new merchants yet. Click "Add Merchant" above and their details will show here.', 'ja-JP': '\u307e\u3060\u65b0\u898f\u30de\u30fc\u30b1\u30c3\u30c8\u306f\u3042\u308a\u307e\u305b\u3093\u3002\u4e0a\u306e\u300c\u30de\u30fc\u30b1\u30c3\u30c8\u3092\u8ffd\u52a0\u300d\u3092\u62bc\u3059\u3068\u3053\u3053\u306b\u8868\u793a\u3055\u308c\u307e\u3059\u3002' },
    '\u770b\u770b\u8be6\u60c5': { 'en-US': 'View Details', 'ja-JP': '\u8a73\u7d30\u3092\u898b\u308b' },
    '\u8054\u7cfb\u4eba': { 'en-US': 'Contact', 'ja-JP': '\u9023\u7d61\u5148' },
    '\u8054\u7cfb\u7535\u8bdd': { 'en-US': 'Phone', 'ja-JP': '\u96fb\u8a71\u756a\u53f7' },
    '\u7ecf\u8425\u5730\u5740': { 'en-US': 'Business Address', 'ja-JP': '\u55b6\u696d\u5730\u5740' },
    '\u5e97\u94fa\u8bc4\u5206': { 'en-US': 'Shop Rating', 'ja-JP': '\u5e97\u8217\u8a55\u4fa1' },
    '\u5f85\u8865\u5145': { 'en-US': 'To be filled', 'ja-JP': '\u672a\u5165\u529b' },
    '\u5f85\u8865\u5145\u95e8\u5e97\u5730\u5740': { 'en-US': 'Store address to be filled', 'ja-JP': '\u5e97\u8217\u5730\u5740\u306f\u307e\u3060\u672a\u5165\u529b' },
    '\u6253\u5f00\u5546\u5bb6\uff1a': { 'en-US': 'Open merchant: ', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u3092\u958b\u304f: ' },
    '\u6253\u5f00\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Open failed: please sign in first', 'ja-JP': '\u958b\u3051\u307e\u305b\u3093\u3067\u3057\u305f\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u5df2\u7981\u7528': { 'en-US': 'Disabled', 'ja-JP': '\u7121\u52b9\u5316\u6e08\u307f' },
    '\u5df2\u542f\u7528': { 'en-US': 'Enabled', 'ja-JP': '\u6709\u52b9\u5316\u6e08\u307f' },
    '\u64cd\u4f5c\u5931\u8d25': { 'en-US': 'Action failed', 'ja-JP': '\u64cd\u4f5c\u5931\u6557' },
    '\u8f93\u5165\u5546\u5bb6\u540d\u79f0': { 'en-US': 'Merchant name', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u540d\u3092\u5165\u529b' },
    '\u6dfb\u5165\u5206\u7c7b': { 'en-US': 'Add category', 'ja-JP': '\u30ab\u30c6\u30b4\u30ea\u3092\u8ffd\u52a0' },
    '\u4f8b\u5982\uff1a\u5f20\u4e09\u9910\u996e': { 'en-US': 'Example: Zhang San Dining', 'ja-JP': '\u4f8b\uff1a\u5f20\u4e09\u9910\u996e' },
    '\u4f8b\u5982\uff1a\u5f20\u7ecf\u7406': { 'en-US': 'Example: Manager Zhang', 'ja-JP': '\u4f8b\uff1a\u5f20\u7ecf\u7406' },
    '\u4f8b\u5982\uff1a13800000000': { 'en-US': 'Example: 13800000000', 'ja-JP': '\u4f8b\uff1a13800000000' },
    '\u4f8b\u5982\uff1axx\u7701xx\u5e02xx\u533axx\u8def': { 'en-US': 'Example: xx Province xx City xx District xx Road', 'ja-JP': '\u4f8b\uff1axx\u7701xx\u5e02xx\u533axx\u8def' },
    '\u786e\u8ba4\u65b0\u589e': { 'en-US': 'Confirm Add', 'ja-JP': '\u8ffd\u52a0\u3092\u78ba\u8a8d' },
    '\u63d0\u4ea4\u4e2d...': { 'en-US': 'Submitting...', 'ja-JP': '\u9001\u4fe1\u4e2d...' },
    '\u5df2\u65b0\u589e\u5546\u5bb6': { 'en-US': 'Merchant added', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u3092\u8ffd\u52a0\u6e08\u307f' },
    '\u65b0\u589e\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Add failed: please sign in first', 'ja-JP': '\u8ffd\u52a0\u306b\u5931\u6557\u3057\u307e\u3057\u305f\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u5df2\u5bfc\u51fa merchants.csv': { 'en-US': 'Exported merchants.csv', 'ja-JP': 'merchants.csv\u3092\u30a8\u30af\u30b9\u30dd\u30fc\u30c8\u6e08\u307f' },
    '\u4fdd\u5b58\u5546\u54c1\u6545\u4e8b': { 'en-US': 'Save brand story', 'ja-JP': '\u30d6\u30e9\u30f3\u30c9\u30b9\u30c8\u30fc\u30ea\u30fc\u3092\u4fdd\u5b58' },
    '\u672a\u9009\u62e9\u5546\u5bb6': { 'en-US': 'No merchant selected', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u304c\u9078\u629e\u3055\u308c\u3066\u3044\u307e\u305b\u3093' },
    '\u5df2\u4fdd\u5b58': { 'en-US': 'Saved', 'ja-JP': '\u4fdd\u5b58\u6e08\u307f' },
    '\u4fdd\u5b58\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Save failed: please sign in first', 'ja-JP': '\u4fdd\u5b58\u5931\u6557\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u4e0a\u4e00\u9875': { 'en-US': 'Previous Page', 'ja-JP': '\u524d\u306e\u30da\u30fc\u30b8' },
    '\u4e0b\u4e00\u9875': { 'en-US': 'Next Page', 'ja-JP': '\u6b21\u306e\u30da\u30fc\u30b8' },

    '\u5546\u54c1\u7ba1\u7406\u4e2d\u5fc3': { 'en-US': 'Product Management Center', 'ja-JP': '\u5546\u54c1\u7ba1\u7406\u30bb\u30f3\u30bf\u30fc' },
    '\u641c\u7d22\u5546\u54c1\u540d\u79f0/\u7f16\u53f7...': { 'en-US': 'Search product name / ID...', 'ja-JP': '\u5546\u54c1\u540d\u79f0/\u7de8\u53f7\u3067\u691c\u7d22...' },
    '\u5167\u6dfb\u52a0\u5546\u54c1': { 'en-US': 'Add Product', 'ja-JP': '\u5546\u54c1\u3092\u8ffd\u52a0' },
    '\u5728\u552e\u5546\u54c1': { 'en-US': 'Products on Sale', 'ja-JP': '\u5728\u552e\u5546\u54c1' },
    '\u5e93\u5b58\u9884\u8b66': { 'en-US': 'Stock Alert', 'ja-JP': '\u5728\u5eab\u6ce8\u610f' },
    '\u5f85\u5ba1\u6838': { 'en-US': 'Pending Review', 'ja-JP': '\u5be9\u67fb\u5f85\u3061' },
    '\u4eca\u65e5\u9500\u91cf': { 'en-US': "Today's Sales", 'ja-JP': '\u672c\u65e5\u58f2\u4e0a' },
    '\u5546\u54c1\u56fe\u7247': { 'en-US': 'Product Image', 'ja-JP': '\u5546\u54c1\u753b\u50cf' },
    '\u6dfb\u52a0\u66f4\u591a\u5546\u54c1': { 'en-US': 'Add More Products', 'ja-JP': '\u5546\u54c1\u3092\u8ffd\u52a0' },
    '\u5546\u54c1\u8be6\u60c5': { 'en-US': 'Product Details', 'ja-JP': '\u5546\u54c1\u8a73\u7d30' },
    '\u4e3b\u56fe': { 'en-US': 'Main Image', 'ja-JP': '\u30e1\u30a4\u30f3\u753b\u50cf' },
    '\u5206\u7c7b\uff1a': { 'en-US': 'Category: ', 'ja-JP': '\u30ab\u30c6\u30b4\u30ea: ' },
    '\u5546\u54c1\u552e\u4ef7': { 'en-US': 'Sale Price', 'ja-JP': '\u58f2\u4fa1' },
    '\u5212\u7ebf\u4ef7': { 'en-US': 'List Price', 'ja-JP': '\u30ea\u30b9\u30c8\u4fa1\u683c' },
    '\u5e93\u5b58\u72b6\u6001': { 'en-US': 'Stock Status', 'ja-JP': '\u5728\u5eab\u72b6\u6cc1' },
    '\u5546\u54c1\u54c1\u724c': { 'en-US': 'Brand', 'ja-JP': '\u30d6\u30e9\u30f3\u30c9' },
    '\u5356\u70b9\u63d0\u70bc': { 'en-US': 'Key Selling Points', 'ja-JP': '\u58f2\u308a\u306e\u63cf\u7d75' },
    '\u6781\u81f4\u5de5\u827a\uff1a': { 'en-US': 'Craftsmanship: ', 'ja-JP': '\u5de5\u827a: ' },
    '\u667a\u6167\u5065\u5eb7\uff1a': { 'en-US': 'Smart Health: ', 'ja-JP': '\u30b9\u30de\u30fc\u30c8\u5065\u5eb7: ' },
    '\u8d85\u957f\u5f85\u673a\uff1a': { 'en-US': 'Long Battery: ', 'ja-JP': '\u9577\u6642\u9593\u99c6\u52d5: ' },
    '\u7f16\u8f91\u5546\u54c1': { 'en-US': 'Edit Product', 'ja-JP': '\u5546\u54c1\u3092\u7de8\u96c6' },
    '\u65e0\u5546\u54c1\u53ef\u7f16\u8f91': { 'en-US': 'No products to edit', 'ja-JP': '\u7de8\u96c6\u3067\u304d\u308b\u5546\u54c1\u306f\u3042\u308a\u307e\u305b\u3093' },
    '\u5546\u54c1\u540d\u79f0': { 'en-US': 'Product Name', 'ja-JP': '\u5546\u54c1\u540d' },
    '\u5546\u54c1\u552e\u4ef7': { 'en-US': 'Sale Price', 'ja-JP': '\u58f2\u4fa1' },
    '\u5e93\u5b58': { 'en-US': 'Stock', 'ja-JP': '\u5728\u5eab' },
    '\u662f\u5426\u540c\u65f6\u7f16\u8f91\u56fe\u7247URL\u5217\u8868\uff1f\uff08\u786e\u5b9a=\u7f16\u8f91 / \u53d6\u6d88=\u8df3\u8fc7\uff09': { 'en-US': 'Edit image URL list as well? (Confirm = edit / Cancel = skip)', 'ja-JP': '\u753b\u50cfURL\u5217\u8868\u3082\u7de8\u96c6\u3057\u307e\u3059\u304b\uff1f\uff08\u78ba\u8a8d=\u7de8\u96c6 / \u53d6\u6d88=\u30b9\u30ad\u30c3\u30d7\uff09' },
    '\u56fe\u7247URL\u5217\u8868\uff08\u7528\u9017\u53f7\u5206\u9694\uff0c\u6700\u591a12\u6761\uff09': { 'en-US': 'Image URL list (comma-separated, up to 12)', 'ja-JP': '\u753b\u50cfURL\u5217\u8868\uff08\u30ab\u30f3\u30de\u533a\u5207\u308a\uff0c\u6700\u592712\u4ef6\uff09' },
    '\u5df2\u4fdd\u5b58\u5546\u54c1\u4fe1\u606f': { 'en-US': 'Product information saved', 'ja-JP': '\u5546\u54c1\u60c5\u5831\u3092\u4fdd\u5b58\u6e08\u307f' },
    '\u8bf7\u5148\u521b\u5efa\u5546\u5bb6': { 'en-US': 'Please create a merchant first', 'ja-JP': '\u5148\u306b\u30de\u30fc\u30b1\u30c3\u30c8\u3092\u4f5c\u6210\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u5206\u7c7b': { 'en-US': 'Category', 'ja-JP': '\u30ab\u30c6\u30b4\u30ea' },
    '\u552e\u4ef7': { 'en-US': 'Price', 'ja-JP': '\u4fa1\u683c' },
    '\u54c1\u724c': { 'en-US': 'Brand', 'ja-JP': '\u30d6\u30e9\u30f3\u30c9' },
    '\u4e00\u53e5\u8bdd\u63cf\u8ff0': { 'en-US': 'Short Description', 'ja-JP': '\u4e00\u8a00\u3067\u8aac\u660e' },
    '\u56fe\u7247URL\uff08\u53ef\u9009\uff0c\u9017\u53f7\u5206\u9694\uff09': { 'en-US': 'Image URLs (optional, comma-separated)', 'ja-JP': '\u753b\u50cfURL\uff08\u4efb\u610f\uff0c\u30ab\u30f3\u30de\u533a\u5207\u308a\uff09' },
    '\u5df2\u65b0\u589e\u5546\u54c1': { 'en-US': 'Product added', 'ja-JP': '\u5546\u54c1\u3092\u8ffd\u52a0\u6e08\u307f' },
    '\u5546\u54c1\u56fe\u7247\u8bf7\u6c42': { 'en-US': 'Product image request', 'ja-JP': '\u5546\u54c1\u753b\u50cf\u306e\u8981\u6c42' },
    '\u4e0d\u540c\u89c4\u683c\u8bf7\u6c42': { 'en-US': 'Variation request', 'ja-JP': '\u30d0\u30ea\u30a8\u30fc\u30b7\u30e7\u30f3\u8981\u6c42' },
    '\u53d6\u6d88': { 'en-US': 'Cancel', 'ja-JP': '\u30ad\u30e3\u30f3\u30bb\u30eb' },
    '\u53d6\u6d88': { 'en-US': 'Cancel', 'ja-JP': '\u30ad\u30e3\u30f3\u30bb\u30eb' },
    '\u8fdb\u884c\u4e2d...': { 'en-US': 'Processing...', 'ja-JP': '\u51e6\u7406\u4e2d...' },
    '\u65b0\u589e\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Add failed: please sign in first', 'ja-JP': '\u8ffd\u52a0\u5931\u6557\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u5546\u54c1\u56fe\u7247\u8d44\u6599': { 'en-US': 'Product image assets', 'ja-JP': '\u5546\u54c1\u753b\u50cf\u7d20\u6750' },

    '\u8425\u9500\u6d3b\u52a8\u7b56\u5212': { 'en-US': 'Marketing Campaign Planning', 'ja-JP': '\u30de\u30fc\u30b1\u30c6\u30a3\u30f3\u30b0\u6d3b\u52d5\u8a08\u753b' },
    '\u521b\u5efa\u5e76\u53d1\u5e03\u60a8\u7684\u54c1\u724c\u8425\u9500\u6d3b\u52a8\u65b9\u6848': { 'en-US': 'Create and publish your brand marketing campaign plan', 'ja-JP': '\u30d6\u30e9\u30f3\u30c9\u306e\u30de\u30fc\u30b1\u30c6\u30a3\u30f3\u30b0\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u3092\u4f5c\u6210\u30fb\u516c\u958b\u3057\u307e\u3059' },
    '\u57fa\u672c\u4fe1\u606f': { 'en-US': 'Basic Info', 'ja-JP': '\u57fa\u672c\u60c5\u5831' },
    '\u5956\u54c1\u8bbe\u7f6e': { 'en-US': 'Reward Setup', 'ja-JP': '\u5956\u54c1\u8a2d\u5b9a' },
    '\u53d1\u5e03\u6d3b\u52a8': { 'en-US': 'Publish Campaign', 'ja-JP': '\u6d3b\u52d5\u3092\u516c\u958b' },
    '\u521b\u5efa\u5e76\u53d1\u5e03\u60a8\u7684\u54c1\u724c\u8425\u9500\u6d3b\u52a8\u65b9\u6848': { 'en-US': 'Create and publish your brand marketing campaign plan', 'ja-JP': '\u30d6\u30e9\u30f3\u30c9\u306e\u30de\u30fc\u30b1\u30c6\u30a3\u30f3\u30b0\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u3092\u4f5c\u6210\u30fb\u516c\u958b\u3057\u307e\u3059' },
    '\u6d3b\u52a8\u540d\u79f0': { 'en-US': 'Campaign Name', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u540d' },
    '\u8bf7\u8f93\u5165\u6d3b\u52a8\u540d\u79f0\uff08\u5982\uff1a\u53cc\u5341\u4e00\u5e74\u5ea6\u5927\u4fc3\uff09': { 'en-US': 'Enter campaign name (e.g. 11.11 annual sale)', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u540d\u3092\u5165\u529b\uff08\u4f8b\uff1a11.11\u5e74\u5ea6\u5927\u4fc3\uff09' },
    '\u6d3b\u52a8\u7c7b\u578b': { 'en-US': 'Campaign Type', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u7a2e\u5225' },
    '\u6298\u6263\u6ee1\u51cf': { 'en-US': 'Discount / Threshold', 'ja-JP': '\u5272\u5f15\u30fb\u5238\u6298' },
    '\u5e78\u8fd0\u62bd\u5956': { 'en-US': 'Lucky Draw', 'ja-JP': '\u30e9\u30c3\u30ad\u30fc\u30c9\u30e9\u30a4' },
    '\u591a\u4eba\u62fc\u56e2': { 'en-US': 'Group Buy', 'ja-JP': '\u30b0\u30eb\u30fc\u30d7\u8cfc\u5165' },
    '\u9650\u65f6\u79d2\u6740': { 'en-US': 'Flash Sale', 'ja-JP': '\u30d5\u30e9\u30c3\u30b7\u30e5\u30bb\u30fc\u30eb' },
    '\u76ee\u6807\u5ba2\u7fa4': { 'en-US': 'Target Audience', 'ja-JP': '\u30bf\u30fc\u30b2\u30c3\u30c8\u30aa\u30fc\u30c7\u30a3\u30a8\u30f3\u30b9' },
    '\u5168\u4f53\u7528\u6237': { 'en-US': 'All Users', 'ja-JP': '\u5168\u3066\u306e\u30e6\u30fc\u30b6\u30fc' },
    '\u65b0\u6ce8\u518c\u7528\u6237': { 'en-US': 'New Users', 'ja-JP': '\u65b0\u898f\u767b\u9332\u30e6\u30fc\u30b6\u30fc' },
    '\u6838\u5fc3VIP\u4f1a\u5458': { 'en-US': 'Core VIP Members', 'ja-JP': 'VIP\u4f1a\u54e1' },
    '\u6d3b\u52a8\u65f6\u95f4': { 'en-US': 'Campaign Time', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u671f\u9593' },
    '\u81f3': { 'en-US': 'to', 'ja-JP': '\u301c' },
    '\u6d3b\u52a8\u63cf\u8ff0': { 'en-US': 'Campaign Description', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u8aac\u660e' },
    '\u8bf7\u7b80\u8981\u63cf\u8ff0\u6d3b\u52a8\u7684\u4e3b\u8981\u5185\u5bb9\u548c\u76ee\u7684...': { 'en-US': 'Briefly describe the main content and purpose of the campaign...', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u306e\u4e3b\u8981\u5185\u5bb9\u3068\u76ee\u7684\u3092\u7c21\u5358\u306b\u8aac\u660e\u3057\u3066\u304f\u3060\u3055\u3044...' },
    '\u4e2d\u5956\u6982\u7387\u8c03\u8282': { 'en-US': 'Prize Probability Tuning', 'ja-JP': '\u5f53\u9078\u78ba\u7387\u8abf\u6574' },
    '\u5956\u54c1\u914d\u7f6e\u6e05\u5355': { 'en-US': 'Prize List', 'ja-JP': '\u5956\u54c1\u4e00\u89a7' },
    '\u65e0\u95e8\u69db\u4f18\u60e0\u5238 10\u5143': { 'en-US': 'No-minimum coupon 10 CNY', 'ja-JP': '\u9593\u6577\u306a\u3057\u5238 10\u5143' },
    '\u5e93\u5b58:': { 'en-US': 'Stock: ', 'ja-JP': '\u5728\u5eab: ' },
    '\u6982\u7387:': { 'en-US': 'Probability: ', 'ja-JP': '\u78ba\u7387: ' },
    '\u79fb\u9664': { 'en-US': 'Remove', 'ja-JP': '\u524a\u9664' },
    '\u914d\u7f6e\u5df2\u5c31\u7eea': { 'en-US': 'Configuration ready', 'ja-JP': '\u8a2d\u5b9a\u6e08\u307f' },
    '\u8bf7\u6700\u540e\u786e\u8ba4\u6d3b\u52a8\u4fe1\u606f\uff0c\u70b9\u51fb\u201c\u786e\u8ba4\u53d1\u5e03\u201d\u540e\u6d3b\u52a8\u5c06\u8fdb\u5165\u5ba1\u6838\u6d41\u7a0b\u5e76\u5728\u6307\u5b9a\u65f6\u95f4\u81ea\u52a8\u5f00\u542f\u3002': { 'en-US': 'Please confirm the campaign details. After clicking "Confirm Publish", it will enter review and start automatically at the scheduled time.', 'ja-JP': '\u6700\u5f8c\u306b\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u60c5\u5831\u3092\u78ba\u8a8d\u3057\u3001\u300c\u516c\u958b\u78ba\u8a8d\u300d\u3092\u62bc\u3059\u3068\u5be9\u67fb\u30d5\u30ed\u30fc\u306b\u5165\u308a\u3001\u6307\u5b9a\u6642\u523b\u306b\u81ea\u52d5\u958b\u59cb\u3057\u307e\u3059\u3002' },
    '\u6458\u8981\u9884\u89c8': { 'en-US': 'Summary Preview', 'ja-JP': '\u30b5\u30de\u30ea\u30fc\u30d7\u30ec\u30d3\u30e5\u30fc' },
    '\u8d85\u8fc7\u7b80\u5355': { 'en-US': 'Too simple', 'ja-JP': '\u7c21\u5358\u3059\u304e\u308b' },
    '\u4e0a\u4e00\u6b65': { 'en-US': 'Previous Step', 'ja-JP': '\u524d\u306e\u30b9\u30c6\u30c3\u30d7' },
    '\u4e0b\u4e00\u6b65': { 'en-US': 'Next Step', 'ja-JP': '\u6b21\u306e\u30b9\u30c6\u30c3\u30d7' },
    '\u786e\u8ba4\u53d1\u5e03': { 'en-US': 'Confirm Publish', 'ja-JP': '\u516c\u958b\u78ba\u8a8d' },
    '\u5df2\u4fdd\u5b58\u8349\u7a3f': { 'en-US': 'Draft saved', 'ja-JP': '\u8349\u7a3f\u4fdd\u5b58\u6e08\u307f' },
    '\u5df2\u63d0\u4ea4\u53d1\u5e03\uff0c\u8fdb\u5165\u5ba1\u6838\u6d41\u7a0b': { 'en-US': 'Submitted for publishing and entered review', 'ja-JP': '\u516c\u958b\u7533\u8acb\u6e08\u307f\u3067\u5be9\u67fb\u30d5\u30ed\u30fc\u306b\u5165\u308a\u307e\u3057\u305f' },
    '\u5bfc\u51fa\u65b9\u6848': { 'en-US': 'Export Plan', 'ja-JP': '\u65b9\u6848\u3092\u51fa\u529b' },
    '\u8bf7\u5148\u4fdd\u5b58\u8349\u7a3f\u518d\u5bfc\u51fa': { 'en-US': 'Please save the draft before exporting', 'ja-JP': '\u51fa\u529b\u524d\u306b\u8349\u7a3f\u3092\u4fdd\u5b58\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u5df2\u5bfc\u51fa\u6d3b\u52a8\u65b9\u6848 JSON': { 'en-US': 'Exported campaign plan JSON', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u65b9\u6848JSON\u3092\u51fa\u529b\u6e08\u307f' },
    '\u5df2\u52a0\u8f7d\u4e0a\u6b21\u8349\u7a3f': { 'en-US': 'Loaded previous draft', 'ja-JP': '\u524d\u56de\u306e\u8349\u7a3f\u3092\u8aad\u307f\u8fbc\u307f\u6e08\u307f' }
    ,
    '\u65e0\u6cd5\u52a0\u8f7d\u5546\u5bb6\u6570\u636e\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Cannot load merchant data: please sign in first', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u30c7\u30fc\u30bf\u3092\u8aad\u307f\u8fbc\u3081\u307e\u305b\u3093\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u6253\u5f00\u5546\u5bb6\uff1a': { 'en-US': 'Open merchant: ', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u3092\u958b\u304f: ' },
    '\u6253\u5f00\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Open failed: please sign in first', 'ja-JP': '\u958b\u3051\u307e\u305b\u3093\u3067\u3057\u305f\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u67e5\u770b\u8be6\u60c5': { 'en-US': 'View details', 'ja-JP': '\u8a73\u7d30\u3092\u898b\u308b' },
    '\u5df2\u7981\u7528': { 'en-US': 'Disabled', 'ja-JP': '\u7121\u52b9\u5316\u6e08\u307f' },
    '\u5df2\u542f\u7528': { 'en-US': 'Enabled', 'ja-JP': '\u6709\u52b9\u5316\u6e08\u307f' },
    '\u64cd\u4f5c\u5931\u8d25': { 'en-US': 'Operation failed', 'ja-JP': '\u64cd\u4f5c\u5931\u6557' },
    '\u786e\u8ba4\u65b0\u589e': { 'en-US': 'Confirm Add', 'ja-JP': '\u8ffd\u52a0\u3092\u78ba\u8a8d' },
    '\u63d0\u4ea4\u4e2d...': { 'en-US': 'Submitting...', 'ja-JP': '\u9001\u4fe1\u4e2d...' },
    '\u5df2\u5bfc\u51fa merchants.csv': { 'en-US': 'Exported merchants.csv', 'ja-JP': 'merchants.csv\u3092\u30a8\u30af\u30b9\u30dd\u30fc\u30c8\u6e08\u307f' },
    '\u672a\u9009\u62e9\u5546\u5bb6': { 'en-US': 'No merchant selected', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8\u304c\u9078\u629e\u3055\u308c\u3066\u3044\u307e\u305b\u3093' },
    '\u5df2\u4fdd\u5b58': { 'en-US': 'Saved', 'ja-JP': '\u4fdd\u5b58\u6e08\u307f' },
    '\u4fdd\u5b58\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Save failed: please sign in first', 'ja-JP': '\u4fdd\u5b58\u5931\u6557\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u53d6\u6d88': { 'en-US': 'Cancel', 'ja-JP': '\u30ad\u30e3\u30f3\u30bb\u30eb' },
    '\u5546\u5bb6': { 'en-US': 'Merchant', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8' },
    '\u6dfb\u52a0\u66f4\u591a\u5546\u54c1': { 'en-US': 'Add More Products', 'ja-JP': '\u5546\u54c1\u3092\u8ffd\u52a0' },
    '\u5546\u54c1\u7c7b\u522b': { 'en-US': 'Product Category', 'ja-JP': '\u5546\u54c1\u30ab\u30c6\u30b4\u30ea' },
    '\u5546\u54c1\u54c1\u724c': { 'en-US': 'Product Brand', 'ja-JP': '\u5546\u54c1\u30d6\u30e9\u30f3\u30c9' },
    '\u5546\u54c1\u552e\u4ef7': { 'en-US': 'Product Price', 'ja-JP': '\u5546\u54c1\u4fa1\u683c' },
    '\u5212\u7ebf\u4ef7': { 'en-US': 'List Price', 'ja-JP': '\u30ea\u30b9\u30c8\u4fa1\u683c' },
    '\u5e93\u5b58\u72b6\u6001': { 'en-US': 'Stock Status', 'ja-JP': '\u5728\u5eab\u72b6\u614b' },
    '\u91cd\u65b0\u5b9a\u4e49\u4f60\u7684\u667a\u80fd\u751f\u6d3b': { 'en-US': 'Redefine your smart life', 'ja-JP': '\u3042\u306a\u305f\u306e\u30b9\u30de\u30fc\u30c8\u30e9\u30a4\u30d5\u3092\u518d\u5b9a\u7fa9' },
    '\u7f16\u8f91\u5546\u54c1': { 'en-US': 'Edit Product', 'ja-JP': '\u5546\u54c1\u3092\u7de8\u96c6' },
    '\u65e0\u5546\u54c1\u53ef\u7f16\u8f91': { 'en-US': 'No products to edit', 'ja-JP': '\u7de8\u96c6\u3067\u304d\u308b\u5546\u54c1\u306f\u3042\u308a\u307e\u305b\u3093' },
    '\u5546\u54c1\u540d\u79f0': { 'en-US': 'Product Name', 'ja-JP': '\u5546\u54c1\u540d' },
    '\u662f\u5426\u540c\u65f6\u7f16\u8f91\u56fe\u7247URL\u5217\u8868\uff1f\uff08\u786e\u5b9a=\u7f16\u8f91 / \u53d6\u6d88=\u8df3\u8fc7\uff09': { 'en-US': 'Edit image URL list too? (Confirm = edit / Cancel = skip)', 'ja-JP': '\u753b\u50cfURL\u5217\u8868\u3082\u7de8\u96c6\u3057\u307e\u3059\u304b\uff1f\uff08\u78ba\u8a8d=\u7de8\u96c6 / \u53d6\u6d88=\u30b9\u30ad\u30c3\u30d7\uff09' },
    '\u56fe\u7247URL\u5217\u8868\uff08\u7528\u9017\u53f7\u5206\u9694\uff0c\u6700\u591a12\u6761\uff09': { 'en-US': 'Image URL list (comma-separated, max 12)', 'ja-JP': '\u753b\u50cfURL\u5217\u8868\uff08\u30ab\u30f3\u30de\u533a\u5207\u308a\uff0c\u6700\u592712\u4ef6\uff09' },
    '\u5df2\u4fdd\u5b58\u5546\u54c1\u4fe1\u606f': { 'en-US': 'Product information saved', 'ja-JP': '\u5546\u54c1\u60c5\u5831\u3092\u4fdd\u5b58\u6e08\u307f' },
    '\u8bf7\u5148\u521b\u5efa\u5546\u5bb6': { 'en-US': 'Please create a merchant first', 'ja-JP': '\u5148\u306b\u30de\u30fc\u30b1\u30c3\u30c8\u3092\u4f5c\u6210\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u5206\u7c7b': { 'en-US': 'Category', 'ja-JP': '\u30ab\u30c6\u30b4\u30ea' },
    '\u552e\u4ef7': { 'en-US': 'Price', 'ja-JP': '\u4fa1\u683c' },
    '\u54c1\u724c': { 'en-US': 'Brand', 'ja-JP': '\u30d6\u30e9\u30f3\u30c9' },
    '\u4e00\u53e5\u8bdd\u63cf\u8ff0': { 'en-US': 'Short description', 'ja-JP': '\u4e00\u8a00\u8aac\u660e' },
    '\u56fe\u7247URL\uff08\u53ef\u9009\uff0c\u9017\u53f7\u5206\u9694\uff09': { 'en-US': 'Image URL (optional, comma-separated)', 'ja-JP': '\u753b\u50cfURL\uff08\u4efb\u610f\uff0c\u30ab\u30f3\u30de\u533a\u5207\u308a\uff09' },
    '\u5df2\u65b0\u589e\u5546\u54c1': { 'en-US': 'Product added', 'ja-JP': '\u5546\u54c1\u3092\u8ffd\u52a0\u6e08\u307f' },
    '\u65b0\u589e\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Add failed: please sign in first', 'ja-JP': '\u8ffd\u52a0\u5931\u6557\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u5546\u54c1\u56fe\u7247': { 'en-US': 'Product Image', 'ja-JP': '\u5546\u54c1\u753b\u50cf' },
    '\u4e3b\u56fe': { 'en-US': 'Main image', 'ja-JP': '\u30e1\u30a4\u30f3\u753b\u50cf' },
    '\u4fee\u6539\u6587\u6848': { 'en-US': 'Edit copy', 'ja-JP': '\u30b3\u30d4\u30fc\u3092\u7de8\u96c6' },
    '\u65e0\u6cd5\u52a0\u8f7d\u5546\u54c1\u6570\u636e\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Cannot load product data: please sign in first', 'ja-JP': '\u5546\u54c1\u30c7\u30fc\u30bf\u3092\u8aad\u307f\u8fbc\u3081\u307e\u305b\u3093\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u672a\u547d\u540d\u6d3b\u52a8': { 'en-US': 'Untitled campaign', 'ja-JP': '\u672a\u547d\u540d\u30ad\u30e3\u30f3\u30da\u30fc\u30f3' },
    '\u6d3b\u52a8\u540d\u79f0': { 'en-US': 'Campaign Name', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u540d' },
    '\u8bf7\u8f93\u5165\u6d3b\u52a8\u540d\u79f0\uff08\u5982\uff1a\u53cc\u5341\u4e00\u5e74\u5ea6\u5927\u4fc3\uff09': { 'en-US': 'Enter campaign name (e.g. 11.11 annual sale)', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u540d\u3092\u5165\u529b\uff08\u4f8b\uff1a11.11\u5e74\u5ea6\u5927\u4fc3\uff09' },
    '\u5956\u54c1\u540d\u79f0': { 'en-US': 'Prize name', 'ja-JP': '\u7c60\u54c1\u540d' },
    '\u5e93\u5b58': { 'en-US': 'Stock', 'ja-JP': '\u5728\u5eab' },
    '\u6982\u7387(\%)': { 'en-US': 'Probability (%)', 'ja-JP': '\u78ba\u7387(\%)' },
    '\u4e0a\u4e00\u6b65': { 'en-US': 'Previous step', 'ja-JP': '\u524d\u306e\u30b9\u30c6\u30c3\u30d7' },
    '\u4e0b\u4e00\u6b65': { 'en-US': 'Next step', 'ja-JP': '\u6b21\u306e\u30b9\u30c6\u30c3\u30d7' },
    '\u4fdd\u5b58\u8349\u7a3f': { 'en-US': 'Save draft', 'ja-JP': '\u8349\u7a3f\u3092\u4fdd\u5b58' },
    '\u5bfc\u51fa\u65b9\u6848': { 'en-US': 'Export plan', 'ja-JP': '\u65b9\u6848\u3092\u51fa\u529b' },
    '\u5df2\u4fdd\u5b58\u8349\u7a3f': { 'en-US': 'Draft saved', 'ja-JP': '\u8349\u7a3f\u4fdd\u5b58\u6e08\u307f' },
    '\u5df2\u63d0\u4ea4\u53d1\u5e03\uff0c\u8fdb\u5165\u5ba1\u6838\u6d41\u7a0b': { 'en-US': 'Submitted for publishing and entered review', 'ja-JP': '\u516c\u958b\u7533\u8acb\u6e08\u307f\u3067\u5be9\u67fb\u30d5\u30ed\u30fc\u306b\u5165\u308a\u307e\u3057\u305f' },
    '\u53d1\u5e03\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Publish failed: please sign in first', 'ja-JP': '\u516c\u958b\u5931\u6557\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u8bf7\u5148\u4fdd\u5b58\u8349\u7a3f\u518d\u5bfc\u51fa': { 'en-US': 'Please save the draft before exporting', 'ja-JP': '\u51fa\u529b\u524d\u306b\u8349\u7a3f\u3092\u4fdd\u5b58\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u5df2\u5bfc\u51fa\u6d3b\u52a8\u65b9\u6848 JSON': { 'en-US': 'Exported campaign plan JSON', 'ja-JP': '\u30ad\u30e3\u30f3\u30da\u30fc\u30f3\u65b9\u6848JSON\u3092\u51fa\u529b\u6e08\u307f' },
    '\u5df2\u52a0\u8f7d\u4e0a\u6b21\u8349\u7a3f': { 'en-US': 'Loaded previous draft', 'ja-JP': '\u524d\u56de\u306e\u8349\u7a3f\u3092\u8aad\u307f\u8fbc\u307f\u6e08\u307f' },
    '\u4ef7\u683c': { 'en-US': 'Price', 'ja-JP': '\u4fa1\u683c' },
    '\u5546\u5bb6': { 'en-US': 'Merchant', 'ja-JP': '\u30de\u30fc\u30b1\u30c3\u30c8' },
    '\u4fdd\u5b58\u54c1\u724c\u6545\u4e8b': { 'en-US': 'Save brand story', 'ja-JP': '\u30d6\u30e9\u30f3\u30c9\u30b9\u30c8\u30fc\u30ea\u30fc\u3092\u4fdd\u5b58' },
    '\u6dfb\u52a0\u66f4\u591a\u5546\u54c1': { 'en-US': 'Add More Products', 'ja-JP': '\u5546\u54c1\u3092\u8ffd\u52a0' },
    '\u7f16\u8f91\u5546\u54c1': { 'en-US': 'Edit Product', 'ja-JP': '\u5546\u54c1\u3092\u7de8\u96c6' },
    '\u5546\u54c1\u540d\u79f0': { 'en-US': 'Product Name', 'ja-JP': '\u5546\u54c1\u540d' },
    '\u5546\u54c1\u552e\u4ef7': { 'en-US': 'Product Price', 'ja-JP': '\u5546\u54c1\u4fa1\u683c' },
    '\u5e93\u5b58': { 'en-US': 'Stock', 'ja-JP': '\u5728\u5eab' },
    '\u54c1\u724c': { 'en-US': 'Brand', 'ja-JP': '\u30d6\u30e9\u30f3\u30c9' },
    '\u4e00\u53e5\u8bdd\u63cf\u8ff0': { 'en-US': 'Short Description', 'ja-JP': '\u4e00\u8a00\u8aac\u660e' },
    '\u56fe\u7247URL\uff08\u53ef\u9009\uff0c\u9017\u53f7\u5206\u9694\uff09': { 'en-US': 'Image URL (optional, comma-separated)', 'ja-JP': '\u753b\u50cfURL\uff08\u4efb\u610f\uff0c\u30ab\u30f3\u30de\u533a\u5207\u308a\uff09' },
    '\u56fe\u7247URL\u5217\u8868\uff08\u7528\u9017\u53f7\u5206\u9694\uff0c\u6700\u591a12\u6761\uff09': { 'en-US': 'Image URL list (comma-separated, max 12)', 'ja-JP': '\u753b\u50cfURL\u5217\u8868\uff08\u30ab\u30f3\u30de\u533a\u5207\u308a\uff0c\u6700\u592712\u4ef6\uff09' },
    '\u662f\u5426\u540c\u65f6\u7f16\u8f91\u56fe\u7247URL\u5217\u8868\uff1f\uff08\u786e\u5b9a=\u7f16\u8f91 / \u53d6\u6d88=\u8df3\u8fc7\uff09': { 'en-US': 'Edit image URL list too? (Confirm = edit / Cancel = skip)', 'ja-JP': '\u753b\u50cfURL\u5217\u8868\u3082\u7de8\u96c6\u3057\u307e\u3059\u304b\uff1f\uff08\u78ba\u8a8d=\u7de8\u96c6 / \u53d6\u6d88=\u30b9\u30ad\u30c3\u30d7\uff09' },
    '\u5546\u54c1\u56fe\u7247': { 'en-US': 'Product Image', 'ja-JP': '\u5546\u54c1\u753b\u50cf' },
    '\u4e3b\u56fe': { 'en-US': 'Main Image', 'ja-JP': '\u30e1\u30a4\u30f3\u753b\u50cf' },
    '\u65e0\u5546\u54c1\u53ef\u7f16\u8f91': { 'en-US': 'No products to edit', 'ja-JP': '\u7de8\u96c6\u3067\u304d\u308b\u5546\u54c1\u306f\u3042\u308a\u307e\u305b\u3093' },
    '\u8bf7\u5148\u521b\u5efa\u5546\u5bb6': { 'en-US': 'Please create a merchant first', 'ja-JP': '\u5148\u306b\u30de\u30fc\u30b1\u30c3\u30c8\u3092\u4f5c\u6210\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u5546\u54c1\u5206\u7c7b': { 'en-US': 'Product Category', 'ja-JP': '\u5546\u54c1\u30ab\u30c6\u30b4\u30ea' },
    '\u5206\u7c7b': { 'en-US': 'Category', 'ja-JP': '\u30ab\u30c6\u30b4\u30ea' },
    '\u552e\u4ef7': { 'en-US': 'Price', 'ja-JP': '\u4fa1\u683c' },
    '\u4e00\u53e5\u8bdd\u63cf\u8ff0': { 'en-US': 'Short Description', 'ja-JP': '\u4e00\u8a00\u8aac\u660e' },
    '\u5173\u7cfb\u5546\u5bb6': { 'en-US': 'Related Merchant', 'ja-JP': '\u95a2\u9023\u30de\u30fc\u30b1\u30c3\u30c8' },
    '\u5546\u54c1\u54c1\u724c': { 'en-US': 'Product Brand', 'ja-JP': '\u5546\u54c1\u30d6\u30e9\u30f3\u30c9' },
    '\u5546\u54c1\u4ef7\u683c': { 'en-US': 'Product Price', 'ja-JP': '\u5546\u54c1\u4fa1\u683c' },
    '\u65b0\u589e\u5546\u54c1': { 'en-US': 'Add Product', 'ja-JP': '\u5546\u54c1\u3092\u8ffd\u52a0' },
    '\u5df2\u65b0\u589e\u5546\u54c1': { 'en-US': 'Product added', 'ja-JP': '\u5546\u54c1\u3092\u8ffd\u52a0\u6e08\u307f' },
    '\u65b0\u589e\u5931\u8d25\uff1a\u8bf7\u5148\u767b\u5f55': { 'en-US': 'Add failed: please sign in first', 'ja-JP': '\u8ffd\u52a0\u5931\u6557\uff1a\u5148\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u304f\u3060\u3055\u3044' },
    '\u5bfc\u51fa\u65b9\u6848': { 'en-US': 'Export Plan', 'ja-JP': '\u65b9\u6848\u3092\u51fa\u529b' },
    '\u4fdd\u5b58\u8349\u7a3f': { 'en-US': 'Save Draft', 'ja-JP': '\u8349\u7a3f\u3092\u4fdd\u5b58' },
    '\u5956\u54c1\u540d\u79f0': { 'en-US': 'Prize Name', 'ja-JP': '\u7c60\u54c1\u540d' },
    '\u6982\u7387(\%)': { 'en-US': 'Probability (%)', 'ja-JP': '\u78ba\u7387(\%)' },
    '+ \u6dfb\u52a0\u5956\u54c1\u9879': { 'en-US': 'Add Prize Item', 'ja-JP': '\u5956\u54c1\u3092\u8ffd\u52a0' },
    '\u5168\u4f53\u7528\u6237': { 'en-US': 'All Users', 'ja-JP': '\u5168\u3066\u306e\u30e6\u30fc\u30b6\u30fc' },
    '\u786e\u8ba4\u53d1\u5e03': { 'en-US': 'Confirm Publish', 'ja-JP': '\u516c\u958b\u78ba\u8a8d' },
    '\u4e0a\u4e00\u6b65': { 'en-US': 'Previous Step', 'ja-JP': '\u524d\u306e\u30b9\u30c6\u30c3\u30d7' },
    '\u4e0b\u4e00\u6b65': { 'en-US': 'Next Step', 'ja-JP': '\u6b21\u306e\u30b9\u30c6\u30c3\u30d7' }
  };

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

  function writeStoredLanguage(language) {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, normalizeLanguage(language));
    } catch {
      // ignore
    }
  }

  function captureTextOriginal(node, currentValue) {
    if (!TEXT_NODE_ORIGINALS.has(node)) {
      TEXT_NODE_ORIGINALS.set(node, currentValue);
      return;
    }

    // Only refresh the source text when we are back on the default language.
    // This avoids copying translated text back into the "original" slot.
    if (currentLanguage === DEFAULT_LANGUAGE) {
      TEXT_NODE_ORIGINALS.set(node, currentValue);
    }
  }

  function captureAttrOriginal(attrMap, attr, currentValue) {
    if (!Object.prototype.hasOwnProperty.call(attrMap, attr)) {
      attrMap[attr] = currentValue;
      return;
    }

    if (currentLanguage === DEFAULT_LANGUAGE) {
      attrMap[attr] = currentValue;
    }
  }

  // Inject chinese replacements into translations so we get reverse mapping automatically
  CHINESE_REPLACEMENTS.forEach(([enText, zhText]) => {
    if (!TRANSLATIONS[zhText]) TRANSLATIONS[zhText] = {};
    if (!TRANSLATIONS[zhText]['en-US']) TRANSLATIONS[zhText]['en-US'] = enText;
    // Don't auto-translate japanese yet unless we know it
  });

  function translateValue(value, language) {
    let next = value || '';
    
    // Always standardize to base Chinese first so lookup finds the standard keys
    next = applyReplacements(next, CHINESE_REPLACEMENTS);

    if (language === DEFAULT_LANGUAGE) {
      next = applyReplacements(next, getEnglishToChineseReplacements());
      // Apply Chinese specific regex formatting
      return applyReplacements(next, CHINESE_REGEX_REPLACEMENTS);
    }

    // Now fallback to dictionary lookup for english/japanese
    Object.entries(TRANSLATIONS).forEach(([source, targets]) => {
      const translated = targets[language] || (language !== DEFAULT_LANGUAGE ? targets['en-US'] : undefined);
      if (translated && next.includes(source)) next = next.split(source).join(translated);
    });
    
    return next;
  }

  function disconnectLanguageObserver() {
    languageObserver?.disconnect();
  }

  function connectLanguageObserver() {
    if (!languageObserver) {
      languageObserver = new MutationObserver(() => {
        if (isApplyingLanguage) return;
        queueApplyLanguage();
      });
    }
    languageObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label'],
    });
  }


  function applyLanguage(language = currentLanguage) {
    currentLanguage = normalizeLanguage(language);
    document.documentElement.lang = currentLanguage;
    document.documentElement.setAttribute('data-stitch-language', currentLanguage);

    if (isApplyingLanguage) return;
    isApplyingLanguage = true;
    disconnectLanguageObserver();

    try {
      // Call clearMaterialIcons instead of normalizeChineseUI which mutated DOM
      clearMaterialIcons();

      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const textNodes = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const parent = node.parentElement;
        if (!parent) continue;
        if (parent.closest('script, style, code, pre')) continue;
        if (parent.closest('.material-symbols-outlined')) continue;
        textNodes.push(node);
      }

      textNodes.forEach((node) => {
        const currentValue = node.nodeValue || '';
        captureTextOriginal(node, currentValue);
        
        const original = TEXT_NODE_ORIGINALS.get(node) || '';
        const translated = translateValue(original, currentLanguage);
        
        if (currentValue !== translated) {
          node.nodeValue = translated;
        }
      });

      document.querySelectorAll('[placeholder],[title],[aria-label]').forEach((el) => {
        ['placeholder', 'title', 'aria-label'].forEach((attr) => {
          const currentValue = el.getAttribute(attr);
          if (!currentValue) return;

          let attrMap = ELEMENT_ATTR_ORIGINALS.get(el) || {};
          
          if (!ELEMENT_ATTR_ORIGINALS.has(el)) ELEMENT_ATTR_ORIGINALS.set(el, attrMap);

          captureAttrOriginal(attrMap, attr, currentValue);

          const original = attrMap[attr] || currentValue;
          const translated = translateValue(original, currentLanguage);
          
          if (currentValue !== translated) {
            el.setAttribute(attr, translated);
          }
        });
      });

      syncIconButtonLabels(currentLanguage);

      if (!documentTitleOriginal || currentLanguage === DEFAULT_LANGUAGE) {
        documentTitleOriginal = document.title;
      }
      const translatedTitle = translateValue(documentTitleOriginal, currentLanguage);
      if (document.title !== translatedTitle) {
        document.title = translatedTitle;
      }
    } finally {
      isApplyingLanguage = false;
      connectLanguageObserver();
    }
  }

  function queueApplyLanguage(language = currentLanguage) {
    currentLanguage = normalizeLanguage(language);
    if (languageQueued) return;
    languageQueued = true;
    requestAnimationFrame(() => {
      languageQueued = false;
      applyLanguage(currentLanguage);
    });
  }

  let languageBroadcastChannel = null;

  function notifyHostLanguageChange(language = currentLanguage) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'LANGUAGE_CHANGE', language: normalizeLanguage(language) }, '*');
      }
    } catch {
      // ignore cross-context errors
    }
  }

  function notifyOtherTabsLanguageChange(language = currentLanguage) {
    try {
      // 使用 BroadcastChannel 通知其他标签页
      if (languageBroadcastChannel) {
        languageBroadcastChannel.postMessage({ type: 'LANGUAGE_CHANGE', language: normalizeLanguage(language) });
      }
    } catch {
      // ignore errors
    }
  }

  function setupCrossTabLanguageSync() {
    try {
      // 使用 BroadcastChannel API
      if (window.BroadcastChannel) {
        languageBroadcastChannel = new BroadcastChannel('stitch_language_sync');
        languageBroadcastChannel.onmessage = (event) => {
          if (event.data && event.data.type === 'LANGUAGE_CHANGE') {
            const receivedLanguage = normalizeLanguage(event.data.language);
            if (receivedLanguage !== currentLanguage) {
              currentLanguage = receivedLanguage;
              writeStoredLanguage(receivedLanguage);
              queueApplyLanguage(receivedLanguage);
            }
          }
        };
      }

      // 同时监听 storage 事件作为备用方案
      window.addEventListener('storage', (event) => {
        if (event.key === LANGUAGE_STORAGE_KEY && event.newValue) {
          const receivedLanguage = normalizeLanguage(event.newValue);
          if (receivedLanguage !== currentLanguage) {
            currentLanguage = receivedLanguage;
            queueApplyLanguage(receivedLanguage);
          }
        }
      });
    } catch {
      // ignore errors
    }
  }

  async function syncLanguageFromServer() {
    if (!getToken()) return;
    try {
      const res = await api('/api/settings');
      const serverLanguage = normalizeLanguage(res?.settings?.global_language || currentLanguage);
      if (serverLanguage !== currentLanguage) {
        writeStoredLanguage(serverLanguage);
        queueApplyLanguage(serverLanguage);
        notifyHostLanguageChange(serverLanguage);
      }
    } catch {
      // ignore
    }
  }

  window.addEventListener('storage', (event) => {
    if (event.key === 'stitch_token' || event.key === 'auth_token') {
      syncCurrentUserFromServer();
    }
  });

  ensureGlobalStitchUI();
  applyLanguage(currentLanguage);
  queueApplyLanguage(currentLanguage);
  notifyHostLanguageChange(currentLanguage);
  setupCrossTabLanguageSync();
  syncLanguageFromServer();
  syncCurrentUserFromServer();

  // Make bridge available to per-page scripts
  window.Stitch = {
    ...(window.Stitch || {}),
    api,
    toast,
    navigate,
    t(text, language = currentLanguage) {
      return translateValue(text, normalizeLanguage(language));
    },
    getLanguage() {
      return currentLanguage;
    },
    setLanguage(language) {
      const nextLanguage = normalizeLanguage(language);
      writeStoredLanguage(nextLanguage);
      queueApplyLanguage(nextLanguage);
      notifyHostLanguageChange(nextLanguage);
      notifyOtherTabsLanguageChange(nextLanguage);
    },
    applyLanguage() {
      queueApplyLanguage(currentLanguage);
    },
    setToken(token) {
      if (token) localStorage.setItem('stitch_token', token);
      else localStorage.removeItem('stitch_token');
      syncLanguageFromServer();
      syncCurrentUserFromServer();
    },
    getToken,
  };

  // Basic analytics: page_view
  const platform = navigator.userAgent.includes('Windows') ? 'Windows' : 'Web';
  api('/api/analytics/events', {
    method: 'POST',
    body: {
      name: 'page_view',
      path: location.pathname,
      platform,
      status: 'SUCCESS',
      meta: { title: document.title },
    },
  }).catch(() => {});

  // Prevent default on placeholder anchors but keep clicks for scripts
  document.addEventListener('click', (e) => {
    const a = e.target?.closest?.('a[href="#"]');
    if (a) e.preventDefault();
  });
})();
