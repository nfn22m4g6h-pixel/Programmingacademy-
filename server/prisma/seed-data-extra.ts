/* Additional lessons and tasks, appended after the base curriculum (idempotent: added only if missing). */
import type { LessonSeed, TaskSeed } from "./seed-data.js";

const CPP = "#include <iostream>\nusing namespace std;\n\nint main() {\n    \n    return 0;\n}\n";
const CS = "using System;\n\nclass Program {\n    static void Main() {\n        \n    }\n}\n";
const JS = "const lines = require('fs').readFileSync(0, 'utf8').trim().split('\\n');\n";
const TS = "import { readFileSync } from 'node:fs';\nconst lines: string[] = readFileSync(0, 'utf8').trim().split('\\n');\n";

export const EXTRA: Record<string, { lessons: LessonSeed[]; tasks: TaskSeed[] }> = {
  "cpp-beginner": {
    lessons: [
      { ru: "Операторы и выражения", tg: "Амалгарҳо ва ифодаҳо", min: 20,
        bodyRu: "## Арифметика\n`+ - * / %`. Деление целых чисел отбрасывает дробную часть: `7 / 2 == 3`. Для дробного результата используйте `double`: `7.0 / 2 == 3.5`.\n\n## Сравнение и логика\n`== != < > <= >=`, логические `&&` (и), `||` (или), `!` (не).\n~~~cpp\nbool leap = (y % 4 == 0 && y % 100 != 0) || y % 400 == 0;\n~~~",
        bodyTg: "## Арифметика\n`+ - * / %`. Тақсими ададҳои бутун қисми касриро партофта мешавад: `7 / 2 == 3`. Барои натиҷаи касрӣ `double`-ро истифода баред: `7.0 / 2 == 3.5`.\n\n## Муқоиса ва мантиқ\n`== != < > <= >=`, мантиқии `&&` (ва), `||` (ё), `!` (не).\n~~~cpp\nbool leap = (y % 4 == 0 && y % 100 != 0) || y % 400 == 0;\n~~~",
        code: "#include <iostream>\nusing namespace std;\nint main() {\n    int y; cin >> y;\n    bool leap = (y % 4 == 0 && y % 100 != 0) || y % 400 == 0;\n    cout << (leap ? \"YES\" : \"NO\") << endl;\n}\n" },
      { ru: "Цикл while и обработка цифр", tg: "Даври while ва коркарди рақамҳо", min: 20,
        bodyRu: "## while\nЦикл `while` удобен, когда число повторений заранее неизвестно. Классический пример — разбор числа на цифры:\n~~~cpp\nwhile (n > 0) {\n    int digit = n % 10;  // последняя цифра\n    n /= 10;             // убрать её\n}\n~~~",
        bodyTg: "## while\nДаври `while` вақте қулай аст, ки шумораи такрорҳо пешакӣ маълум нест. Мисоли классикӣ — ҷудо кардани адад ба рақамҳо:\n~~~cpp\nwhile (n > 0) {\n    int digit = n % 10;  // рақами охирин\n    n /= 10;             // онро хориҷ кардан\n}\n~~~" },
    ],
    tasks: [
      { ru: "Високосный год", tg: "Соли кабиса", descRu: "Дан год y (1 ≤ y ≤ 10000). Выведите YES, если год високосный, иначе NO.", descTg: "Сол y дода шудааст (1 ≤ y ≤ 10000). Агар сол кабиса бошад YES, вагарна NO чоп кунед.", starter: CPP,
        tests: [{ input: "2024", expected: "YES" }, { input: "1900", expected: "NO" }, { input: "2000", expected: "YES", hidden: true }, { input: "2023", expected: "NO", hidden: true }] },
    ],
  },
  "cpp-intermediate": {
    lessons: [
      { ru: "Двумерные массивы", tg: "Массивҳои дученака",
        bodyRu: "## Матрицы\n~~~cpp\nvector<vector<int>> a(n, vector<int>(m));\nfor (int i = 0; i < n; i++)\n    for (int j = 0; j < m; j++) cin >> a[i][j];\n~~~\nОбход по строкам `i` и столбцам `j`.",
        bodyTg: "## Матритсаҳо\n~~~cpp\nvector<vector<int>> a(n, vector<int>(m));\nfor (int i = 0; i < n; i++)\n    for (int j = 0; j < m; j++) cin >> a[i][j];\n~~~\nГузариш аз рӯи сатрҳо `i` ва сутунҳо `j`." },
      { ru: "Двоичный поиск", tg: "Ҷустуҷӯи дуӣ",
        bodyRu: "## binary search\nВ отсортированном массиве поиск за O(log n): каждый шаг делит отрезок пополам.\n~~~cpp\nbool found = binary_search(v.begin(), v.end(), x);\nauto it = lower_bound(v.begin(), v.end(), x); // первый элемент >= x\n~~~",
        bodyTg: "## binary search\nДар массиви мураттаб ҷустуҷӯ дар O(log n): ҳар қадам порчаро ду ҳисса мекунад.\n~~~cpp\nbool found = binary_search(v.begin(), v.end(), x);\nauto it = lower_bound(v.begin(), v.end(), x); // аввалин унсури >= x\n~~~" },
    ],
    tasks: [
      { ru: "Сумма строк матрицы", tg: "Ҷамъи сатрҳои матритса", descRu: "Даны n и m, затем матрица n×m. Выведите сумму каждой строки через пробел.", descTg: "n ва m, баъд матритсаи n×m. Ҷамъи ҳар сатрро бо фосила чоп кунед.", starter: CPP,
        tests: [{ input: "2 3\n1 2 3\n4 5 6", expected: "6 15" }, { input: "1 1\n-7", expected: "-7" }, { input: "3 2\n1 1\n2 2\n0 5", expected: "2 4 5", hidden: true }] },
    ],
  },
  "cpp-advanced": {
    lessons: [
      { ru: "Указатели и ссылки", tg: "Ишорагарҳо ва истинодҳо",
        bodyRu: "## Указатели\n`int* p = &x;` хранит адрес `x`, `*p` — значение по адресу. Ссылка `int& r = x;` — другое имя для `x`.\n\nСовременный C++ предпочитает `std::unique_ptr` и `std::vector` вместо ручного `new/delete`.",
        bodyTg: "## Ишорагарҳо\n`int* p = &x;` суроғаи `x`-ро нигоҳ медорад, `*p` — қимат дар суроға. Истинод `int& r = x;` — номи дигари `x`.\n\nC++-и муосир ба ҷои `new/delete`-и дастӣ `std::unique_ptr` ва `std::vector`-ро афзал медонад." },
      { ru: "Рекурсия", tg: "Рекурсия",
        bodyRu: "## Рекурсия\nФункция вызывает саму себя. Нужны **база** (когда остановиться) и **шаг** (сведение к меньшей задаче).\n~~~cpp\nlong long fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }\n~~~",
        bodyTg: "## Рекурсия\nФунксия худашро даъват мекунад. **Асос** (кай қатъ кардан) ва **қадам** (ба масъалаи хурдтар овардан) лозим аст.\n~~~cpp\nlong long fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }\n~~~" },
    ],
    tasks: [
      { ru: "Ханойские башни", tg: "Бурҷҳои Ҳаной", descRu: "Дано n (1 ≤ n ≤ 30). Выведите минимальное число ходов, чтобы перенести башню из n дисков (2^n − 1).", descTg: "n дода шудааст (1 ≤ n ≤ 30). Шумораи камтарини ҳаракатҳоро барои интиқоли бурҷи n диск чоп кунед (2^n − 1).", starter: CPP,
        tests: [{ input: "1", expected: "1" }, { input: "3", expected: "7" }, { input: "30", expected: "1073741823", hidden: true }] },
    ],
  },
  "csharp-beginner": {
    lessons: [
      { ru: "Строки в C#", tg: "Сатрҳо дар C#",
        bodyRu: "## string\n~~~csharp\nstring s = \"Programming\";\nConsole.WriteLine(s.Length);      // 11\nConsole.WriteLine(s.ToUpper());\nConsole.WriteLine($\"Привет, {name}!\"); // интерполяция\n~~~",
        bodyTg: "## string\n~~~csharp\nstring s = \"Programming\";\nConsole.WriteLine(s.Length);      // 11\nConsole.WriteLine(s.ToUpper());\nConsole.WriteLine($\"Салом, {name}!\"); // интерполятсия\n~~~" },
      { ru: "Массивы", tg: "Массивҳо",
        bodyRu: "## Массивы\n~~~csharp\nint[] a = Console.ReadLine().Split(' ').Select(int.Parse).ToArray();\nint max = a.Max();\n~~~\nДля `Select`/`Max` нужен `using System.Linq;`.",
        bodyTg: "## Массивҳо\n~~~csharp\nint[] a = Console.ReadLine().Split(' ').Select(int.Parse).ToArray();\nint max = a.Max();\n~~~\nБарои `Select`/`Max` `using System.Linq;` лозим аст." },
    ],
    tasks: [
      { ru: "Перевернуть строку", tg: "Чаппа кардани сатр", descRu: "Дана строка. Выведите её в обратном порядке.", descTg: "Сатр дода шудааст. Онро бо тартиби баръакс чоп кунед.", starter: CS,
        tests: [{ input: "academy", expected: "ymedaca" }, { input: "abc", expected: "cba" }, { input: "x", expected: "x", hidden: true }] },
    ],
  },
  "csharp-intermediate": {
    lessons: [
      { ru: "Свойства и конструкторы", tg: "Хосиятҳо ва конструкторҳо",
        bodyRu: "## Свойства\n~~~csharp\nclass Student {\n    public string Name { get; }\n    public int Score { get; set; }\n    public Student(string name) { Name = name; }\n}\n~~~",
        bodyTg: "## Хосиятҳо\n~~~csharp\nclass Student {\n    public string Name { get; }\n    public int Score { get; set; }\n    public Student(string name) { Name = name; }\n}\n~~~" },
      { ru: "Сортировка с LINQ", tg: "Мураттабсозӣ бо LINQ",
        bodyRu: "## OrderBy\n~~~csharp\nvar top = students.OrderByDescending(s => s.Score).ThenBy(s => s.Name).Take(3);\n~~~",
        bodyTg: "## OrderBy\n~~~csharp\nvar top = students.OrderByDescending(s => s.Score).ThenBy(s => s.Name).Take(3);\n~~~" },
    ],
    tasks: [
      { ru: "Уникальные числа", tg: "Ададҳои беназир", descRu: "Дана строка чисел через пробел. Выведите уникальные числа по возрастанию через пробел.", descTg: "Сатри ададҳо бо фосила. Ададҳои беназирро бо тартиби афзоиш бо фосила чоп кунед.", starter: CS,
        tests: [{ input: "3 1 3 2 1", expected: "1 2 3" }, { input: "5", expected: "5" }, { input: "-1 -1 0", expected: "-1 0", hidden: true }] },
    ],
  },
  "csharp-advanced": {
    lessons: [
      { ru: "Делегаты и лямбды", tg: "Делегатҳо ва лямбдаҳо",
        bodyRu: "## Func и Action\n~~~csharp\nFunc<int, int> square = x => x * x;\nAction<string> log = msg => Console.WriteLine(msg);\n~~~",
        bodyTg: "## Func ва Action\n~~~csharp\nFunc<int, int> square = x => x * x;\nAction<string> log = msg => Console.WriteLine(msg);\n~~~" },
      { ru: "Стек и проверка скобок", tg: "Стек ва санҷиши қавсҳо",
        bodyRu: "## Stack<T>\nСтек — «последним пришёл, первым ушёл». Открывающую скобку кладём в стек, закрывающую сверяем с вершиной.",
        bodyTg: "## Stack<T>\nСтек — «охирин омада, аввал меравад». Қавси кушодаро ба стек мегузорем, пӯшидаро бо қулла муқоиса мекунем." },
    ],
    tasks: [
      { ru: "Правильные скобки", tg: "Қавсҳои дуруст", descRu: "Дана строка из символов ()[]{}. Выведите YES, если скобки расставлены правильно, иначе NO.", descTg: "Сатр аз аломатҳои ()[]{} иборат аст. Агар қавсҳо дуруст гузошта шуда бошанд YES, вагарна NO чоп кунед.", starter: CS,
        tests: [{ input: "([]{})", expected: "YES" }, { input: "([)]", expected: "NO" }, { input: "((", expected: "NO", hidden: true }, { input: "{[()()]}", expected: "YES", hidden: true }] },
    ],
  },
  html: {
    lessons: [
      { ru: "Списки и таблицы", tg: "Рӯйхатҳо ва ҷадвалҳо",
        bodyRu: "## Списки\n`<ul>` — маркированный, `<ol>` — нумерованный, элементы `<li>`.\n## Таблицы\n~~~html\n<table>\n  <thead><tr><th>Курс</th><th>Уроки</th></tr></thead>\n  <tbody><tr><td>HTML</td><td>5</td></tr></tbody>\n</table>\n~~~",
        bodyTg: "## Рӯйхатҳо\n`<ul>` — бо аломат, `<ol>` — рақамдор, унсурҳо `<li>`.\n## Ҷадвалҳо\n~~~html\n<table>\n  <thead><tr><th>Курс</th><th>Дарсҳо</th></tr></thead>\n  <tbody><tr><td>HTML</td><td>5</td></tr></tbody>\n</table>\n~~~" },
      { ru: "Доступность (a11y)", tg: "Дастрасӣ (a11y)",
        bodyRu: "## Доступность\n- У каждого `<img>` — осмысленный `alt`.\n- Поля формы связаны с `<label>`.\n- Один `<h1>` на странице и логичная иерархия заголовков.\n- Атрибут `lang` у `<html>`.",
        bodyTg: "## Дастрасӣ\n- Ҳар `<img>` бояд `alt`-и пурмазмун дошта бошад.\n- Майдонҳои шакл бо `<label>` пайваст бошанд.\n- Дар саҳифа як `<h1>` ва сохтори мантиқии сарлавҳаҳо.\n- Атрибути `lang` дар `<html>`." },
    ],
    tasks: [
      { ru: "Таблица расписания", tg: "Ҷадвали дарсҳо", descRu: "Создайте таблицу с `<thead>`, заголовками `<th>` и хотя бы одной строкой в `<tbody>`, а также нумерованный список `<ol>`.", descTg: "Ҷадвале бо `<thead>`, сарлавҳаҳои `<th>` ва ҳадди ақал як сатр дар `<tbody>`, инчунин рӯйхати рақамдори `<ol>` созед.", starter: "<!-- ваш HTML / HTML-и шумо -->\n",
        tests: [{ input: "<table", expected: "table" }, { input: "<thead", expected: "thead" }, { input: "<th[\\s>]", expected: "th" }, { input: "<tbody[^>]*>.*<tr", expected: "tbody > tr" }, { input: "<ol[^>]*>.*<li", expected: "ol > li" }] },
    ],
  },
  css: {
    lessons: [
      { ru: "Цвета, шрифты и переменные", tg: "Рангҳо, ҳарфҳо ва тағйирёбандаҳо",
        bodyRu: "## CSS-переменные\n~~~css\n:root { --navy: #0B1F4B; --gold: #C9A227; }\nh1 { color: var(--navy); font-family: Georgia, serif; }\n~~~",
        bodyTg: "## Тағйирёбандаҳои CSS\n~~~css\n:root { --navy: #0B1F4B; --gold: #C9A227; }\nh1 { color: var(--navy); font-family: Georgia, serif; }\n~~~" },
      { ru: "Переходы и анимации", tg: "Гузаришҳо ва аниматсияҳо",
        bodyRu: "## transition и @keyframes\n~~~css\n.btn { transition: transform .2s; }\n.btn:hover { transform: translateY(-2px); }\n@keyframes fade { from { opacity: 0 } to { opacity: 1 } }\n.card { animation: fade .5s ease-out; }\n~~~",
        bodyTg: "## transition ва @keyframes\n~~~css\n.btn { transition: transform .2s; }\n.btn:hover { transform: translateY(-2px); }\n@keyframes fade { from { opacity: 0 } to { opacity: 1 } }\n.card { animation: fade .5s ease-out; }\n~~~" },
    ],
    tasks: [
      { ru: "Анимированная кнопка", tg: "Тугмаи аниматсионӣ", descRu: "Напишите `<style>`: объявите переменную в `:root`, используйте её через `var(...)`, добавьте `transition`, состояние `:hover` и анимацию `@keyframes`.", descTg: "`<style>` нависед: дар `:root` тағйирёбанда эълон кунед, онро тавассути `var(...)` истифода баред, `transition`, ҳолати `:hover` ва аниматсияи `@keyframes` илова кунед.", starter: "<style>\n\n</style>\n<button class=\"btn\">PA</button>\n",
        tests: [{ input: ":root\\s*\\{[^}]*--[\\w-]+\\s*:", expected: ":root --var" }, { input: "var\\(--", expected: "var()" }, { input: "transition\\s*:", expected: "transition" }, { input: ":hover", expected: ":hover" }, { input: "@keyframes", expected: "@keyframes" }] },
    ],
  },
  javascript: {
    lessons: [
      { ru: "Объекты и деструктуризация", tg: "Объектҳо ва деструктуризатсия",
        bodyRu: "## Объекты\n~~~js\nconst student = { name: 'Ali', score: 95 };\nconst { name, score } = student;\nconst copy = { ...student, score: 100 };\n~~~",
        bodyTg: "## Объектҳо\n~~~js\nconst student = { name: 'Ali', score: 95 };\nconst { name, score } = student;\nconst copy = { ...student, score: 100 };\n~~~" },
      { ru: "Асинхронность: Promise и async/await", tg: "Асинхронӣ: Promise ва async/await",
        bodyRu: "## async/await\n~~~js\nasync function load() {\n  try {\n    const res = await fetch('/api/courses');\n    return await res.json();\n  } catch (e) {\n    console.error(e);\n  }\n}\n~~~",
        bodyTg: "## async/await\n~~~js\nasync function load() {\n  try {\n    const res = await fetch('/api/courses');\n    return await res.json();\n  } catch (e) {\n    console.error(e);\n  }\n}\n~~~" },
    ],
    tasks: [
      { ru: "Группировка по оценкам", tg: "Гурӯҳбандӣ аз рӯи баҳо", descRu: "Дано n, затем n строк `имя оценка`. Для каждой оценки по убыванию выведите `оценка: имена` (имена в порядке ввода, через запятую и пробел).", descTg: "n, баъд n сатри `ном баҳо`. Барои ҳар баҳо бо тартиби камшавӣ `баҳо: номҳо` чоп кунед (номҳо бо тартиби воридот, бо вергул ва фосила).", starter: JS,
        tests: [{ input: "4\nAli 5\nSara 4\nBek 5\nNilu 3", expected: "5: Ali, Bek\n4: Sara\n3: Nilu" }, { input: "1\nZara 2", expected: "2: Zara" }, { input: "3\nA 4\nB 4\nC 4", expected: "4: A, B, C", hidden: true }] },
    ],
  },
  typescript: {
    lessons: [
      { ru: "Типы-объединения и литералы", tg: "Навъҳои муттаҳид ва литералҳо",
        bodyRu: "## Discriminated unions\n~~~ts\ntype Shape = { kind: 'circle'; r: number } | { kind: 'rect'; w: number; h: number };\nfunction area(s: Shape) {\n  switch (s.kind) {\n    case 'circle': return Math.PI * s.r ** 2;\n    case 'rect': return s.w * s.h;\n  }\n}\n~~~",
        bodyTg: "## Discriminated unions\n~~~ts\ntype Shape = { kind: 'circle'; r: number } | { kind: 'rect'; w: number; h: number };\nfunction area(s: Shape) {\n  switch (s.kind) {\n    case 'circle': return Math.PI * s.r ** 2;\n    case 'rect': return s.w * s.h;\n  }\n}\n~~~" },
      { ru: "Utility types", tg: "Навъҳои ёрирасон",
        bodyRu: "## Partial, Pick, Record\n~~~ts\ninterface User { id: string; name: string; age: number }\ntype Draft = Partial<User>;\ntype Preview = Pick<User, 'id' | 'name'>;\nconst byId: Record<string, User> = {};\n~~~",
        bodyTg: "## Partial, Pick, Record\n~~~ts\ninterface User { id: string; name: string; age: number }\ntype Draft = Partial<User>;\ntype Preview = Pick<User, 'id' | 'name'>;\nconst byId: Record<string, User> = {};\n~~~" },
    ],
    tasks: [
      { ru: "Площади фигур", tg: "Масоҳати шаклҳо", descRu: "Дано n, затем n строк: `rect w h` или `square a`. Выведите суммарную площадь (целое число).", descTg: "n, баъд n сатр: `rect w h` ё `square a`. Масоҳати умумиро чоп кунед (адади бутун).", starter: TS,
        tests: [{ input: "2\nrect 2 3\nsquare 4", expected: "22" }, { input: "1\nsquare 1", expected: "1" }, { input: "3\nrect 10 10\nrect 1 2\nsquare 3", expected: "111", hidden: true }] },
    ],
  },
  react: {
    lessons: [
      { ru: "Списки и ключи", tg: "Рӯйхатҳо ва калидҳо",
        bodyRu: "## map и key\n~~~jsx\n<ul>\n  {todos.map((t) => <li key={t.id}>{t.text}</li>)}\n</ul>\n~~~\nКлюч должен быть стабильным и уникальным — не используйте индекс, если список меняется.",
        bodyTg: "## map ва key\n~~~jsx\n<ul>\n  {todos.map((t) => <li key={t.id}>{t.text}</li>)}\n</ul>\n~~~\nКалид бояд устувор ва беназир бошад — агар рӯйхат тағйир ёбад, индексро истифода набаред." },
      { ru: "Формы и контролируемые поля", tg: "Шаклҳо ва майдонҳои идорашаванда",
        bodyRu: "## Controlled input\n~~~jsx\nconst [name, setName] = useState('');\n<input value={name} onChange={(e) => setName(e.target.value)} />\n~~~\nСостояние — единственный источник истины для значения поля.",
        bodyTg: "## Controlled input\n~~~jsx\nconst [name, setName] = useState('');\n<input value={name} onChange={(e) => setName(e.target.value)} />\n~~~\nҲолат — ягона манбаи ҳақиқат барои қимати майдон." },
    ],
    tasks: [
      { ru: "Reducer счётчика", tg: "Reducer-и ҳисобкунак", descRu: "Каждая строка — действие: `inc`, `dec`, `reset` или `add N`. Начальное значение 0. Реализуйте reducer и выведите итоговое значение.", descTg: "Ҳар сатр — амал: `inc`, `dec`, `reset` ё `add N`. Қимати ибтидоӣ 0. Reducer-ро амалӣ кунед ва қимати ниҳоиро чоп кунед.",
        starter: "const actions = require('fs').readFileSync(0, 'utf8').trim().split('\\n');\n\nfunction reducer(state, line) {\n  // TODO\n  return state;\n}\n\nconsole.log(actions.reduce(reducer, 0));\n",
        tests: [{ input: "inc\ninc\ndec", expected: "1" }, { input: "add 10\nreset\ninc", expected: "1" }, { input: "add -5\ndec\nadd 3", expected: "-3", hidden: true }] },
    ],
  },
};
