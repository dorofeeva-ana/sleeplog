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
}