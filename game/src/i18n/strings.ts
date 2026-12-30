export const STR = {
  ru: {
    crashed: 'АВАРИЯ',
    bankedTitle: 'ВОЛЬТЫ ЗАБРАНЫ',
    runStats: (score: number, dist: number, cp: number) =>
      `очки: ${score}<br>дистанция: ${dist} м<br>чекпоинтов: ${cp}`,
    banked: (v: number) => `зачислено: <b class="good">+${v} ⚡</b>`,
    burned: (v: number) => `сгорело: <b class="bad">−${v} ⚡</b>`,
    balance: (v: number) => `баланс гаража: ${v} ⚡`,
    best: 'НОВЫЙ РЕКОРД!',
    cpTitle: (n: number) => `ЧЕКПОИНТ ${n}`,
    cpDelta: (v: number) => `+${v} ⚡ за отрезок`,
    cpBank: (v: number) => `под риском: ${v} ⚡`,
    kmh: (v: number) => `${v} км/ч`,
    meters: (v: number) => `${v} м`,
  },
};

export type Strings = typeof STR.ru;
