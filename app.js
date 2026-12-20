// ---------- Хранилище ----------
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
};

// ---------- Табы ----------
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.tab).classList.add('active');
  });
});

// ---------- Колесо ----------
let options = store.get('options', ['прогулка', 'книга', 'позвонить другу', 'убрать полку', 'кино']);
let wheelHistory = store.get('wheelHistory', []);

const optionsList = document.getElementById('optionsList');
const wheelResult = document.getElementById('wheelResult');
const wheelHistoryEl = document.getElementById('wheelHistory');

function renderOptions() {
  optionsList.innerHTML = options.map((opt, i) => `
    <li><span>${escapeHtml(opt)}</span><button class="del" data-i="${i}">×</button></li>
  `).join('') || '<li style="color:#94a3b8">Пока пусто — добавьте варианты</li>';
}

function renderWheelHistory() {
  wheelHistoryEl.innerHTML = wheelHistory.slice(-10).reverse().map(h => `
    <li><span>${escapeHtml(h.text)}</span><span>${h.date}</span></li>
  `).join('') || '<li style="color:#94a3b8">Ещё не крутили</li>';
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

document.getElementById('spinBtn').addEventListener('click', () => {
  if (options.length < 2) {
    wheelResult.textContent = 'Добавьте минимум 2 варианта';
    return;
  }
  let ticks = 0;
  const spin = setInterval(() => {
    const random = options[Math.floor(Math.random() * options.length)];
    wheelResult.textContent = random;
    ticks++;
    if (ticks > 12) {
      clearInterval(spin);
      const chosen = options[Math.floor(Math.random() * options.length)];
      wheelResult.textContent = chosen;
      const today = new Date().toLocaleDateString('ru-RU');
      wheelHistory.push({ text: chosen, date: today });
      store.set('wheelHistory', wheelHistory);
      renderWheelHistory();
    }
  }, 70);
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

  const entry = {
    id: Date.now(),
    date: new Date().toISOString().slice(0, 10),
    mood: selectedMood,
    reason,
    note
  };
  moodEntries.push(entry);
  store.set('moodEntries', moodEntries);

  selectedMood = null;
  moodScale.querySelectorAll('button').forEach(b => b.classList.remove('selected'));
  e.target.reset();
  renderMood();
});

function renderMood() {
  // Список
  moodList.innerHTML = moodEntries.slice(-30).reverse().map(m => `
    <li>
      <span>${m.date} · ${'😞😐🙂😄🤩'[m.mood - 1]} ${escapeHtml(m.reason)}</span>
      <span>${m.note ? escapeHtml(m.note) : ''}</span>
    </li>
  `).join('') || '<li style="color:#94a3b8">Записей пока нет</li>';

  // Статистика за последние 30 дней
  const now = new Date();
  const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const recent = moodEntries.filter(m => new Date(m.date) >= cutoff);

  if (!recent.length) {
    moodStats.innerHTML = '<div style="grid-column:1/-1;color:#94a3b8">Нет данных за 30 дней</div>';
    return;
  }

  const avg = (recent.reduce((s, m) => s + m.mood, 0) / recent.length).toFixed(1);
  const byReason = {};
  recent.forEach(m => { byReason[m.reason] = (byReason[m.reason] || 0) + 1; });
  const topReason = Object.entries(byReason).sort((a, b) => b[1] - a[1])[0];

  moodStats.innerHTML = `
    <div><strong>Среднее за 30 дней</strong>${avg}</div>
    <div><strong>Записей</strong>${recent.length}</div>
    <div><strong>Частая причина</strong>${escapeHtml(topReason[0])} (${topReason[1]})</div>
    <div><strong>Хороших дней (4–5)</strong>${recent.filter(m => m.mood >= 4).length}</div>
  `;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, s => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[s]));
}

renderMood();

// ---------- Service Worker ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(console.error);
  });
}
