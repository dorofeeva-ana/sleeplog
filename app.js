'use strict';

// SleepLog: головний файл застосунку.

// Клас SleepRecord: запис про сон (вимога SLF_02).
class SleepRecord {
  constructor(id, date, bedtime, wakeTime, mood) {
    this.id = id;
    this.date = date;         // дата у форматі РРРР-ММ-ДД
    this.bedtime = bedtime;   // час відбою у форматі ГГ:ХХ
    this.wakeTime = wakeTime; // час підйому у форматі ГГ:ХХ
    this.mood = mood;         // самопочуття від 1 до 5
  }

  // Перетворює час «ГГ:ХХ» у хвилини від початку доби.
  // Якщо формат неправильний, повертає null.
  static toMinutes(time) {
    const match = /^(\d{2}):(\d{2})$/.exec(time);
    if (!match) return null;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  }

  // Повертає текст помилки або null, якщо запис коректний.
  getError() {
    if (!this.date) return 'Вкажіть дату.';

    const bed = SleepRecord.toMinutes(this.bedtime);
    const wake = SleepRecord.toMinutes(this.wakeTime);
    if (bed === null) return 'Час відбою вказано неправильно.';
    if (wake === null) return 'Час підйому вказано неправильно.';
    if (bed === wake) return 'Час підйому не може збігатися з часом відбою.';

    const durationMinutes = (wake - bed + 1440) % 1440; // з переходом через північ
    if (durationMinutes > 16 * 60) return 'Тривалість сну не може перевищувати 16 годин.';

    const mood = Number(this.mood);
    if (!Number.isInteger(mood) || mood < 1 || mood > 5) {
      return 'Самопочуття має бути цілим числом від 1 до 5.';
    }
    return null;
  }

  // Запис коректний, якщо помилок немає.
  isValid() {
    return this.getError() === null;
  }
}

// Клас SleepCalculator: розрахунки показників сну (вимоги SLF_03, SLF_04).
class SleepCalculator {
  // Тривалість сну в годинах з урахуванням переходу через північ.
  // Якщо час вказано неправильно, повертає null.
  static duration(record) {
    const bed = SleepRecord.toMinutes(record.bedtime);
    const wake = SleepRecord.toMinutes(record.wakeTime);
    if (bed === null || wake === null) return null;
    const minutes = (wake - bed + 1440) % 1440;
    return minutes / 60;
  }

  // Сонний борг за останні 7 днів у годинах: сума (норма - тривалість).
  // Додатне значення означає борг, від'ємне означає запас сну.
  static sleepDebt(records, norm) {
    if (records.length === 0) return 0;

    const toDay = (record) => new Date(record.date + 'T00:00:00').getTime();
    const dayMs = 24 * 60 * 60 * 1000;
    const latest = Math.max(...records.map(toDay));

    let debt = 0;
    for (const record of records) {
      const daysAgo = Math.round((latest - toDay(record)) / dayMs);
      if (daysAgo > 6) continue; // враховуємо лише 7 днів до останнього запису
      const hours = SleepCalculator.duration(record);
      if (hours === null) continue;
      debt += norm - hours;
    }
    return Math.round(debt * 10) / 10;
  }
}

// Ключі та значення за замовчуванням для localStorage.
const RECORDS_KEY = 'sleeplog.records';
const NORM_KEY = 'sleeplog.norm';
const DEFAULT_NORM = 8;

// Клас Storage: збереження даних у localStorage браузера (вимога SLN_02).
class Storage {
  // Повертає масив записів SleepRecord. Якщо даних немає, повертає [].
  static loadRecords() {
    try {
      const raw = localStorage.getItem(RECORDS_KEY);
      if (!raw) return [];
      return JSON.parse(raw).map(
        (r) => new SleepRecord(r.id, r.date, r.bedtime, r.wakeTime, r.mood)
      );
    } catch (error) {
      return [];
    }
  }

  // Записує весь масив записів у сховище.
  static saveAll(records) {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  }

  // Додає запис або оновлює наявний із тим самим id.
  static saveRecord(record) {
    const records = Storage.loadRecords();
    const index = records.findIndex((r) => r.id === record.id);
    if (index >= 0) {
      records[index] = record;
    } else {
      records.push(record);
    }
    Storage.saveAll(records);
  }

  // Видаляє запис за id.
  static removeRecord(id) {
    Storage.saveAll(Storage.loadRecords().filter((r) => r.id !== id));
  }

  // Повертає норму сну (4-12 годин) або 8 годин за замовчуванням.
  static loadNorm() {
    const value = Number(localStorage.getItem(NORM_KEY));
    return value >= 4 && value <= 12 ? value : DEFAULT_NORM;
  }

  // Зберігає норму сну. Повертає true, якщо значення коректне (4-12).
  static saveNorm(norm) {
    const value = Number(norm);
    if (!Number.isFinite(value) || value < 4 || value > 12) return false;
    localStorage.setItem(NORM_KEY, String(value));
    return true;
  }
}

// Налаштування норми сну (вимога SLF_01).
function initSettings() {
  const input = document.getElementById('norm-input');
  const button = document.getElementById('save-norm');
  const message = document.getElementById('norm-message');

  input.value = Storage.loadNorm();

  button.addEventListener('click', () => {
    if (Storage.saveNorm(input.value)) {
      message.textContent = 'Норму збережено: ' + Storage.loadNorm() + ' год.';
    } else {
      message.textContent = 'Норма має бути числом від 4 до 12 годин.';
    }
  });
}

initSettings();

// Форма додавання запису про сон (вимога SLF_02).

// Перетворює години (число) у текст «Х год Y хв».
function formatDuration(hours) {
  const total = Math.round(hours * 60);
  return Math.floor(total / 60) + ' год ' + (total % 60) + ' хв';
}

// Сьогоднішня дата у форматі РРРР-ММ-ДД за місцевим часом.
function todayString() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

function initAddForm() {
  const form = document.getElementById('record-form');
  const message = document.getElementById('record-message');
  document.getElementById('record-date').value = todayString();

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const record = new SleepRecord(
      String(Date.now()),
      document.getElementById('record-date').value,
      document.getElementById('record-bedtime').value,
      document.getElementById('record-wake').value,
      Number(document.getElementById('record-mood').value)
    );

    const error = record.getError();
    if (error) {
      message.textContent = error;
      return;
    }

    Storage.saveRecord(record);
    message.textContent = 'Запис збережено. Тривалість сну: ' +
      formatDuration(SleepCalculator.duration(record)) + '.';
  });
}

initAddForm();

// Показники, список записів і видалення (вимоги SLF_04, SLF_05).

// Перетворює дату РРРР-ММ-ДД у формат ДД.ММ.РРРР.
function formatDate(date) {
  const parts = date.split('-');
  return parts[2] + '.' + parts[1] + '.' + parts[0];
}

// Повертає записи, відсортовані від найновішого до найстарішого.
function sortedRecords() {
  return Storage.loadRecords().sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.id.localeCompare(a.id);
  });
}

// Показники: норма, остання ніч і сонний борг за 7 днів.
function renderStats() {
  const box = document.getElementById('stats-content');
  box.textContent = '';
  const records = sortedRecords();

  if (records.length === 0) {
    box.textContent = 'Поки немає записів. Додайте перший запис про сон.';
    return;
  }

  const norm = Storage.loadNorm();
  const debt = SleepCalculator.sleepDebt(records, norm);
  const last = records[0];

  const lines = [];
  lines.push('Норма сну: ' + norm + ' год.');
  lines.push('Остання ніч (' + formatDate(last.date) + '): ' +
    formatDuration(SleepCalculator.duration(last)) + '.');
  if (debt > 0) {
    lines.push('Сонний борг за останні 7 днів: ' + String(debt).replace('.', ',') + ' год.');
  } else if (debt < 0) {
    lines.push('Запас сну за останні 7 днів: ' + String(-debt).replace('.', ',') + ' год.');
  } else {
    lines.push('Сонного боргу за останні 7 днів немає.');
  }

  for (const text of lines) {
    const p = document.createElement('p');
    p.textContent = text;
    box.appendChild(p);
  }
}

// Список записів із кнопкою видалення.
function renderRecords() {
  const list = document.getElementById('records-list');
  list.textContent = '';
  const records = sortedRecords();

  if (records.length === 0) {
    const empty = document.createElement('li');
    empty.textContent = 'Записів немає.';
    list.appendChild(empty);
    return;
  }

  for (const record of records) {
    const item = document.createElement('li');
    item.textContent = formatDate(record.date) + ': ' + record.bedtime + ' – ' +
      record.wakeTime + ' (' + formatDuration(SleepCalculator.duration(record)) +
      '), самопочуття ' + record.mood + '. ';

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Видалити';
    button.addEventListener('click', () => {
      if (!confirm('Видалити запис за ' + formatDate(record.date) + '?')) return;
      Storage.removeRecord(record.id);
      renderAll();
    });

    item.appendChild(button);
    list.appendChild(item);
  }
}

function renderAll() {
  renderStats();
  renderRecords();
}

// Оновлюємо показники після додавання запису та після зміни норми.
document.getElementById('record-form').addEventListener('submit', renderAll);
document.getElementById('save-norm').addEventListener('click', renderAll);
renderAll();

// Автономна робота: реєструємо service worker (працює на https та localhost).
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}