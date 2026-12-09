// Sound consent gate: shown first. The click satisfies browsers' user-gesture
// requirement for audio autoplay, then hands off to the welcome splash.
const consentOverlay = document.getElementById('consentOverlay');
const consentEnterSound = document.getElementById('consentEnterSound');
const consentEnterSilent = document.getElementById('consentEnterSilent');
const MUTE_STORAGE_KEY = 'exta-bgm-muted';
const CONSENT_DATE_KEY = 'exta-consent-date';

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function hasChosenToday() {
  try { return localStorage.getItem(CONSENT_DATE_KEY) === todayKey(); } catch (e) { return false; }
}

// Intro / welcome splash: the logo fades in over a dappled-light scene, then fallen leaves swirl up and carry us to the top page
const introOverlay = document.getElementById('introOverlay');
const introBeams = document.getElementById('introBeams');
const introDust = document.getElementById('introDust');
const introLeaves = document.getElementById('introLeaves');
const heroLogoImg = document.querySelector('.hero-logo-img');

const INTRO_SWIRL_AT = 2900;
const INTRO_HIDE_AT = 3700;
const INTRO_LEAVES_END = 7000;

function buildIntroScene() {
  const rand = (min, max) => min + Math.random() * (max - min);
  [12, 38, 64, 86].forEach((x, i) => {
    const beam = document.createElement('div');
    beam.className = 'intro-beam';
    beam.style.left = `${x}%`;
    beam.style.transform = `rotate(${14 + i * 3}deg)`;
    beam.style.animationDelay = `${-i * 1.1}s`;
    introBeams.appendChild(beam);
  });
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('span');
    p.className = 'intro-dust-p';
    p.style.setProperty('--x', `${rand(4, 96)}%`);
    p.style.setProperty('--s', `${rand(3, 7)}px`);
    p.style.setProperty('--d', `${rand(5, 10)}s`);
    p.style.setProperty('--dl', `${-rand(0, 9)}s`);
    introDust.appendChild(p);
  }
  if (!introLeaves) return;
  const colors = ['#8DAA6B', '#6f9a58', '#E0B23A', '#C9A24B', '#4E7A44', '#b7cf8c'];
  for (let i = 0; i < 34; i++) {
    const leaf = document.createElement('span');
    leaf.className = 'intro-leaf';
    leaf.style.setProperty('--x', `${rand(2, 96)}%`);
    leaf.style.setProperty('--b0', `${rand(1, 9)}%`);
    leaf.style.setProperty('--s', `${rand(13, 30)}px`);
    leaf.style.setProperty('--c', colors[i % colors.length]);
    leaf.style.setProperty('--r0', `${rand(-90, 90)}deg`);
    leaf.style.setProperty('--a', `${rand(30, 110)}px`);
    leaf.style.setProperty('--d', `${rand(1.8, 2.8)}s`);
    leaf.style.setProperty('--w', `${rand(0.9, 1.7)}s`);
    leaf.style.setProperty('--dl', `${rand(0, 0.9)}s`);
    introLeaves.appendChild(leaf);
  }
}

function startWelcomeSequence() {
  if (!introOverlay) {
    if (heroLogoImg) heroLogoImg.classList.add('is-revealed');
    return;
  }

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hideDelay = prefersReducedMotion ? 0 : INTRO_HIDE_AT;

  if (!prefersReducedMotion) {
    buildIntroScene();
    introOverlay.classList.add('is-playing');
    if (introLeaves) {
      introLeaves.classList.add('is-ready');
      window.setTimeout(() => {
        introOverlay.classList.add('is-swirl');
        introLeaves.classList.add('is-swirl');
      }, INTRO_SWIRL_AT);
      window.setTimeout(() => introLeaves.remove(), INTRO_LEAVES_END);
    }
  } else if (introLeaves) {
    introLeaves.remove();
  }

  window.setTimeout(() => {
    introOverlay.classList.add('is-hidden');
    document.documentElement.classList.remove('intro-locked');
    if (heroLogoImg) heroLogoImg.classList.add('is-revealed');
  }, hideDelay);

  introOverlay.addEventListener('transitionend', (e) => {
    if (e.target === introOverlay) introOverlay.remove();
  });
}

// Background music: fade in gently once allowed to start, toggle button, remembers mute choice
const bgmAudio = document.getElementById('bgmAudio');
const bgmToggle = document.getElementById('bgmToggle');
let userMuted = true;
let playBgm = () => {};
let playBgmWhenAllowed = () => {};
let pauseBgm = () => {};

if (bgmAudio && bgmToggle) {
  const TARGET_VOLUME = 0.3;
  const FADE_STEP = 0.02;
  const FADE_INTERVAL_MS = 120;

  userMuted = localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  let fadeTimer = null;
  bgmAudio.volume = 0;

  function setToggleState(isPlaying) {
    bgmToggle.classList.toggle('is-playing', isPlaying);
    bgmToggle.setAttribute('aria-pressed', String(isPlaying));
    bgmToggle.setAttribute('aria-label', isPlaying ? 'BGMを停止' : 'BGMを再生');
  }

  function fadeIn() {
    window.clearInterval(fadeTimer);
    bgmAudio.volume = 0;
    fadeTimer = window.setInterval(() => {
      const next = bgmAudio.volume + FADE_STEP;
      if (next >= TARGET_VOLUME) {
        bgmAudio.volume = TARGET_VOLUME;
        window.clearInterval(fadeTimer);
      } else {
        bgmAudio.volume = next;
      }
    }, FADE_INTERVAL_MS);
  }

  playBgm = () => {
    if (document.documentElement.classList.contains('is-maint')) return; // 「Coming Soon」の間は、音楽を流さない
    bgmAudio.play().then(() => {
      fadeIn();
      setToggleState(true);
    }).catch(() => {
      setToggleState(false);
    });
  };

  // Used when the visitor already chose today and no click has happened yet:
  // browsers may block autoplay, so retry on the first real interaction.
  playBgmWhenAllowed = () => {
    if (document.documentElement.classList.contains('is-maint')) return;
    bgmAudio.play().then(() => {
      fadeIn();
      setToggleState(true);
    }).catch(() => {
      setToggleState(false);
      const events = ['click', 'keydown', 'touchend'];
      const resume = (e) => {
        if (e.target.closest && e.target.closest('#bgmToggle')) return;
        events.forEach((name) => window.removeEventListener(name, resume));
        if (!userMuted && bgmAudio.paused) playBgm();
      };
      events.forEach((name) => window.addEventListener(name, resume));
    });
  };

  pauseBgm = () => {
    window.clearInterval(fadeTimer);
    bgmAudio.pause();
    setToggleState(false);
  };

  bgmToggle.addEventListener('click', () => {
    if (bgmAudio.paused) {
      userMuted = false;
      localStorage.setItem(MUTE_STORAGE_KEY, '0');
      playBgm();
    } else {
      userMuted = true;
      localStorage.setItem(MUTE_STORAGE_KEY, '1');
      pauseBgm();
    }
  });
}

// Wire up the consent gate: locks scroll immediately, and only proceeds
// (starting the welcome splash, with or without BGM) once the visitor picks one.
// The choice is remembered for the rest of the day, so it is only asked once per day per device.
if (consentOverlay && consentEnterSound && consentEnterSilent && !hasChosenToday()) {
  document.documentElement.classList.add('intro-locked');

  const proceed = (withSound) => {
    consentOverlay.classList.add('is-hidden');
    userMuted = !withSound;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, withSound ? '0' : '1');
      localStorage.setItem(CONSENT_DATE_KEY, todayKey());
    } catch (e) { /* storage unavailable: asked again next visit */ }
    if (withSound) playBgm();
    startWelcomeSequence();
    window.setTimeout(() => consentOverlay.remove(), 500);
  };

  consentEnterSound.addEventListener('click', () => proceed(true), { once: true });
  consentEnterSilent.addEventListener('click', () => proceed(false), { once: true });

  consentOverlay.addEventListener('transitionend', (e) => {
    if (e.target === consentOverlay) consentOverlay.remove();
  });
} else {
  if (consentOverlay) consentOverlay.remove();
  document.documentElement.classList.add('intro-locked');
  if (!userMuted) playBgmWhenAllowed();
  startWelcomeSequence();
}

// Menu reveal: hidden behind a button until the visitor asks to see it
const menuRevealBtn = document.getElementById('menuRevealBtn');
const menuRevealPanel = document.getElementById('menuRevealPanel');

if (menuRevealBtn && menuRevealPanel) {
  menuRevealBtn.addEventListener('click', () => {
    const isVisible = menuRevealPanel.classList.toggle('is-visible');
    menuRevealBtn.setAttribute('aria-expanded', String(isVisible));
    menuRevealBtn.textContent = isVisible ? 'メニューを閉じる' : 'メニューを表示する';
  });
}

// Header: add solid background once the user scrolls past the hero
const header = document.getElementById('siteHeader');

function updateHeaderState() {
  if (window.scrollY > 40) {
    header.classList.add('is-scrolled');
  } else {
    header.classList.remove('is-scrolled');
  }
}
updateHeaderState();
window.addEventListener('scroll', updateHeaderState);

// Mobile navigation toggle
const navToggle = document.getElementById('navToggle');
const siteNav = document.getElementById('siteNav');

function closeNav() {
  siteNav.classList.remove('is-open');
  navToggle.classList.remove('is-active');
  navToggle.setAttribute('aria-expanded', 'false');
}

navToggle.addEventListener('click', () => {
  const isOpen = siteNav.classList.toggle('is-open');
  navToggle.classList.toggle('is-active', isOpen);
  navToggle.setAttribute('aria-expanded', String(isOpen));
});

siteNav.querySelectorAll('.nav-link').forEach((link) => {
  link.addEventListener('click', closeNav);
});

// Cast / owner profile popup: tapping the round icon opens the profile next to the photo
(function setupProfiles() {
  const profiles = window.EXTA_PROFILES || {};
  const modal = document.getElementById('profileModal');
  if (!modal) return;
  const photo = document.getElementById('profilePhoto');
  const roleEl = document.getElementById('profileRole');
  const nameEl = document.getElementById('profileName');
  const avatarEl = document.getElementById('profileAvatar');
  const messageBlock = document.getElementById('profileMessageBlock');
  let lastTrigger = null;

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // 「｜」は改行してよい位置。<wbr>に置き換えて、文節の途中では改行されないようにする
  function appendPhrases(parent, line) {
    line.split('｜').forEach((part, i) => {
      if (i) parent.append(document.createElement('wbr'));
      parent.append(document.createTextNode(part));
    });
  }

  // パチンコ風の演出（effect: 'pachinko'）: フラッシュ・震え・虹色の文字・光線・飛び散るハート
  let fxTimer = null;
  const HEART_COLORS = ['#ff4d8d', '#ffd23b', '#ff7a3b', '#ffffff', '#ff3b3b'];

  function spawnHearts(row, count) {
    for (let i = 0; i < count; i++) {
      const heart = make('span', 'fx-heart', Math.random() < 0.5 ? '♡' : '♥');
      const angle = Math.random() * Math.PI * 2;
      const dist = 90 + Math.random() * 150;
      heart.style.setProperty('--dx', `${Math.round(Math.cos(angle) * dist)}px`);
      heart.style.setProperty('--dy', `${Math.round(Math.sin(angle) * dist * 0.8 - 20)}px`);
      heart.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 120)}deg`);
      heart.style.setProperty('--dur', `${(0.9 + Math.random() * 0.7).toFixed(2)}s`);
      heart.style.color = HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)];
      heart.style.fontSize = `${(1 + Math.random() * 1.1).toFixed(2)}rem`;
      heart.addEventListener('animationend', () => heart.remove());
      window.setTimeout(() => heart.remove(), 2400); // アニメーションが止まっていても、残らないようにする
      row.append(heart);
    }
  }

  function stopPachinko() {
    window.clearInterval(fxTimer);
    fxTimer = null;
    modal.classList.remove('fx-pachinko');
    modal.querySelectorAll('.fx-heart').forEach((node) => node.remove());
  }

  function startPachinko() {
    const row = messageBlock.querySelector('.profile-row.is-large');
    if (!row) return;
    modal.classList.remove('fx-pachinko');
    void modal.offsetWidth; // 開くたびに、最初から演出をやり直す
    modal.classList.add('fx-pachinko');
    window.setTimeout(() => spawnHearts(row, 22), 250);
    fxTimer = window.setInterval(() => spawnHearts(row, 8), 1500);
  }

  function open(cardName, roleText, trigger) {
    const p = profiles[cardName];
    if (!p) return;
    stopPachinko();
    lastTrigger = trigger;
    // 写真がない人は、写真の枠なしで、文章だけを表示する
    modal.classList.toggle('is-textonly', !p.photo);
    // photoFit: 'full' の人は、写真を切らずに、全体を表示する（写真の縦横比に合わせた枠にする）
    modal.classList.toggle('is-fullphoto', p.photoFit === 'full');
    if (p.photo) {
      photo.src = p.photo;
      photo.alt = `${cardName}のプロフィール写真`;
      // photoPosition: 写真の、どこを枠の中心にするか（切り取られるとき用。例: '50% 80%' = 下寄り）。指定がなければ、CSSの初期値
      photo.style.objectPosition = p.photoPosition || '';
    } else {
      photo.removeAttribute('src');
      photo.alt = '';
    }
    roleEl.textContent = roleText;
    nameEl.textContent = p.name || '';
    if (avatarEl) avatarEl.textContent = p.avatar || ''; // 使用アバターの欄は、いまは画面にない

    messageBlock.replaceChildren();
    const lines = p.message || [];
    if (p.heading === '代表挨拶') {
      messageBlock.append(make('h3', 'profile-heading', p.heading));
      const body = make('div', 'profile-message');
      lines.forEach((line) => { const para = make('p'); appendPhrases(para, line); body.append(para); });
      messageBlock.append(body);
    } else {
      const row = make('div', 'profile-row' + (p.large ? ' is-large' : ''));
      const text = make('dd', '');
      lines.forEach((line, i) => { if (i) text.append(document.createElement('br')); appendPhrases(text, line); });
      row.append(make('dt', '', `${p.heading || 'ひとこと'}：`), text);
      const list = make('dl', 'profile-fields');
      list.append(row);
      messageBlock.append(list);
    }

    modal.hidden = false;
    document.documentElement.classList.add('profile-open');
    modal.querySelector('.profile-card').scrollTop = 0;
    modal.querySelector('.profile-close').focus();
    if (p.effect === 'pachinko' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) startPachinko();
  }

  function close() {
    if (modal.hidden) return;
    stopPachinko();
    modal.hidden = true;
    document.documentElement.classList.remove('profile-open');
    if (lastTrigger) lastTrigger.focus();
  }

  modal.addEventListener('click', (e) => { if (e.target.closest('[data-profile-close]')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  document.querySelectorAll('.cast-card').forEach((card) => {
    const nameNode = card.querySelector('.cast-name');
    const icon = card.querySelector('.cast-photo');
    if (!nameNode || !icon || !profiles[nameNode.textContent.trim()]) return; // no photo / profile yet: leave as is
    const cardName = nameNode.textContent.trim();
    const roleText = (card.querySelector('.cast-role') || {}).textContent || '';
    icon.classList.add('is-clickable');
    icon.setAttribute('role', 'button');
    icon.setAttribute('tabindex', '0');
    icon.setAttribute('aria-label', `${cardName}のプロフィールを見る`);
    icon.addEventListener('click', () => open(cardName, roleText, icon));
    icon.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(cardName, roleText, icon); }
    });
    const hint = make('button', 'profile-hint', 'PROFILE ›');
    hint.type = 'button';
    hint.addEventListener('click', () => open(cardName, roleText, hint));
    nameNode.after(hint);
  });
})();

// Mascot (ロパンくん): fade in when scrolled into view, hop and pop hearts when tapped
(function setupMascot() {
  const section = document.getElementById('mascot');
  const stage = document.getElementById('mascotStage');
  if (!section || !stage) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!reduceMotion && 'IntersectionObserver' in window) {
    section.classList.add('reveal-ready');
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        section.classList.add('is-in');
        observer.disconnect();
      }
    }, { threshold: 0.15 });
    observer.observe(section);
  }

  const POPS = ['♡', '♥', '✦', '♡', '✦'];
  const COLORS = ['#ff7aa8', '#ffd23b', '#ffffff', '#ff9fbd', '#f6e2b2'];

  function pop(count) {
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('span');
      piece.className = 'mascot-pop';
      piece.textContent = POPS[Math.floor(Math.random() * POPS.length)];
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6;
      const distance = 90 + Math.random() * 130;
      piece.style.setProperty('--dx', `${Math.round(Math.cos(angle) * distance)}px`);
      piece.style.setProperty('--dy', `${Math.round(Math.sin(angle) * distance)}px`);
      piece.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 140)}deg`);
      piece.style.setProperty('--dur', `${(0.8 + Math.random() * 0.6).toFixed(2)}s`);
      piece.style.color = COLORS[Math.floor(Math.random() * COLORS.length)];
      piece.style.fontSize = `${(1 + Math.random() * 1.1).toFixed(2)}rem`;
      piece.addEventListener('animationend', () => piece.remove());
      window.setTimeout(() => piece.remove(), 2200);
      stage.append(piece);
    }
  }

  let hopTimer = null;
  stage.addEventListener('click', () => {
    if (!reduceMotion) {
      stage.classList.remove('is-hop');
      void stage.offsetWidth; // 連続でタップしても、毎回、最初から跳ねる
      stage.classList.add('is-hop');
      window.clearTimeout(hopTimer);
      hopTimer = window.setTimeout(() => stage.classList.remove('is-hop'), 800);
    }
    pop(reduceMotion ? 0 : 12);
  });
})();

// 画像の保存を、ひと手間かかるようにする（右クリックのメニューと、ドラッグでの持ち出しを止める）。
// 画面に表示されている画像を完全に守ることはできないので、あくまで簡易的な対策。
(function protectImages() {
  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest('img, .hero-slides, .blob, .cast-photo, .mascot-stage, .profile-photo')) {
      e.preventDefault();
    }
  });
  document.addEventListener('dragstart', (e) => {
    if (e.target.tagName === 'IMG') e.preventDefault();
  });
})();

// 管理画面の設定を読み込んで、次の2つを表示する。
//  1. 「次回営業日」（トップ・来店予約・店舗情報）。未設定のとき、または日付が過ぎたときは「Coming Soon」
//  2. 来店予約の受付状況。人数の上限に達して受付を終了しているときは、予約ボタンを「受付終了」の表示にする
// 通信がうまくいかなかったときは、まちがった案内をしないよう、どちらも何も変えない
(function setupSiteStatus() {
  const url = window.EXTA_API_URL;
  if (!url) return;
  const targets = Array.from(document.querySelectorAll('[data-next-open]'));

  const showNext = (text) => {
    targets.forEach((node) => {
      node.textContent = text;
      const box = node.closest('[data-next-open-box]');
      if (box) {
        box.hidden = false;
        box.classList.remove('is-pending');
      }
    });
  };

  // 管理画面で「Coming Soon」に切り替えているときは、お客様の画面を、その表示だけにする（?preview=1 のタブを除く）
  const applyMaintenance = (on) => {
    let preview = false;
    try {
      preview = sessionStorage.getItem('exta-maint-preview') === '1';
      if (on) localStorage.setItem('exta-maint', String(Date.now()));
      else localStorage.removeItem('exta-maint');
    } catch (e) { /* 保存できない環境でも、表示の切り替えは行う */ }
    const root = document.documentElement;
    if (on && !preview) {
      root.classList.add('is-maint');
      if (typeof pauseBgm === 'function') pauseBgm();
    } else {
      root.classList.remove('is-maint');
    }
  };

  const showReservationClosed = () => {
    document.querySelectorAll('[data-reserve-cta]').forEach((a) => {
      a.textContent = '来店予約：受付終了';
      a.classList.add('is-closed');
    });
    const action = document.querySelector('[data-reserve-action]');
    if (!action) return;
    action.querySelectorAll('.reserve-btn, .reserve-note').forEach((n) => { n.hidden = true; });
    const closed = action.querySelector('.reserve-closed');
    if (closed) closed.hidden = false;
  };

  fetch(url, { cache: 'no-store' })
    .then((res) => res.json())
    .then((data) => {
      if (!data || !data.ok) return;
      applyMaintenance(data.maintenance === true);
      if (data.reservationOpen === false) showReservationClosed();
      if (!targets.length) return;
      const n = data.next;
      if (!n || !/^\d{4}-\d{2}-\d{2}$/.test(n.date) || !/^\d{2}:\d{2}$/.test(n.startTime) || !/^\d{2}:\d{2}$/.test(n.endTime)) {
        showNext('Coming Soon');
        return;
      }
      const [y, m, d] = n.date.split('-').map(Number);
      const dow = '日月火水木金土'.charAt(new Date(Date.UTC(y, m - 1, d)).getUTCDay());
      showNext(`${m}月${d}日（${dow}） ${n.startTime}〜${n.endTime}`);
    })
    .catch(() => { /* 変えないだけ */ });
})();

// お知らせ: 管理画面（スタッフページ）で書いたものを読み込んで、「News」に出す。
//  ・トップには、新しい3件まで。4件以上あるときだけ「すべて見る」ボタンを出す
//  ・1件ずつの詳しい表示（本文・画像）は、ポップアップで開く。「すべて見る」も、同じポップアップ
//  ・読み込めなかったとき、または1件もないときは、「News」を出さない
(function setupNews() {
  const apiUrl = window.EXTA_API_URL;
  const section = document.getElementById('news');
  const modal = document.getElementById('newsModal');
  if (!apiUrl || !section || !modal) return;
  const listEl = document.getElementById('newsList');
  const moreBox = document.getElementById('newsMore');
  const allBtn = document.getElementById('newsAllBtn');
  const sheet = document.getElementById('newsSheetBody');
  const HOME_COUNT = 3;
  let items = [];
  let lastTrigger = null;

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  const dotted = (d) => d.replace(/-/g, '.');
  const isNew = (d) => Date.now() - new Date(`${d}T00:00:00+09:00`).getTime() < 14 * 86400000;

  // 本文: 空の行で段落、改行はそのまま。http(s):// から始まる文字は、リンクにする（それ以外は、ただの文字）
  function appendLinked(parent, line) {
    const re = /https?:\/\/[^\s<>"'）)」』、。]+/g;
    let last = 0;
    let m;
    while ((m = re.exec(line))) {
      if (m.index > last) parent.append(document.createTextNode(line.slice(last, m.index)));
      const a = make('a', 'news-link', m[0]);
      a.href = m[0];
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      parent.append(a);
      last = m.index + m[0].length;
    }
    if (last < line.length) parent.append(document.createTextNode(line.slice(last)));
  }

  function bodyNode(text) {
    const box = make('div', 'news-body');
    text.split(/\n{2,}/).filter((para) => para.trim()).forEach((para) => {
      const p = make('p');
      para.split('\n').forEach((line, i) => {
        if (i) p.append(document.createElement('br'));
        appendLinked(p, line);
      });
      box.append(p);
    });
    return box;
  }

  function dateLine(item) {
    const meta = make('span', 'news-meta');
    const time = make('time', '', dotted(item.date));
    time.dateTime = item.date;
    meta.append(time);
    if (isNew(item.date)) meta.append(make('span', 'news-new', 'NEW'));
    return meta;
  }

  function cardFor(item, fromList) {
    const li = make('li');
    const btn = make('button', 'news-card');
    btn.type = 'button';
    if (item.images[0]) {
      const thumb = make('span', 'news-thumb');
      const img = document.createElement('img');
      img.src = item.images[0];
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      thumb.append(img);
      btn.append(thumb);
    }
    const text = make('span', 'news-text');
    text.append(dateLine(item), make('span', 'news-title', item.title));
    const excerpt = item.body.replace(/\s+/g, ' ').slice(0, 120);
    if (excerpt) text.append(make('span', 'news-excerpt', excerpt));
    btn.append(text, make('span', 'news-arrow', '›'));
    btn.addEventListener('click', (e) => showDetail(item, fromList, e.currentTarget));
    li.append(btn);
    return li;
  }

  function openModal(trigger) {
    if (modal.hidden) {
      lastTrigger = trigger || null;
      modal.hidden = false;
      document.documentElement.classList.add('news-open');
    }
    sheet.scrollTop = 0;
  }

  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    document.documentElement.classList.remove('news-open');
    if (lastTrigger) lastTrigger.focus();
  }

  function showList(trigger) {
    sheet.replaceChildren();
    sheet.append(make('h3', 'news-sheet-title', 'お知らせ'));
    const ul = make('ul', 'news-list');
    items.forEach((item) => ul.append(cardFor(item, true)));
    sheet.append(ul);
    openModal(trigger);
  }

  function showDetail(item, fromList, trigger) {
    sheet.replaceChildren();
    if (items.length > HOME_COUNT) {
      const back = make('button', 'news-back', '‹ お知らせ一覧にもどる');
      back.type = 'button';
      back.addEventListener('click', () => showList(lastTrigger));
      sheet.append(back);
    }
    sheet.append(dateLine(item), make('h3', 'news-detail-title', item.title));
    if (item.body) sheet.append(bodyNode(item.body));
    if (item.images.length) {
      const photos = make('div', 'news-photos');
      item.images.forEach((src) => {
        const a = make('a');
        a.href = src;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        const img = document.createElement('img');
        img.src = src;
        img.alt = '';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        a.append(img);
        photos.append(a);
      });
      sheet.append(photos);
    }
    openModal(fromList ? lastTrigger : trigger);
  }

  function render() {
    listEl.replaceChildren();
    items.slice(0, HOME_COUNT).forEach((item) => listEl.append(cardFor(item, false)));
    moreBox.hidden = items.length <= HOME_COUNT;
    allBtn.textContent = `お知らせをすべて見る（全${items.length}件）`;
    section.hidden = items.length === 0;
    document.querySelectorAll('[data-news-nav]').forEach((n) => { n.hidden = items.length === 0; });
  }

  modal.addEventListener('click', (e) => { if (e.target.closest('[data-news-close]')) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
  allBtn.addEventListener('click', (e) => showList(e.currentTarget));

  fetch(`${apiUrl}${apiUrl.includes('?') ? '&' : '?'}news=1`, { cache: 'no-store' })
    .then((res) => res.json())
    .then((data) => {
      if (!data || !data.ok || !Array.isArray(data.news)) return;
      items = data.news
        .filter((n) => n && typeof n.title === 'string' && n.title && isDate(String(n.date)))
        .map((n) => ({
          date: String(n.date),
          title: n.title,
          body: typeof n.body === 'string' ? n.body : '',
          images: (Array.isArray(n.images) ? n.images : []).filter((u) => typeof u === 'string' && /^https:\/\//.test(u))
        }));
      render();
    })
    .catch(() => { /* 出さないだけ */ });
})();

// キャスト／スタッフの切り替え
(function setupCastTabs() {
  const tabs = Array.from(document.querySelectorAll('.cast-tab'));
  if (!tabs.length) return;

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
    });
  });
})();

// 見た目の調整パネル: アドレスに ?tune=1 を付けたときだけ読み込む（お客様の画面には何も出ない）
if (/[?&]tune(=|&|$)/.test(location.search)) {
  const tuneScript = document.createElement('script');
  tuneScript.src = 'js/tune.js?v=1';
  document.body.append(tuneScript);
}
