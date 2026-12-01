export const STUDIO_TEMPLATES = [
  {
    key: "portfolio",
    titleRu: "Портфолио разработчика",
    titleTg: "Портфолиои барномасоз",
    promptRu: "Сайт-портфолио начинающего программиста: шапка с именем, раздел «Обо мне», навыки, проекты карточками, контакты. Тёмно-синий и золотой цвета.",
    promptTg: "Сайти портфолиои барномасози навкор: сарлавҳа бо ном, «Дар бораи ман», малакаҳо, лоиҳаҳо ҳамчун кортҳо, тамос.",
  },
  {
    key: "landing",
    titleRu: "Лендинг продукта",
    titleTg: "Саҳифаи маҳсулот",
    promptRu: "Посадочная страница для мобильного приложения: hero-блок с кнопкой, три преимущества, отзывы, тарифы, футер.",
    promptTg: "Саҳифаи муаррифии барномаи мобилӣ: блоки асосӣ бо тугма, се бартарӣ, шарҳҳо, нархҳо, поён.",
  },
  {
    key: "cafe",
    titleRu: "Сайт кафе",
    titleTg: "Сайти қаҳвахона",
    promptRu: "Сайт уютного кафе в Душанбе: меню с ценами в сомони, галерея, часы работы, форма бронирования столика.",
    promptTg: "Сайти қаҳвахона дар Душанбе: меню бо нархҳо ба сомонӣ, галерея, соатҳои корӣ, шакли банд кардани миз.",
  },
  {
    key: "blank",
    titleRu: "Пустой проект",
    titleTg: "Лоиҳаи холӣ",
    promptRu: "",
    promptTg: "",
  },
];

export const BLANK = {
  html: '<main class="hero">\n  <h1>Hello, Programming Academy!</h1>\n  <p>Learn. Practice. Create.</p>\n  <button id="btn">Click me</button>\n</main>',
  css: "body { font-family: system-ui, sans-serif; margin: 0; background: #0B1F4B; color: #fff; }\n.hero { min-height: 100vh; display: grid; place-content: center; text-align: center; gap: 12px; }\nbutton { background: #C9A227; border: 0; padding: 12px 24px; border-radius: 10px; font-weight: 700; cursor: pointer; }",
  js: "document.getElementById('btn').addEventListener('click', () => alert('PA Web Studio'));",
};
