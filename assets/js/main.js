import { initTheme } from './theme.js?v=20261114-surface-1';
import { createSoundscape } from './audio.js?v=20261113-signal-audio-4';
import { SITE_ASSETS, resolveAsset } from './site-assets.js?v=20261025-browser-icons-1';

const TAROT_MODULE_URL = './tarot.js?v=20261112-architecture-1';
const ARCHIVE_MODULE_URL = './archive.js?v=20261112-architecture-1';
const CHRONICLES_MODULE_URL = './chronicles.js?v=20261119-scholia-revision-1';
const FAITH_MODULE_URL = './porcine-faith.js?v=20261115-faith-2';
const PORCINE_TRANSLATOR_MODULE_URL = './porcine-translator.js?v=20261122-translator-6';
const PIGLIZA_MODULE_URL = './pigliza.js?v=20261123-pigliza-16';
const EXTRACURRICULAR_MODULE_URL = './extracurricular.js?v=20261119-extra-3';

const ROOM_TITLES = {
  home:'PIGDEX 081 · 维斯珀里昂猪类图鉴',
  specimens:'猪猪图鉴 · PIGDEX 081',
  identify:'猪种鉴定所 · PIGDEX 081',
  tarot:'猪猪塔罗馆 · PIGDEX 081',
  records:'档案室 · PIGDEX 081',
  chronicles:'猪事馆 · PIGDEX 081',
  scholia:'诸科笺注 · PIGDEX 081',
  extracurricular:'课外综合 · PIGDEX 081',
  faith:'猪猪教堂 · PIGDEX 081',
  translator:'猪语翻译器 · PIGDEX 081',
  pigliza:'猪莉莎会客室 · PIGDEX 081',
  legal:'馆舍公约 · PIGDEX 081'
};

const QUOTES = ['“可猫可猪；若必须二选一，仍然是猪。”', '“爸爸爸爸——”', '“咪————”', '“今天已经是明晚了。”', '“蜗牛胜出，芝士沉默。”', '“本猪合格，可以继续抱。”', '“一只宇宙无敌第一可爱萌猪诞生惹。”', '“这不是烧钱，这是文化传播经费。”'];

const FAITH_MEMBER_KEY = 'pigdex-faith-member-v1';

function hasFaithMembership() {
  try { return Boolean(JSON.parse(localStorage.getItem(FAITH_MEMBER_KEY) || 'null')?.active); }
  catch { return false; }
}

function applyFaithMembership() {
  const active = hasFaithMembership();
  document.documentElement.dataset.faithMember = active ? 'true' : 'false';

  const headerFaith = document.querySelector('.site-header [data-room-target="faith"]');
  if (headerFaith) headerFaith.textContent = active ? '猪猪教 · 教籍' : '猪猪教';

  const cardFaith = document.querySelector('.collection-switcher [data-room-target="faith"]');
  if (cardFaith) {
    const title = cardFaith.querySelector('b');
    const meta = cardFaith.querySelector('small');
    if (title) title.textContent = active ? '返回猪猪教堂' : '猪猪教堂';
    if (meta) meta.textContent = active ? '圣词 · 猪谕 · 教籍已立' : '圣词 · 猪谕 · 教籍';
  }

  const mark = document.querySelector('#faithToolbarMark');
  if (mark) mark.hidden = !active || document.body.dataset.room !== 'faith';

  if (document.body.dataset.room === 'faith') {
    const title = document.querySelector('#roomToolbarTitle');
    if (title) title.textContent = active ? '猪猪教堂 · 教籍猪' : '猪猪教堂';
  }
}

function applyAssetOverrides() {
  const favicon = resolveAsset(SITE_ASSETS.favicon, '', document.baseURI);
  if (!favicon) return;
  document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach(link => { link.href = favicon; });
}

function toast(message) {
  const element = document.querySelector('#toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 2200);
}

let archiveReady = false;
let tarotReady = false;
let identityReady = false;
let recordsReady = false;
let chroniclesReady = false;
let faithReady = false;
let translatorReady = false;
let piglizaReady = false;
let extracurricularReady = false;
let archiveLoading = null;
let tarotLoading = null;
let identityLoading = null;
let recordsLoading = null;
let chroniclesLoading = null;
let faithLoading = null;
let translatorLoading = null;
let piglizaLoading = null;
let extracurricularLoading = null;
let archiveController = null;
let roomRequest = 0;

async function initArchive() {
  if (archiveReady) return archiveController;
  if (!archiveLoading) archiveLoading = import(ARCHIVE_MODULE_URL)
    .then(async ({ createArchive, loadSpecimens }) => {
      archiveController = createArchive(await loadSpecimens());
      archiveReady = true;
      return archiveController;
    })
    .catch(error => {
      console.error(error);
      document.querySelector('#specimenGrid').innerHTML = '<p>档案数据加载失败，请稍后重试。</p>';
    })
    .finally(() => { archiveLoading = null; });
  return archiveLoading;
}

async function initTarot() {
  if (tarotReady) return;
  if (!tarotLoading) tarotLoading = import(TAROT_MODULE_URL)
    .then(({ createTarotCabinet }) => {
      createTarotCabinet();
      tarotReady = true;
    })
    .catch(error => {
      console.error(error);
      document.querySelector('#practiceStatus').textContent = '塔罗馆加载失败，请刷新后再试。';
    })
    .finally(() => { tarotLoading = null; });
  return tarotLoading;
}

async function initIdentity() {
  if (identityReady) return;
  if (!identityLoading) identityLoading = Promise.all([
    import('./identity.js?v=20261114-records-2'),
    import(ARCHIVE_MODULE_URL).then(module => module.loadSpecimens())
  ])
    .then(([{ createIdentityOffice }, specimens]) => {
      createIdentityOffice(specimens, toast);
      identityReady = true;
    })
    .catch(error => {
      console.error(error);
      document.querySelector('#identityIntro').innerHTML = '<p>鉴定所档案加载失败，请稍后重试。</p>';
    })
    .finally(() => { identityLoading = null; });
  return identityLoading;
}

async function initRecords() {
  if (recordsReady) return;
  if (!recordsLoading) recordsLoading = Promise.all([
    import('./records.js?v=20261122-pigliza-5'),
    import(ARCHIVE_MODULE_URL).then(module => module.loadSpecimens())
  ]).then(([{ createRecordRoom }, specimens]) => {
    createRecordRoom(specimens);
    recordsReady = true;
  }).catch(error => {
    console.error(error);
    document.querySelector('#activityLedger').innerHTML = '<p class="record-empty">档案室暂时无法打开，请稍后重试。</p>';
  }).finally(() => { recordsLoading = null; });
  return recordsLoading;
}

async function initChronicles() {
  if (chroniclesReady) return;
  if (!chroniclesLoading) chroniclesLoading = import(CHRONICLES_MODULE_URL)
    .then(module => module.initChronicles())
    .then(() => { chroniclesReady = true; })
    .catch(error => {
      console.error(error);
      document.querySelector('#chronicleLoading').textContent = '卷宗暂时无法调阅，请稍后重试。';
    })
    .finally(() => { chroniclesLoading = null; });
  return chroniclesLoading;
}

async function initFaith() {
  if (faithReady) return;
  if (!faithLoading) faithLoading = import(FAITH_MODULE_URL)
    .then(module => module.initPorcineFaith())
    .then(() => { faithReady = true; })
    .catch(error => {
      console.error(error);
      document.querySelector('#faithContent').innerHTML = '<p class="faith-error">圣卷暂时无法展开，请稍后再试。</p>';
    })
    .finally(() => { faithLoading = null; });
  return faithLoading;
}


async function initTranslator() {
  if (translatorReady) return;
  if (!translatorLoading) translatorLoading = import(PORCINE_TRANSLATOR_MODULE_URL)
    .then(module => module.initPorcineTranslator())
    .then(() => { translatorReady = true; })
    .catch(error => {
      console.error(error);
      const output = document.querySelector('#translatorOutput');
      if (output) output.innerHTML = '<p class="translator-placeholder">猪语系统暂时卡壳，请刷新后再试。</p>';
    })
    .finally(() => { translatorLoading = null; });
  return translatorLoading;
}

async function initPiglizaRoom() {
  if (piglizaReady) return;
  if (!piglizaLoading) piglizaLoading = import(PIGLIZA_MODULE_URL)
    .then(module => module.initPigliza())
    .then(() => { piglizaReady = true; })
    .catch(error => {
      console.error(error);
      const status = document.querySelector('#piglizaStatus');
      if (status) status.textContent = '猪莉莎暂时没有成功开机，请刷新后再试。';
    })
    .finally(() => { piglizaLoading = null; });
  return piglizaLoading;
}

async function initExtracurricular() {
  if (extracurricularReady) return;
  if (!extracurricularLoading) extracurricularLoading = import(EXTRACURRICULAR_MODULE_URL)
    .then(module => module.initExtracurricular())
    .then(() => { extracurricularReady = true; })
    .catch(error => {
      console.error(error);
      const list = document.querySelector('#extracurricularList');
      if (list) list.innerHTML = '<p class="chronicle-loading">课外卷暂时无法调阅，请稍后再试。</p>';
    })
    .finally(() => { extracurricularLoading = null; });
  return extracurricularLoading;
}

const ROOM_NAMES = new Set(['tarot', 'specimens', 'identify', 'records', 'chronicles', 'scholia', 'extracurricular', 'faith', 'translator', 'pigliza', 'legal']);

function roomFromLocation() {
  const queryRoom = new URLSearchParams(location.search).get('room');
  if (ROOM_NAMES.has(queryRoom)) return queryRoom;
  const name = location.hash.slice(1);
  if (name.startsWith('legal')) return 'legal';
  return ROOM_NAMES.has(name) ? name : 'home';
}

function roomUrl(room) {
  const url = new URL(location.href);
  if (room === 'home') url.searchParams.delete('room');
  else url.searchParams.set('room', room);
  url.hash = '';
  return `${url.pathname}${url.search}`;
}

async function enterRoom(room, push = true) {
  const request = ++roomRequest;
  const target = ROOM_NAMES.has(room) ? room : 'home';
  const routeChanged = roomFromLocation() !== target;
  const roomNames = { specimens: '猪猪图鉴', identify: '猪种鉴定所', tarot: '宅邸塔罗馆', records: '宅邸档案室', chronicles: '猪事馆', scholia: '诸科笺注', extracurricular: '课外综合', faith: '猪猪教堂', translator: '猪语翻译器', pigliza: '猪莉莎会客室', legal: '宅邸制度文件' };
  if (target === 'specimens') await initArchive();
  if (target === 'tarot') await initTarot();
  if (target === 'identify') await initIdentity();
  if (target === 'records') await initRecords();
  if (target === 'chronicles') initChronicles();
  if (target === 'scholia') await initChronicles();
  if (target === 'extracurricular') await initExtracurricular();
  if (target === 'faith') await initFaith();
  if (target === 'translator') await initTranslator();
  if (target === 'pigliza') await initPiglizaRoom();
  if (request !== roomRequest) return;
  document.body.dataset.room = target;
  if (push && routeChanged) history.pushState({ room: target }, '', roomUrl(target));
  document.title = ROOM_TITLES[target] || ROOM_TITLES.home;
  document.dispatchEvent(new CustomEvent('roomchange', { detail:{ room:target } }));
  const soundscape = document.querySelector('#soundscape');
  const soundscapeHost = document.querySelector(target === 'home' ? '#siteHeader' : '#roomToolbarInner');
  if (soundscape && soundscapeHost && soundscape.parentElement !== soundscapeHost) {
    soundscape.querySelector('.soundscape-menu')?.removeAttribute('open');
    soundscapeHost.append(soundscape);
  }
  document.querySelector('#roomToolbarTitle').textContent = roomNames[target] || '';
  applyFaithMembership();
  document.querySelectorAll('[data-room-target]').forEach(item => item.classList.toggle('is-current', item.dataset.roomTarget === target));
  const deepLink = !push && location.hash.startsWith('#legal-') ? document.getElementById(location.hash.slice(1)) : null;
  if (deepLink) window.setTimeout(() => deepLink.scrollIntoView({ block: 'start' }), 80);
  else window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

// Retry a failed local portrait once, including lazy-loaded and dialog images.
function retryPortrait({ target }) {
  if (!(target instanceof HTMLImageElement)) return;
  const path = target.getAttribute('src');
  if (/^assets\/cards\/[\w-]+\.webp$/.test(path)) target.src = path + '?retry=1';
}

async function main() {
  document.addEventListener('error', retryPortrait, true);
  applyAssetOverrides();
  initTheme(document.querySelector('#themeToggle'), document.querySelector('#signalTrigger'));
  createSoundscape();
  applyFaithMembership();
  const warmRooms = () => {
    import(TAROT_MODULE_URL).catch(() => {});
    initArchive().catch(() => {});
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(warmRooms, { timeout:1200 });
  else window.setTimeout(warmRooms, 650);
  document.querySelector('#pigQuote').textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  document.querySelector('#callPig').addEventListener('click', () => toast('捕获回应：咪———— ୯(*´ω｀*)୬'));
  document.querySelector('#randomPig').addEventListener('click', async event => {
    const button = event.currentTarget;
    const label = button.textContent;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = '捕捉中…';
    try {
      const archive = await initArchive();
      archive?.openRandom();
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.textContent = label;
    }
  });
  document.querySelector('#updatedAt').textContent = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long' }).format(new Date());

  const clearDirectoryPress = item => {
    if (!item) return;
    clearTimeout(item._pressTimer);
    item.classList.remove('is-pressing');
  };

  document.querySelectorAll('.collection-switcher [data-room-target]').forEach(item => {
    item.addEventListener('pointerdown', () => {
      clearTimeout(item._pressTimer);
      item.classList.add('is-pressing');
    });
    item.addEventListener('pointercancel', () => clearDirectoryPress(item));
    item.addEventListener('pointerleave', () => clearDirectoryPress(item));
  });

  document.addEventListener('click', event => {
    const entrance = event.target.closest('[data-room-target]');
    if (!entrance) return;
    event.preventDefault();

    if (entrance.closest('.collection-switcher')) {
      entrance.classList.add('is-pressing');
      entrance._pressTimer = setTimeout(() => {
        clearDirectoryPress(entrance);
        enterRoom(entrance.dataset.roomTarget);
      }, 85);
      return;
    }

    enterRoom(entrance.dataset.roomTarget);
  });
  document.addEventListener('roomrequest', event => enterRoom(event.detail.room));
  document.addEventListener('faithmembershipchange', applyFaithMembership);
  window.addEventListener('popstate', () => enterRoom(roomFromLocation(), false));
  window.addEventListener('hashchange', () => enterRoom(roomFromLocation(), false));
  await enterRoom(roomFromLocation(), false);
}

main();

