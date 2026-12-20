// ---------- Хранилище ----------
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
};

const escapeHtml = str => String(str).replace(/[&<>"']/g, s => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[s]));

// ---------- Тема ----------
const root = document.documentElement;
const themeBtn = document.getElementById('themeBtn');
const savedTheme = localStorage.getItem('theme');
const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
root.dataset.theme = savedTheme || (systemDark ? 'dark' : 'light');

themeBtn.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', root.dataset.theme);
  drawWheel();
  drawSparkline();
});

// ---------- Табы ----------
function switchTab(name) {
  document.querySelectorAll('.tab').forEach(t => {
    const active = t.dataset.tab === name;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === name));
}

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => switchTab(tab.dataset.tab));
});

// ---------- Колёса ----------
const DEFAULT_WHEELS = [
  { id: 'weekday', name: 'Будни', options: ['прогулка', 'книга', 'позвонить другу', 'убрать полку', 'кино'] },
  { id: 'weekend', name: 'Выходные', options: ['выезд за город', 'музей', 'готовить новое блюдо', 'встреча с друзьями', 'спорт'] },
  { id: 'food', name: 'Еда', options: ['паста', 'суп', 'салат', 'омлет', 'пельмени'] }
];

let wheels = store.get('wheels', null);
if (!Array.isArray(wheels) || wheels.length < 2 || !wheels[0].id) {
  wheels = DEFAULT_WHEELS;
  store.set('wheels', wheels);
}

let activeWheelId = store.get('activeWheelId', wheels[0].id);
if (!wheels.some(w => w.id === activeWheelId)) {
  activeWheelId = wheels[0].id;
  store.set('activeWheelId', activeWheelId);
}

let wheelHistory = store.get('wheelHistory', []);

const wheelsBar = document.getElementById('wheelsBar');
const optionsList = document.getElementById('optionsList');
const wheelResult = document.getElementById('wheelResult');
const wheelHistoryEl = document.getElementById('wheelHistory');
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const spinBtn = document.getElementById('spinBtn');
const goMoodBtn = document.getElementById('goMoodBtn');

const SEGMENT_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b',
  '#10b981', '#06b6d4', '#3b82f6', '#ef4444',
  '#84cc16', '#f97316'
];

let rotation = 0;
let spinning = false;

function activeWheel() {
  return wheels.find(w => w.id === activeWheelId) || wheels[0];
}

function getCssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function truncate(str, n) {
  return str.length > n ? str.slice(0, n - 1) + '…' : str;
}

function drawWheel() {
  const opts = activeWheel().options;
  const size = canvas.width;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 8;

  ctx.clearRect(0, 0, size, size);

  if (opts.length === 0) {
    ctx.fillStyle = getCssVar('--bg-2');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = getCssVar('--muted');
    ctx.font = '14px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Добавьте варианты', cx, cy + 4);
    return;
  }

  const segmentAngle = (Math.PI * 2) / opts.length;

  opts.forEach((opt, i) => {
    const start = i * segmentAngle + rotation;
    const end = start + segmentAngle;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = SEGMENT_COLORS[i % SEGMENT_COLORS.length];
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + segmentAngle / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = '600 13px system-ui';
    const maxWidth = radius - 36;
    const label = truncate(opt, 16);
    ctx.fillText(label, radius - 16, 4, maxWidth);
    ctx.restore();
  });

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = getCssVar('--border');
  ctx.lineWidth = 4;
  ctx.stroke();
}

function renderWheelsBar() {
  wheelsBar.innerHTML = wheels.map(w => `
    <button class="wheel-chip ${w.id === activeWheelId ? 'active' : ''}" data-id="${w.id}">${escapeHtml(w.name)}</button>
  `).join('');
}

function renderOptions() {
  const opts = activeWheel().options;
  optionsList.innerHTML = opts.map((opt, i) => `
    <li><span>${escapeHtml(opt)}</span><button class="del" data-i="${i}" aria-label="Удалить">×</button></li>
  `).join('') || '<li style="color:var(--muted)">Пока пусто — добавьте варианты</li>';
  drawWheel();
}

function renderWheelHistory() {
  wheelHistoryEl.innerHTML = wheelHistory.slice(-10).reverse().map(h => `
    <li><span>${escapeHtml(h.text)}</span><span>${h.date}</span></li>
  `).join('') || '<li style="color:var(--muted)">Ещё не крутили</li>';
}

wheelsBar.addEventListener('click', e => {
  const chip = e.target.closest('.wheel-chip');
  if (!chip) return;
  activeWheelId = chip.dataset.id;
  store.set('activeWheelId', activeWheelId);
  renderWheelsBar();
  renderOptions();
  wheelResult.textContent = 'Нажмите «Крутить»';
  goMoodBtn.hidden = true;
});

document.getElementById('addOptionForm').addEventListener('submit', e => {
  e.preventDefault();
  const input = document.getElementById('optionInput');
  const val = input.value.trim();
  const opts = activeWheel().options;
  if (!val || opts.includes(val)) return;
  opts.push(val);
  store.set('wheels', wheels);
  input.value = '';
  renderOptions();
});

optionsList.addEventListener('click', e => {
  if (!e.target.classList.contains('del')) return;
  const i = Number(e.target.dataset.i);
  const opts = activeWheel().options;
  opts.splice(i, 1);
  store.set('wheels', wheels);
  renderOptions();
});

spinBtn.addEventListener('click', () => {
  const opts = activeWheel().options;
  if (spinning || opts.length < 2) {
    if (opts.length < 2) wheelResult.textContent = 'Добавьте минимум 2 варианта';
    return;
  }
  spinning = true;
  spinBtn.disabled = true;
  goMoodBtn.hidden = true;
  wheelResult.textContent = 'Крутим…';

  const duration = 3200;
  const startRotation = rotation;
  const targetRotation = startRotation + Math.PI * 2 * (5 + Math.random() * 3);
  const startTime = performance.now();

  function animate(now) {
    const t = Math.min((now - startTime) / duration, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    rotation = startRotation + (targetRotation - startRotation) * ease;
    drawWheel();

    if (t < 1) {
      requestAnimationFrame(animate);
    } else {
      const segmentAngle = (Math.PI * 2) / opts.length;
      const pointerAngle = ((-Math.PI / 2) - rotation) % (Math.PI * 2);
      const normalized = (pointerAngle + Math.PI * 2) % (Math.PI * 2);
      const index = Math.floor(normalized / segmentAngle) % opts.length;
      const chosen = opts[index];

      wheelResult.textContent = chosen;
      const today = new Date().toLocaleDateString('ru-RU');
      wheelHistory.push({ text: chosen, date: today });
      store.set('wheelHistory', wheelHistory);
      renderWheelHistory();

      spinning = false;
      spinBtn.disabled = false;
      goMoodBtn.hidden = false;
    }
  }
  requestAnimationFrame(animate);
});

goMoodBtn.addEventListener('click', () => {
  switchTab('mood');
  document.getElementById('moodReason').focus();
});

renderWheelsBar();
renderOptions();
renderWheelHistory();

// ---------- Настроение ----------
let moodEntries = store.get('moodEntries', []);
let selectedMood = null;

const moodScale = document.getElementById('moodScale');
const moodList = document.getElementById('moodList');
const moodStats = document.getElementById('moodStats');
const weekdayStats = document.getElementById('weekdayStats');
const reasonTops = document.getElementById('reasonTops');
const weekCompare = document.getElementById('weekCompare');
const goWheelBtn = document.getElementById('goWheelBtn');

moodScale.addEventListener('click', e => {
  const btn = e.target.closest('button[data-value]');
  if (!btn) return;
  selectedMood = Number(btn.dataset.value);
  moodScale.querySelectorAll('button').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
});

document.getElementById('moodForm').addEventListener('submit', e => {
  e.preventDefault();
  if (!selectedMood) { alert('Выберите настроение'); return; }
  const reason = document.getElementById('moodReason').value.trim();
  const note = document.getElementById('moodNote').value.trim();
  if (!reason) return;

  moodEntries.push({
    id: Date.now(),
    date: new Date().toISOString().slice(0, 10),
    mood: selectedMood,
    reason,
    note
  });
  store.set('moodEntries', moodEntries);

  selectedMood = null;
  moodScale.querySelectorAll('button').forEach(b => b.classList.remove('selected'));
  e.target.reset();
  renderMood();
  goWheelBtn.hidden = false;
});

goWheelBtn.addEventListener('click', () => {
  switchTab('wheel');
});

function startOfWeek(date) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7; // 0 = Пн
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
}

function averageMoodInRange(entries, from, to) {
  const list = entries.filter(m => {
    const d = new Date(m.date);
    return d >= from && d < to;
  });
  if (!list.length) return null;
  return list.reduce((s, m) => s + m.mood, 0) / list.length;
}

function renderMood() {
  moodList.innerHTML = moodEntries.slice(-30).reverse().map(m => `
    <li>
      <span>${m.date} · ${'😞😐🙂😄🤩'[m.mood - 1]} ${escapeHtml(m.reason)}</span>
      <span>${m.note ? escapeHtml(m.note) : ''}</span>
    </li>
  `).join('') || '<li style="color:var(--muted)">Записей пока нет</li>';

  const now = new Date();
  const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const recent = moodEntries.filter(m => new Date(m.date) >= cutoff);

  // Сравнение недель
  const thisWeekStart = startOfWeek(now);
  const nextWeekStart = new Date(thisWeekStart);
  nextWeekStart.setDate(nextWeekStart.getDate() + 7);
  const lastWeekStart = new Date(thisWeekStart);
  lastWeekStart.setDate(lastWeekStart.getDate() - 7);

  const thisAvg = averageMoodInRange(moodEntries, thisWeekStart, nextWeekStart);
  const lastAvg = averageMoodInRange(moodEntries, lastWeekStart, thisWeekStart);

  function deltaHtml(cur, prev) {
    if (cur == null) return '<span class="wc-delta">нет данных</span>';
    if (prev == null) return '<span class="wc-delta">нет прошлой недели</span>';
    const diff = cur - prev;
    const cls = Math.abs(diff) < 0.05 ? 'same' : diff > 0 ? 'up' : 'down';
    const sign = diff > 0 ? '+' : '';
    const arrow = Math.abs(diff) < 0.05 ? '=' : diff > 0 ? '▲' : '▼';
    return `<span class="wc-delta ${cls}">${arrow} ${sign}${diff.toFixed(1)} к прошлой</span>`;
  }

  weekCompare.innerHTML = `
    <div class="wc-col">
      <h3>Эта неделя</h3>
      <div class="wc-val">${thisAvg != null ? thisAvg.toFixed(1) : '—'}</div>
      ${deltaHtml(thisAvg, lastAvg)}
    </div>
    <div class="wc-col">
      <h3>Прошлая</h3>
      <div class="wc-val">${lastAvg != null ? lastAvg.toFixed(1) : '—'}</div>
      <span class="wc-delta">${lastAvg != null ? 'для сравнения' : 'нет данных'}</span>
    </div>
  `;

  if (!recent.length) {
    moodStats.innerHTML = '<div style="grid-column:1/-1;color:var(--muted)">Нет данных за 30 дней</div>';
    weekdayStats.innerHTML = '<div style="grid-column:1/-1;color:var(--muted)">Нет данных</div>';
    reasonTops.innerHTML = '<div style="color:var(--muted)">Нет данных</div>';
    drawSparkline();
    return;
  }

  const avg = (recent.reduce((s, m) => s + m.mood, 0) / recent.length).toFixed(1);
  const byReason = {};
  recent.forEach(m => { byReason[m.reason] = (byReason[m.reason] || 0) + 1; });
  const topReason = Object.entries(byReason).sort((a, b) => b[1] - a[1])[0];

  moodStats.innerHTML = `
    <div><strong>Среднее</strong>${avg}</div>
    <div><strong>Записей</strong>${recent.length}</div>
    <div><strong>Частая причина</strong>${escapeHtml(topReason[0])} (${topReason[1]})</div>
    <div><strong>Хороших дней</strong>${recent.filter(m => m.mood >= 4).length}</div>
  `;

  const dayNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const daySums = Array(7).fill(0);
  const dayCounts = Array(7).fill(0);
  recent.forEach(m => {
    const d = new Date(m.date);
    const idx = (d.getDay() + 6) % 7;
    daySums[idx] += m.mood;
    dayCounts[idx]++;
  });
  weekdayStats.innerHTML = dayNames.map((name, i) => {
    const val = dayCounts[i] ? (daySums[i] / dayCounts[i]).toFixed(1) : '—';
    return `<div class="day"><strong>${name}</strong><span>${val}</span></div>`;
  }).join('');

  const good = {}, bad = {};
  recent.forEach(m => {
    if (m.mood >= 4) good[m.reason] = (good[m.reason] || 0) + 1;
    if (m.mood <= 2) bad[m.reason] = (bad[m.reason] || 0) + 1;
  });
  const top3 = obj => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const goodList = top3(good);
  const badList = top3(bad);

  reasonTops.innerHTML = `
    <div class="col">
      <h3>Хорошие дни</h3>
      ${goodList.length ? `<ol>${goodList.map(([r, c]) => `<li>${escapeHtml(r)} — ${c}</li>`).join('')}</ol>` : '<span style="color:var(--muted)">—</span>'}
    </div>
    <div class="col">
      <h3>Плохие дни</h3>
      ${badList.length ? `<ol>${badList.map(([r, c]) => `<li>${escapeHtml(r)} — ${c}</li>`).join('')}</ol>` : '<span style="color:var(--muted)">—</span>'}
    </div>
  `;

  drawSparkline();
}

// ---------- Sparkline (плавная кривая) ----------
const sparkCanvas = document.getElementById('moodSpark');
const sparkCtx = sparkCanvas.getContext('2d');

function drawSparkline() {
  const w = sparkCanvas.width;
  const h = sparkCanvas.height;
  sparkCtx.clearRect(0, 0, w, h);

  const now = new Date();
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    days.push(d.toISOString().slice(0, 10));
  }

  const byDate = {};
  moodEntries.forEach(m => {
    byDate[m.date] = byDate[m.date] || [];
    byDate[m.date].push(m.mood);
  });

  const points = days.map((date, i) => {
    const arr = byDate[date];
    const x = (i / (days.length - 1)) * (w - 20) + 10;
    const val = arr ? arr.reduce((s, v) => s + v, 0) / arr.length : null;
    const y = val != null ? h - 10 - ((val - 1) / 4) * (h - 20) : null;
    return { x, y, val };
  });

  // Сетка
  sparkCtx.strokeStyle = getCssVar('--border');
  sparkCtx.lineWidth = 1;
  for (let level = 1; level <= 5; level++) {
    const y = h - 10 - ((level - 1) / 4) * (h - 20);
    sparkCtx.beginPath();
    sparkCtx.moveTo(10, y);
    sparkCtx.lineTo(w - 10, y);
    sparkCtx.globalAlpha = 0.25;
    sparkCtx.stroke();
    sparkCtx.globalAlpha = 1;
  }

  const valid = points.filter(p => p.y != null);
  if (valid.length < 2) {
    sparkCtx.fillStyle = getCssVar('--muted');
    sparkCtx.font = '12px system-ui';
    sparkCtx.textAlign = 'center';
    sparkCtx.fillText('Мало данных для графика', w / 2, h / 2 + 4);
    return;
  }

  // Разбиваем на сегменты (непрерывные участки)
  const segments = [];
  let current = [];
  points.forEach(p => {
    if (p.y == null) {
      if (current.length) { segments.push(current); current = []; }
    } else {
      current.push(p);
    }
  });
  if (current.length) segments.push(current);

  sparkCtx.strokeStyle = getCssVar('--accent');
  sparkCtx.lineWidth = 2;
  sparkCtx.lineJoin = 'round';
  sparkCtx.lineCap = 'round';

  segments.forEach(seg => {
    sparkCtx.beginPath();
    if (seg.length === 1) {
      sparkCtx.arc(seg[0].x, seg[0].y, 2.5, 0, Math.PI * 2);
      sparkCtx.fillStyle = getCssVar('--accent');
      sparkCtx.fill();
      return;
    }

    sparkCtx.moveTo(seg[0].x, seg[0].y);

    // Плавная кривая через средние точки (Catmull-Rom -> Bezier)
    for (let i = 0; i < seg.length - 1; i++) {
      const p0 = seg[i - 1] || seg[i];
      const p1 = seg[i];
      const p2 = seg[i + 1];
      const p3 = seg[i + 2] || p2;

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      sparkCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
    sparkCtx.stroke();
  });

  // Точки
  sparkCtx.fillStyle = getCssVar('--accent-2');
  points.forEach(p => {
    if (p.y == null) return;
    sparkCtx.beginPath();
    sparkCtx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    sparkCtx.fill();
  });
}

renderMood();

// ---------- Экспорт / Импорт ----------
document.getElementById('exportBtn').addEventListener('click', () => {
  const data = {
    wheels: store.get('wheels', []),
    activeWheelId: store.get('activeWheelId', ''),
    wheelHistory: store.get('wheelHistory', []),
    moodEntries: store.get('moodEntries', []),
    exportedAt: new Date().toISOString()
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wheel-mood-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

const importFile = document.getElementById('importFile');
document.getElementById('importBtn').addEventListener('click', () => importFile.click());

importFile.addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.wheels) store.set('wheels', data.wheels);
    if (data.activeWheelId) store.set('activeWheelId', data.activeWheelId);
    if (data.wheelHistory) store.set('wheelHistory', data.wheelHistory);
    if (data.moodEntries) store.set('moodEntries', data.moodEntries);
    location.reload();
  } catch {
    alert('Не удалось прочитать файл');
  }
  importFile.value = '';
});

// ---------- Установка PWA ----------
let deferredPrompt = null;
const installBtn = document.getElementById('installBtn');

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.hidden = false;
});

installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});

window.addEventListener('appinstalled', () => {
  installBtn.hidden = true;
});

// ---------- Service Worker ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(console.error);
  });
}
