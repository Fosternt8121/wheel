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
});

// ---------- Табы ----------
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    document.getElementById(tab.dataset.tab).classList.add('active');
  });
});

// ---------- Колесо ----------
let options = store.get('options', ['прогулка', 'книга', 'позвонить другу', 'убрать полку', 'кино']);
let wheelHistory = store.get('wheelHistory', []);

const optionsList = document.getElementById('optionsList');
const wheelResult = document.getElementById('wheelResult');
const wheelHistoryEl = document.getElementById('wheelHistory');
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const spinBtn = document.getElementById('spinBtn');

const SEGMENT_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b',
  '#10b981', '#06b6d4', '#3b82f6', '#ef4444',
  '#84cc16', '#f97316'
];

let rotation = 0;       // текущий угол
let spinning = false;

function drawWheel() {
  const size = canvas.width;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 8;

  ctx.clearRect(0, 0, size, size);

  if (options.length === 0) {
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

  const segmentAngle = (Math.PI * 2) / options.length;

  options.forEach((opt, i) => {
    const start = i * segmentAngle + rotation;
    const end = start + segmentAngle;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = SEGMENT_COLORS[i % SEGMENT_COLORS.length];
    ctx.fill();

    // Текст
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

  // Обод
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = getCssVar('--border');
  ctx.lineWidth = 4;
  ctx.stroke();
}

function getCssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function truncate(str, n) {
  return str.length > n ? str.slice(0, n - 1) + '…' : str;
}

function renderOptions() {
  optionsList.innerHTML = options.map((opt, i) => `
    <li><span>${escapeHtml(opt)}</span><button class="del" data-i="${i}" aria-label="Удалить">×</button></li>
  `).join('') || '<li style="color:var(--muted)">Пока пусто — добавьте варианты</li>';
  drawWheel();
}

function renderWheelHistory() {
  wheelHistoryEl.innerHTML = wheelHistory.slice(-10).reverse().map(h => `
    <li><span>${escapeHtml(h.text)}</span><span>${h.date}</span></li>
  `).join('') || '<li style="color:var(--muted)">Ещё не крутили</li>';
}

document.getElementById('addOptionForm').addEventListener('submit', e => {
  e.preventDefault();
  const input = document.getElementById('optionInput');
  const val = input.value.trim();
  if (!val || options.includes(val)) return;
  options.push(val);
  store.set('options', options);
  input.value = '';
  renderOptions();
});

optionsList.addEventListener('click', e => {
  if (!e.target.classList.contains('del')) return;
  const i = Number(e.target.dataset.i);
  options.splice(i, 1);
  store.set('options', options);
  renderOptions();
});

spinBtn.addEventListener('click', () => {
  if (spinning || options.length < 2) {
    if (options.length < 2) wheelResult.textContent = 'Добавьте минимум 2 варианта';
    return;
  }
  spinning = true;
  spinBtn.disabled = true;
  wheelResult.textContent = 'Крутим…';

  const duration = 3200;
  const startRotation = rotation;
  const targetRotation = startRotation + Math.PI * 2 * (5 + Math.random() * 3);
  const startTime = performance.now();

  function animate(now) {
    const t = Math.min((now - startTime) / duration, 1);
    const ease = 1 - Math.pow(1 - t, 3); // easeOutCubic
    rotation = startRotation + (targetRotation - startRotation) * ease;
    drawWheel();

    if (t < 1) {
      requestAnimationFrame(animate);
    } else {
      // Определяем победителя
      const segmentAngle = (Math.PI * 2) / options.length;
      // Указатель сверху (-PI/2). Нормализуем угол
      const pointerAngle = ((-Math.PI / 2) - rotation) % (Math.PI * 2);
      const normalized = (pointerAngle + Math.PI * 2) % (Math.PI * 2);
      const index = Math.floor(normalized / segmentAngle) % options.length;
      const chosen = options[index];

      wheelResult.textContent = chosen;
      const today = new Date().toLocaleDateString('ru-RU');
      wheelHistory.push({ text: chosen, date: today });
      store.set('wheelHistory', wheelHistory);
      renderWheelHistory();

      spinning = false;
      spinBtn.disabled = false;
    }
  }
  requestAnimationFrame(animate);
});

renderOptions();
renderWheelHistory();

// ---------- Настроение ----------
let moodEntries = store.get('moodEntries', []);
let selectedMood = null;

const moodScale = document.getElementById('moodScale');
const moodList = document.getElementById('moodList');
const moodStats = document.getElementById('moodStats');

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
});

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

  if (!recent.length) {
    moodStats.innerHTML = '<div style="grid-column:1/-1;color:var(--muted)">Нет данных за 30 дней</div>';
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
}

renderMood();

// ---------- Экспорт / Импорт ----------
document.getElementById('exportBtn').addEventListener('click', () => {
  const data = {
    options: store.get('options', []),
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
    if (data.options) store.set('options', data.options);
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
