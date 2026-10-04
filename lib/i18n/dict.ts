// i18n-словарь: плоские группы ключей (один уровень групп, внутри групп — плоские
// ключи, сами содержащие точки, например "brand.title"). Наполняется в следующих
// задачах; тест lib/i18n/dict.test.ts требует равных наборов ключей en/ru и
// непустых значений. Пустые группы-заготовки содержат плейсхолдер "...", чтобы
// выполнялось правило непустых строк; следующие задачи добавляют реальные ключи
// и убирают плейсхолдер.
export const dict = {
  en: {
    common: { "brand.title": "Workbrew", "lang.switch": "RU", save: "Save", cancel: "Cancel", "footer.copyright": "© {year} Workbrew", "footer.city": "Minsk" },
    nav: { discover: "Discover", myDesk: "My desk", partner: "For venues", admin: "Admin", login: "Log in", register: "Join", logout: "Log out" },
    landing: {
      "hero.headline": "Your office is already open.",
      "hero.sub": "One subscription. 12 restaurants. Quiet tables, fast Wi-Fi, a socket at every seat and bottomless coffee — from 12:00 to 17:00, in the middle of Minsk.",
      "hero.cta": "Get started",
      "how.title": "How it works",
      "how.step1": "Choose a venue on the map",
      "how.step2": "Check in with the table code",
      "how.step3": "Work — coffee is on us",
      "pricing.title": "Plans"
    },
    auth: { "...": "..." },
    discover: { "...": "..." },
    venue: { "...": "..." },
    checkin: { "...": "..." },
    subscribe: { "...": "..." },
    my: { "...": "..." },
    partner: { "...": "..." },
    admin: { "...": "..." }
  },
  ru: {
    common: { "brand.title": "Workbrew", "lang.switch": "EN", save: "Сохранить", cancel: "Отмена", "footer.copyright": "© {year} Workbrew", "footer.city": "Минск" },
    nav: { discover: "Карта", myDesk: "Мой стол", partner: "Заведениям", admin: "Админка", login: "Войти", register: "Начать", logout: "Выйти" },
    landing: {
      "hero.headline": "Ваш офис уже открыт.",
      "hero.sub": "Одна подписка. 12 ресторанов. Тихий стол, быстрый Wi-Fi, розетка у каждого места и кофе без счёта — с 12:00 до 17:00, в центре Минска.",
      "hero.cta": "Начать",
      "how.title": "Как это работает",
      "how.step1": "Выберите место на карте",
      "how.step2": "Зачекиньтесь по коду со стола",
      "how.step3": "Работайте — кофе за счёт подписки",
      "pricing.title": "Тарифы"
    },
    auth: { "...": "..." },
    discover: { "...": "..." },
    venue: { "...": "..." },
    checkin: { "...": "..." },
    subscribe: { "...": "..." },
    my: { "...": "..." },
    partner: { "...": "..." },
    admin: { "...": "..." }
  }
} as const;

export type Dict = (typeof dict)["en"];
