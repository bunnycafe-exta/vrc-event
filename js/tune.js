// 見た目の調整パネル（ホームページのアドレスの最後に ?tune=1 を付けたときだけ読み込まれる）
//  ・お知らせのポップアップの「×」「スクロールバー」「幅・丸み・余白」を、触って動かして決める
//  ・「設定をコピー」で出る文字を、制作担当に貼ると、サイトに反映される
//  ・この画面で動かした値は、このページを開いている間だけ有効。お客様の画面には、何も影響しない
(function tunePanel() {
  const modal = document.getElementById('newsModal');
  if (!modal || document.getElementById('tunePanel')) return;
  const sheet = modal.querySelector('.news-sheet');
  const body = document.getElementById('newsSheetBody');
  const closeBtn = modal.querySelector('.news-close');

  // ---- パネルの見た目（調整用の道具なので、サイトのデザインとは別）
  const style = document.createElement('style');
  style.textContent = `
    #tunePanel { position: fixed; top: 10px; right: 10px; z-index: 3100; width: 276px; max-height: calc(100vh - 20px); overflow-y: auto;
      padding: 12px 14px 14px; font: 12px/1.5 system-ui, sans-serif; color: #223; background: #fff; border: 1px solid #9ab; border-radius: 12px;
      box-shadow: 0 10px 30px rgba(0,0,0,.35); }
    #tunePanel.is-left { right: auto; left: 10px; }
    #tunePanel h2 { margin: 0 0 6px; font-size: 13px; }
    #tunePanel h3 { margin: 12px 0 4px; padding-top: 8px; font-size: 12px; border-top: 1px solid #dde; }
    #tunePanel p { margin: 0 0 6px; color: #556; }
    #tunePanel label { display: grid; grid-template-columns: 1fr 52px; gap: 2px 8px; align-items: center; margin: 3px 0; }
    #tunePanel label input[type=range] { grid-column: 1 / -1; width: 100%; margin: 0; }
    #tunePanel label b { text-align: right; font-weight: 600; color: #246; }
    #tunePanel .t-color { display: grid; grid-template-columns: 1fr 44px; align-items: center; margin: 4px 0; }
    #tunePanel .t-color input { width: 44px; height: 24px; padding: 0; border: 1px solid #9ab; border-radius: 4px; }
    #tunePanel .t-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    #tunePanel button { padding: 6px 10px; font: inherit; color: #123; background: #eef3f7; border: 1px solid #9ab; border-radius: 6px; cursor: pointer; }
    #tunePanel button.t-main { color: #fff; background: #3d6b3a; border-color: #3d6b3a; }
    #tunePanel textarea { width: 100%; height: 118px; margin-top: 6px; font: 11px/1.4 ui-monospace, monospace; }
    #tunePanel.is-folded > :not(.t-head) { display: none; }
    #tunePanel .t-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
    .news-close.tune-handle { cursor: grab; outline: 2px dashed #e0457b; outline-offset: 3px; touch-action: none; }
    .news-close.tune-handle:active { cursor: grabbing; }
  `;
  document.head.append(style);

  // ---- 調整できる項目
  const RANGES = [
    { key: 'news-w', label: 'ポップアップの幅', min: 360, max: 1100, step: 10, unit: 'px', group: 'ポップアップ' },
    { key: 'news-radius', label: '角の丸み', min: 0, max: 60, step: 1, unit: 'px', group: 'ポップアップ' },
    { key: 'news-pad-x', label: '左右の余白', min: 8, max: 90, step: 1, unit: 'px', group: 'ポップアップ' },
    { key: 'news-img-radius', label: '画像の角の丸み', min: 0, max: 40, step: 1, unit: 'px', group: 'ポップアップ' },
    { key: 'news-close-size', label: '×ボタンの大きさ', min: 24, max: 72, step: 1, unit: 'px', group: '×ボタン（ドラッグでも動かせます）' },
    { key: 'news-close-top', label: '×の位置（上から）', min: -20, max: 120, step: 1, unit: 'px', group: '×ボタン（ドラッグでも動かせます）' },
    { key: 'news-close-right', label: '×の位置（右から）', min: -20, max: 120, step: 1, unit: 'px', group: '×ボタン（ドラッグでも動かせます）' },
    { key: 'news-scroll-w', label: 'スクロールバーの太さ', min: 4, max: 24, step: 1, unit: 'px', group: 'スクロールバー' }
  ];
  const COLORS = [
    { key: 'news-scroll-thumb', label: 'バーの色', group: 'スクロールバー' },
    { key: 'news-scroll-track', label: 'レールの色（うすく表示）', group: 'スクロールバー', alpha: 0.18 }
  ];

  const initial = {};      // 開いた時点の値（「もとにもどす」で使う）
  const inputs = {};       // key -> {input, out}

  const px = (n) => `${Math.round(n)}px`;
  const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const rgbToHex = (r, g, b) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
  const cssVar = (key) => getComputedStyle(modal).getPropertyValue(`--${key}`).trim();

  // 開いた時点の、実際の数値（clamp() の余白などは、計算後の数値を使う）
  function measure(key) {
    if (key === 'news-pad-x') return parseFloat(getComputedStyle(body).paddingLeft) || 30;
    if (key === 'news-close-size') return closeBtn.getBoundingClientRect().width;
    if (key === 'news-close-top') return parseFloat(getComputedStyle(closeBtn).top) || 0;
    if (key === 'news-close-right') return parseFloat(getComputedStyle(closeBtn).right) || 0;
    return parseFloat(cssVar(key)) || 0;
  }

  function colorOf(key) {
    const v = cssVar(key);
    const m = v.match(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
    if (m) return rgbToHex(+m[1], +m[2], +m[3]);
    return /^#[0-9a-f]{6}$/i.test(v) ? v : '#8daa6b';
  }

  // ---- 本文を用意（お知らせがあればそれを開く。なければ見本を入れる）
  function fillSample() {
    const svg = (c) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700"><rect width="1200" height="700" fill="${c}"/></svg>`)}`;
    body.innerHTML = '';
    const meta = document.createElement('span'); meta.className = 'news-meta'; meta.textContent = '2026.12.09';
    const h = document.createElement('h3'); h.className = 'news-detail-title'; h.textContent = '調整用の見本のお知らせ';
    const text = document.createElement('div'); text.className = 'news-body';
    for (let i = 0; i < 4; i += 1) { const p = document.createElement('p'); p.textContent = 'これは調整用の見本の文章です。どのくらいの余白や大きさがよいか、見ながら決めてください。'.repeat(2); text.append(p); }
    const photos = document.createElement('div'); photos.className = 'news-photos';
    ['#8daa6b', '#c9a24d'].forEach((c) => { const img = document.createElement('img'); img.src = svg(c); img.alt = ''; photos.append(img); });
    body.append(meta, h, text, photos);
  }

  function openModal() {
    if (modal.hidden) { modal.hidden = false; document.documentElement.classList.add('news-open'); }
  }

  function prepare() {
    const first = document.querySelector('#newsList .news-card');
    if (first) { first.click(); } else { fillSample(); openModal(); }
  }

  // ---- パネル本体
  const panel = document.createElement('div');
  panel.id = 'tunePanel';
  const head = document.createElement('div'); head.className = 't-head';
  const title = document.createElement('h2'); title.textContent = '見た目の調整（お知らせ）';
  const fold = document.createElement('button'); fold.type = 'button'; fold.textContent = 'たたむ';
  head.append(title, fold);
  panel.append(head);
  const note = document.createElement('p');
  note.textContent = '×ボタンは、ピンクの点線のところを直接つかんで動かせます。決まったら、いちばん下の「設定をコピー」を押して、貼ってください。';
  panel.append(note);

  let lastGroup = '';
  const addGroup = (g) => { if (g !== lastGroup) { const h = document.createElement('h3'); h.textContent = g; panel.append(h); lastGroup = g; } };

  const setVar = (key, value) => modal.style.setProperty(`--${key}`, value);

  RANGES.forEach((r) => {
    addGroup(r.group);
    const label = document.createElement('label');
    const name = document.createElement('span'); name.textContent = r.label;
    const out = document.createElement('b');
    const input = document.createElement('input');
    input.type = 'range'; input.min = r.min; input.max = r.max; input.step = r.step;
    input.addEventListener('input', () => { setVar(r.key, px(input.value)); out.textContent = px(input.value); });
    label.append(name, out, input);
    panel.append(label);
    inputs[r.key] = { input, out, range: r };
  });

  COLORS.forEach((c) => {
    addGroup(c.group);
    const row = document.createElement('div'); row.className = 't-color';
    const name = document.createElement('span'); name.textContent = c.label;
    const input = document.createElement('input'); input.type = 'color';
    input.addEventListener('input', () => {
      if (c.alpha) { const [r, g, b] = hexToRgb(input.value); setVar(c.key, `rgba(${r}, ${g}, ${b}, ${c.alpha})`); } else { setVar(c.key, input.value); }
    });
    row.append(name, input);
    panel.append(row);
    inputs[c.key] = { input, color: c };
  });

  const area = document.createElement('textarea'); area.readOnly = true; area.placeholder = '「設定をコピー」を押すと、ここに出ます';
  const rowBtns = document.createElement('div'); rowBtns.className = 't-row';
  const mk = (text, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (cls) b.className = cls; return b; };
  const bCopy = mk('設定をコピー', 't-main');
  const bReset = mk('もとにもどす');
  const bToggle = mk('ポップアップを閉じる／開く');
  const bSide = mk('パネルを左へ／右へ');
  rowBtns.append(bCopy, bReset, bToggle, bSide);
  panel.append(rowBtns, area);
  document.body.append(panel);

  // 現在の値を、パネルの表示に反映
  function syncInputs() {
    RANGES.forEach((r) => {
      const v = measure(r.key);
      inputs[r.key].input.value = v; inputs[r.key].out.textContent = px(v);
    });
    COLORS.forEach((c) => { inputs[c.key].input.value = colorOf(c.key); });
  }

  function currentCss() {
    const lines = RANGES.map((r) => `  --${r.key}: ${px(inputs[r.key].input.value)};`);
    COLORS.forEach((c) => {
      const v = modal.style.getPropertyValue(`--${c.key}`) || cssVar(c.key);
      lines.push(`  --${c.key}: ${v.trim()};`);
    });
    return `.news-modal {\n${lines.join('\n')}\n}`;
  }

  bCopy.addEventListener('click', async () => {
    const text = currentCss();
    area.value = text;
    area.select();
    try { await navigator.clipboard.writeText(text); bCopy.textContent = 'コピーしました'; } catch { bCopy.textContent = '下の文字をコピーしてください'; }
    setTimeout(() => { bCopy.textContent = '設定をコピー'; }, 2200);
  });

  bReset.addEventListener('click', () => {
    RANGES.concat(COLORS).forEach((x) => modal.style.removeProperty(`--${x.key}`));
    syncInputs();
    area.value = '';
  });

  bToggle.addEventListener('click', () => {
    if (modal.hidden) { prepare(); } else { modal.hidden = true; document.documentElement.classList.remove('news-open'); }
  });
  bSide.addEventListener('click', () => panel.classList.toggle('is-left'));
  fold.addEventListener('click', () => { panel.classList.toggle('is-folded'); fold.textContent = panel.classList.contains('is-folded') ? 'ひらく' : 'たたむ'; });

  // ---- ×ボタンを、直接つかんで動かす（調整中は、押しても閉じない）
  closeBtn.classList.add('tune-handle');
  modal.addEventListener('click', (e) => { if (e.target.closest('.news-close')) { e.stopPropagation(); e.preventDefault(); } }, true);

  let drag = null;
  closeBtn.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, top: measure('news-close-top'), right: measure('news-close-right') };
    closeBtn.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  closeBtn.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const top = drag.top + (e.clientY - drag.y);
    const right = drag.right - (e.clientX - drag.x);
    setVar('news-close-top', px(top));
    setVar('news-close-right', px(right));
    inputs['news-close-top'].input.value = top; inputs['news-close-top'].out.textContent = px(top);
    inputs['news-close-right'].input.value = right; inputs['news-close-right'].out.textContent = px(right);
  });
  const endDrag = () => { drag = null; };
  closeBtn.addEventListener('pointerup', endDrag);
  closeBtn.addEventListener('pointercancel', endDrag);

  // Esc でポップアップが閉じても、パネルは残る。お知らせの読み込みを少し待ってから、開く
  let tries = 0;
  (function waitAndOpen() {
    if (document.querySelector('#newsList .news-card') || tries >= 16) { prepare(); setTimeout(syncInputs, 60); return; }
    tries += 1;
    setTimeout(waitAndOpen, 250);
  })();
  RANGES.forEach((r) => { initial[r.key] = null; });
})();
