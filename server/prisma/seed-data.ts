/* Course catalogue — Russian (ru) and Tajik (tg). Markdown uses ~~~ fences. */
type Lang = "cpp" | "csharp" | "javascript" | "typescript" | "html";
export interface LessonSeed { ru: string; tg: string; bodyRu: string; bodyTg: string; code?: string; min?: number }
export interface TC { input: string; expected: string; hidden?: boolean }
export interface TaskSeed { ru: string; tg: string; descRu: string; descTg: string; starter: string; tests: TC[]; final?: boolean; advanced?: boolean; points?: number }
export interface QuizQ { qRu: string; qTg: string; optionsRu: string[]; optionsTg: string[]; correct: number }
export interface CourseSeed {
  slug: string; track: "CPP" | "CSHARP" | "WEB"; level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "GENERAL"; plan: "FREE" | "PRO";
  ru: string; tg: string; descRu: string; descTg: string; lang: Lang; color: string;
  lessons: LessonSeed[]; tasks: TaskSeed[]; quiz: QuizQ[]; final: QuizQ[];
}

const CPP_MAIN = "#include <iostream>\nusing namespace std;\n\nint main() {\n    // ваш код / коди шумо\n    return 0;\n}\n";
const CS_MAIN = "using System;\n\nclass Program {\n    static void Main() {\n        // ваш код / коди шумо\n    }\n}\n";
const JS_MAIN = "const lines = require('fs').readFileSync(0, 'utf8').trim().split('\\n');\n// ваш код / коди шумо\n";
const TS_MAIN = "import { readFileSync } from 'node:fs';\nconst lines: string[] = readFileSync(0, 'utf8').trim().split('\\n');\n// ваш код / коди шумо\n";

export const COURSES: CourseSeed[] = [
  // ======================= C++ =======================
  {
    slug: "cpp-beginner", track: "CPP", level: "BEGINNER", plan: "FREE", lang: "cpp", color: "#1F4FA3",
    ru: "C++ для начинающих", tg: "C++ барои навомӯзон",
    descRu: "Первые шаги в C++: переменные, ввод-вывод, условия и циклы. Вводный курс — бесплатно.",
    descTg: "Қадамҳои аввал дар C++: тағйирёбандаҳо, воридот ва хуруҷ, шартҳо ва даврҳо. Курси муқаддимавӣ — ройгон.",
    lessons: [
      { ru: "Первая программа", tg: "Барномаи аввал", min: 15,
        bodyRu: "## Здравствуй, мир!\nКаждая программа на C++ начинается с функции `main`. Директива `#include <iostream>` подключает потоки ввода-вывода, а `cout` печатает текст.\n\n~~~cpp\n#include <iostream>\nint main() {\n    std::cout << \"Hello, Programming Academy!\" << std::endl;\n    return 0;\n}\n~~~\n\n**Важно:** каждая инструкция заканчивается точкой с запятой.",
        bodyTg: "## Салом, ҷаҳон!\nҲар як барнома дар C++ аз функсияи `main` оғоз мешавад. Дастури `#include <iostream>` ҷараёнҳои воридот ва хуруҷро пайваст мекунад, `cout` матнро чоп мекунад.\n\n~~~cpp\n#include <iostream>\nint main() {\n    std::cout << \"Hello, Programming Academy!\" << std::endl;\n    return 0;\n}\n~~~\n\n**Муҳим:** ҳар як дастур бо нуқтавергул ба охир мерасад.",
        code: "#include <iostream>\nint main() {\n    std::cout << \"Hello, Programming Academy!\" << std::endl;\n}\n" },
      { ru: "Переменные и ввод", tg: "Тағйирёбандаҳо ва воридот", min: 20,
        bodyRu: "## Переменные\nПеременная — именованная ячейка памяти. Основные типы: `int`, `long long`, `double`, `char`, `bool`, `string`.\n\n~~~cpp\nint a, b;\ncin >> a >> b;      // чтение двух чисел\ncout << a + b;      // вывод суммы\n~~~\n\nДля больших чисел используйте `long long`.",
        bodyTg: "## Тағйирёбандаҳо\nТағйирёбанда — ҳуҷраи номдори хотира. Навъҳои асосӣ: `int`, `long long`, `double`, `char`, `bool`, `string`.\n\n~~~cpp\nint a, b;\ncin >> a >> b;      // хондани ду адад\ncout << a + b;      // чопи ҷамъ\n~~~\n\nБарои ададҳои калон `long long`-ро истифода баред.",
        code: "#include <iostream>\nusing namespace std;\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << a + b << endl;\n}\n" },
      { ru: "Условия и циклы", tg: "Шартҳо ва даврҳо", min: 25,
        bodyRu: "## if / else\n~~~cpp\nif (x % 2 == 0) cout << \"even\"; else cout << \"odd\";\n~~~\n## Цикл for\n~~~cpp\nfor (int i = 1; i <= n; i++) sum += i;\n~~~\n## Цикл while\nВыполняется, пока условие истинно.",
        bodyTg: "## if / else\n~~~cpp\nif (x % 2 == 0) cout << \"even\"; else cout << \"odd\";\n~~~\n## Даври for\n~~~cpp\nfor (int i = 1; i <= n; i++) sum += i;\n~~~\n## Даври while\nТо даме ки шарт дуруст аст, иҷро мешавад.",
        code: "#include <iostream>\nusing namespace std;\nint main() {\n    int n; cin >> n;\n    long long s = 0;\n    for (int i = 1; i <= n; i++) s += i;\n    cout << s << endl;\n}\n" },
    ],
    tasks: [
      { ru: "Сумма двух чисел", tg: "Ҷамъи ду адад", descRu: "Даны два целых числа a и b (|a|,|b| ≤ 10^12). Выведите их сумму.", descTg: "Ду адади бутуни a ва b дода шудааст (|a|,|b| ≤ 10^12). Ҷамъи онҳоро чоп кунед.", starter: CPP_MAIN,
        tests: [{ input: "2 3", expected: "5" }, { input: "-7 10", expected: "3" }, { input: "3000000000 1000000000000", expected: "1003000000000", hidden: true }] },
      { ru: "Чётное или нечётное", tg: "Ҷуфт ё тоқ", descRu: "Дано целое число n. Выведите `even`, если оно чётное, иначе `odd`.", descTg: "Адади бутуни n дода шудааст. Агар ҷуфт бошад `even`, вагарна `odd` чоп кунед.", starter: CPP_MAIN,
        tests: [{ input: "4", expected: "even" }, { input: "7", expected: "odd" }, { input: "-3", expected: "odd", hidden: true }, { input: "0", expected: "even", hidden: true }] },
      { ru: "Финальный проект: таблица умножения", tg: "Лоиҳаи ниҳоӣ: ҷадвали зарб", final: true, points: 30,
        descRu: "Дано n (1 ≤ n ≤ 9). Выведите n строк: в i-й строке числа i·1, i·2, …, i·n через пробел.", descTg: "n дода шудааст (1 ≤ n ≤ 9). n сатр чоп кунед: дар сатри i ададҳои i·1, i·2, …, i·n бо фосила.", starter: CPP_MAIN,
        tests: [{ input: "2", expected: "1 2\n2 4" }, { input: "3", expected: "1 2 3\n2 4 6\n3 6 9" }, { input: "1", expected: "1", hidden: true }] },
    ],
    quiz: [
      { qRu: "Какая функция является точкой входа программы на C++?", qTg: "Кадом функсия нуқтаи вуруди барномаи C++ аст?", optionsRu: ["start()", "main()", "run()", "init()"], optionsTg: ["start()", "main()", "run()", "init()"], correct: 1 },
      { qRu: "Какой тип подходит для числа 3 000 000 000?", qTg: "Кадом навъ барои адади 3 000 000 000 мувофиқ аст?", optionsRu: ["int", "char", "long long", "bool"], optionsTg: ["int", "char", "long long", "bool"], correct: 2 },
    ],
    final: [
      { qRu: "Что выведет `cout << 7 / 2;`?", qTg: "`cout << 7 / 2;` чиро чоп мекунад?", optionsRu: ["3.5", "3", "4", "Ошибка"], optionsTg: ["3.5", "3", "4", "Хато"], correct: 1 },
      { qRu: "Оператор остатка от деления:", qTg: "Амалгари бақияи тақсим:", optionsRu: ["/", "%", "&", "#"], optionsTg: ["/", "%", "&", "#"], correct: 1 },
      { qRu: "Сколько раз выполнится `for (int i=0;i<5;i++)`?", qTg: "`for (int i=0;i<5;i++)` чанд маротиба иҷро мешавад?", optionsRu: ["4", "5", "6", "Бесконечно"], optionsTg: ["4", "5", "6", "Беохир"], correct: 1 },
    ],
  },
  {
    slug: "cpp-intermediate", track: "CPP", level: "INTERMEDIATE", plan: "PRO", lang: "cpp", color: "#1F4FA3",
    ru: "C++ средний уровень", tg: "C++ сатҳи миёна",
    descRu: "Массивы, векторы, строки, функции и сортировка. STL для решения задач.",
    descTg: "Массивҳо, векторҳо, сатрҳо, функсияҳо ва мураттабсозӣ. STL барои ҳалли масъалаҳо.",
    lessons: [
      { ru: "Функции", tg: "Функсияҳо", bodyRu: "## Функции\nФункция объединяет код под одним именем.\n~~~cpp\nint sq(int x) { return x * x; }\n~~~\nПередача по ссылке (`int& x`) позволяет изменять аргумент.", bodyTg: "## Функсияҳо\nФунксия кодро зери як ном муттаҳид мекунад.\n~~~cpp\nint sq(int x) { return x * x; }\n~~~\nИнтиқол бо истинод (`int& x`) имкон медиҳад, ки аргумент тағйир дода шавад." },
      { ru: "vector и string", tg: "vector ва string", bodyRu: "## std::vector\n~~~cpp\nvector<int> v(n);\nfor (auto& x : v) cin >> x;\n~~~\n## std::string\n`s.size()`, `s[i]`, `s + t`, `getline(cin, s)`.", bodyTg: "## std::vector\n~~~cpp\nvector<int> v(n);\nfor (auto& x : v) cin >> x;\n~~~\n## std::string\n`s.size()`, `s[i]`, `s + t`, `getline(cin, s)`." },
      { ru: "Сортировка и алгоритмы STL", tg: "Мураттабсозӣ ва алгоритмҳои STL", bodyRu: "## sort\n~~~cpp\nsort(v.begin(), v.end());\nreverse(v.begin(), v.end());\nint mx = *max_element(v.begin(), v.end());\n~~~\nСложность `sort` — O(n log n).", bodyTg: "## sort\n~~~cpp\nsort(v.begin(), v.end());\nreverse(v.begin(), v.end());\nint mx = *max_element(v.begin(), v.end());\n~~~\nМураккабии `sort` — O(n log n)." },
    ],
    tasks: [
      { ru: "Максимум массива", tg: "Ҳадди аксари массив", descRu: "В первой строке n, во второй n чисел. Выведите максимальное.", descTg: "Дар сатри аввал n, дар дуюм n адад. Калонтаринро чоп кунед.", starter: CPP_MAIN,
        tests: [{ input: "5\n3 9 -2 7 1", expected: "9" }, { input: "1\n-5", expected: "-5" }, { input: "4\n-1 -2 -3 -4", expected: "-1", hidden: true }] },
      { ru: "Палиндром", tg: "Палиндром", descRu: "Дана строка без пробелов. Выведите YES, если она палиндром, иначе NO.", descTg: "Сатр бе фосила дода шудааст. Агар палиндром бошад YES, вагарна NO чоп кунед.", starter: CPP_MAIN, advanced: true,
        tests: [{ input: "level", expected: "YES" }, { input: "academy", expected: "NO" }, { input: "a", expected: "YES", hidden: true }] },
      { ru: "Финальный проект: сортировка оценок", tg: "Лоиҳаи ниҳоӣ: мураттабсозии баҳоҳо", final: true, points: 30, descRu: "Дано n и n оценок. Выведите их по убыванию через пробел, а на второй строке — среднее с 2 знаками.", descTg: "n ва n баҳо дода шудааст. Онҳоро бо тартиби камшавӣ бо фосила, дар сатри дуюм — миёнаро бо 2 рақам чоп кунед.", starter: CPP_MAIN,
        tests: [{ input: "3\n4 5 3", expected: "5 4 3\n4.00" }, { input: "2\n5 4", expected: "5 4\n4.50" }, { input: "4\n2 2 3 5", expected: "5 3 2 2\n3.00", hidden: true }] },
    ],
    quiz: [{ qRu: "Как получить размер vector v?", qTg: "Андозаи vector v-ро чӣ тавр гирифтан мумкин аст?", optionsRu: ["v.length", "v.size()", "len(v)", "sizeof v"], optionsTg: ["v.length", "v.size()", "len(v)", "sizeof v"], correct: 1 }],
    final: [
      { qRu: "Сложность std::sort:", qTg: "Мураккабии std::sort:", optionsRu: ["O(n)", "O(n log n)", "O(n²)", "O(1)"], optionsTg: ["O(n)", "O(n log n)", "O(n²)", "O(1)"], correct: 1 },
      { qRu: "Что делает `int& x` в параметре?", qTg: "`int& x` дар параметр чӣ кор мекунад?", optionsRu: ["Копирует", "Передаёт по ссылке", "Создаёт указатель на массив", "Ничего"], optionsTg: ["Нусха мебардорад", "Бо истинод интиқол медиҳад", "Ишорагари массив месозад", "Ҳеҷ чиз"], correct: 1 },
    ],
  },
  {
    slug: "cpp-advanced", track: "CPP", level: "ADVANCED", plan: "PRO", lang: "cpp", color: "#1F4FA3",
    ru: "C++ продвинутый уровень", tg: "C++ сатҳи пешрафта",
    descRu: "ООП, указатели, STL-контейнеры map/set, рекурсия и динамическое программирование.",
    descTg: "БОО, ишорагарҳо, контейнерҳои map/set, рекурсия ва барномасозии динамикӣ.",
    lessons: [
      { ru: "Классы и ООП", tg: "Синфҳо ва БОО", bodyRu: "## Классы\n~~~cpp\nclass Student {\npublic:\n    string name; int score;\n    bool passed() const { return score >= 60; }\n};\n~~~\nИнкапсуляция, наследование, полиморфизм.", bodyTg: "## Синфҳо\n~~~cpp\nclass Student {\npublic:\n    string name; int score;\n    bool passed() const { return score >= 60; }\n};\n~~~\nИнкапсулятсия, ворисият, полиморфизм." },
      { ru: "map и set", tg: "map ва set", bodyRu: "## std::map\nАссоциативный массив ключ→значение, отсортирован по ключу, операции O(log n).\n~~~cpp\nmap<string,int> cnt;\ncnt[word]++;\n~~~", bodyTg: "## std::map\nМассиви ассотсиативии калид→қимат, аз рӯи калид мураттаб, амалиётҳо O(log n).\n~~~cpp\nmap<string,int> cnt;\ncnt[word]++;\n~~~" },
      { ru: "Динамическое программирование", tg: "Барномасозии динамикӣ", bodyRu: "## ДП\nРазбиваем задачу на подзадачи и запоминаем ответы.\n~~~cpp\nvector<long long> f(n+1);\nf[0]=0; f[1]=1;\nfor (int i=2;i<=n;i++) f[i]=f[i-1]+f[i-2];\n~~~", bodyTg: "## БД\nМасъаларо ба зермасъалаҳо тақсим карда, ҷавобҳоро дар хотир нигоҳ медорем.\n~~~cpp\nvector<long long> f(n+1);\nf[0]=0; f[1]=1;\nfor (int i=2;i<=n;i++) f[i]=f[i-1]+f[i-2];\n~~~" },
    ],
    tasks: [
      { ru: "Числа Фибоначчи", tg: "Ададҳои Фибоначчи", descRu: "Дано n (0 ≤ n ≤ 90). Выведите F(n), где F(0)=0, F(1)=1.", descTg: "n дода шудааст (0 ≤ n ≤ 90). F(n)-ро чоп кунед, ки F(0)=0, F(1)=1.", starter: CPP_MAIN,
        tests: [{ input: "10", expected: "55" }, { input: "1", expected: "1" }, { input: "90", expected: "2880067194370816120", hidden: true }] },
      { ru: "Финальный проект: частотный словарь", tg: "Лоиҳаи ниҳоӣ: луғати басомадӣ", final: true, points: 40, descRu: "В первой строке n, далее n слов. Выведите уникальные слова в алфавитном порядке и количество: `слово количество`.", descTg: "Дар сатри аввал n, баъд n калима. Калимаҳои беназирро бо тартиби алифбо ва миқдорашон чоп кунед: `калима миқдор`.", starter: CPP_MAIN,
        tests: [{ input: "5\nb a b c a", expected: "a 2\nb 2\nc 1" }, { input: "1\nhello", expected: "hello 1" }, { input: "3\nz z z", expected: "z 3", hidden: true }] },
    ],
    quiz: [{ qRu: "Сложность поиска в std::map:", qTg: "Мураккабии ҷустуҷӯ дар std::map:", optionsRu: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], optionsTg: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], correct: 1 }],
    final: [
      { qRu: "Что такое мемоизация?", qTg: "Мемоизатсия чист?", optionsRu: ["Удаление памяти", "Запоминание результатов подзадач", "Сортировка", "Вид указателя"], optionsTg: ["Нест кардани хотира", "Дар хотир нигоҳ доштани натиҷаҳои зермасъалаҳо", "Мураттабсозӣ", "Навъи ишорагар"], correct: 1 },
      { qRu: "Ключевое слово для наследования в C++:", qTg: "Калимаи калидӣ барои ворисият дар C++:", optionsRu: ["extends", ": public", "inherits", "implements"], optionsTg: ["extends", ": public", "inherits", "implements"], correct: 1 },
    ],
  },
  // ======================= C# =======================
  {
    slug: "csharp-beginner", track: "CSHARP", level: "BEGINNER", plan: "FREE", lang: "csharp", color: "#5B2A86",
    ru: "C# для начинающих", tg: "C# барои навомӯзон",
    descRu: "Основы C#: типы данных, Console, условия, циклы. Вводный курс — бесплатно.",
    descTg: "Асосҳои C#: навъҳои додаҳо, Console, шартҳо, даврҳо. Курси муқаддимавӣ — ройгон.",
    lessons: [
      { ru: "Первая программа на C#", tg: "Барномаи аввал дар C#", bodyRu: "## Hello, C#\n~~~csharp\nusing System;\nclass Program {\n    static void Main() {\n        Console.WriteLine(\"Hello, Programming Academy!\");\n    }\n}\n~~~", bodyTg: "## Салом, C#\n~~~csharp\nusing System;\nclass Program {\n    static void Main() {\n        Console.WriteLine(\"Hello, Programming Academy!\");\n    }\n}\n~~~", code: "using System;\nclass Program {\n    static void Main() {\n        Console.WriteLine(\"Hello, Programming Academy!\");\n    }\n}\n" },
      { ru: "Переменные и ввод", tg: "Тағйирёбандаҳо ва воридот", bodyRu: "## Типы\n`int`, `long`, `double`, `string`, `bool`.\n~~~csharp\nvar parts = Console.ReadLine().Split(' ');\nint a = int.Parse(parts[0]);\n~~~", bodyTg: "## Навъҳо\n`int`, `long`, `double`, `string`, `bool`.\n~~~csharp\nvar parts = Console.ReadLine().Split(' ');\nint a = int.Parse(parts[0]);\n~~~" },
      { ru: "Условия и циклы", tg: "Шартҳо ва даврҳо", bodyRu: "## if, for, while, foreach\n~~~csharp\nfor (int i = 1; i <= n; i++)\n    if (i % 3 == 0) Console.WriteLine(i);\n~~~", bodyTg: "## if, for, while, foreach\n~~~csharp\nfor (int i = 1; i <= n; i++)\n    if (i % 3 == 0) Console.WriteLine(i);\n~~~" },
    ],
    tasks: [
      { ru: "Произведение двух чисел", tg: "Ҳосили зарби ду адад", descRu: "Даны два целых числа a и b через пробел. Выведите a·b.", descTg: "Ду адади бутуни a ва b бо фосила. a·b-ро чоп кунед.", starter: CS_MAIN,
        tests: [{ input: "6 7", expected: "42" }, { input: "-3 5", expected: "-15" }, { input: "100000 100000", expected: "10000000000", hidden: true }] },
      { ru: "FizzBuzz", tg: "FizzBuzz", descRu: "Дано n. Для i от 1 до n выведите Fizz (кратно 3), Buzz (кратно 5), FizzBuzz (кратно 15) или само число.", descTg: "n дода шудааст. Барои i аз 1 то n: Fizz (ба 3 тақсим), Buzz (ба 5), FizzBuzz (ба 15) ё худи ададро чоп кунед.", starter: CS_MAIN,
        tests: [{ input: "5", expected: "1\n2\nFizz\n4\nBuzz" }, { input: "15", expected: "1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz", hidden: true }] },
      { ru: "Финальный проект: калькулятор", tg: "Лоиҳаи ниҳоӣ: ҳисобкунак", final: true, points: 30, descRu: "Дана строка `a op b`, где op ∈ {+,-,*,/}. Выведите результат (для / — целочисленное деление; при делении на 0 выведите `error`).", descTg: "Сатри `a op b`, ки op ∈ {+,-,*,/}. Натиҷаро чоп кунед (барои / — тақсими бутун; ҳангоми тақсим ба 0 `error` чоп кунед).", starter: CS_MAIN,
        tests: [{ input: "2 + 3", expected: "5" }, { input: "10 / 3", expected: "3" }, { input: "4 / 0", expected: "error", hidden: true }, { input: "7 * -2", expected: "-14", hidden: true }] },
    ],
    quiz: [{ qRu: "Как вывести строку в консоль в C#?", qTg: "Дар C# сатрро ба консол чӣ тавр чоп мекунанд?", optionsRu: ["print()", "Console.WriteLine()", "cout <<", "echo"], optionsTg: ["print()", "Console.WriteLine()", "cout <<", "echo"], correct: 1 }],
    final: [
      { qRu: "Как преобразовать строку в int?", qTg: "Сатрро ба int чӣ тавр табдил медиҳанд?", optionsRu: ["int.Parse(s)", "s.toInt()", "(int)s", "parseInt(s)"], optionsTg: ["int.Parse(s)", "s.toInt()", "(int)s", "parseInt(s)"], correct: 0 },
      { qRu: "Тип для числа 10 000 000 000:", qTg: "Навъ барои адади 10 000 000 000:", optionsRu: ["int", "long", "byte", "short"], optionsTg: ["int", "long", "byte", "short"], correct: 1 },
    ],
  },
  {
    slug: "csharp-intermediate", track: "CSHARP", level: "INTERMEDIATE", plan: "PRO", lang: "csharp", color: "#5B2A86",
    ru: "C# средний уровень", tg: "C# сатҳи миёна",
    descRu: "Массивы, List<T>, методы, классы и LINQ.",
    descTg: "Массивҳо, List<T>, методҳо, синфҳо ва LINQ.",
    lessons: [
      { ru: "Методы и классы", tg: "Методҳо ва синфҳо", bodyRu: "## Классы\n~~~csharp\nclass Point { public int X, Y; public int Dist() => Math.Abs(X) + Math.Abs(Y); }\n~~~", bodyTg: "## Синфҳо\n~~~csharp\nclass Point { public int X, Y; public int Dist() => Math.Abs(X) + Math.Abs(Y); }\n~~~" },
      { ru: "List<T> и Dictionary", tg: "List<T> ва Dictionary", bodyRu: "## Коллекции\n~~~csharp\nvar list = new List<int> { 3, 1, 2 };\nlist.Sort();\nvar dict = new Dictionary<string,int>();\n~~~", bodyTg: "## Коллексияҳо\n~~~csharp\nvar list = new List<int> { 3, 1, 2 };\nlist.Sort();\nvar dict = new Dictionary<string,int>();\n~~~" },
      { ru: "LINQ", tg: "LINQ", bodyRu: "## LINQ\n~~~csharp\nusing System.Linq;\nvar evens = nums.Where(x => x % 2 == 0).Select(x => x * x).ToList();\n~~~", bodyTg: "## LINQ\n~~~csharp\nusing System.Linq;\nvar evens = nums.Where(x => x % 2 == 0).Select(x => x * x).ToList();\n~~~" },
    ],
    tasks: [
      { ru: "Сумма чётных", tg: "Ҷамъи ҷуфтҳо", descRu: "Дана строка чисел через пробел. Выведите сумму чётных.", descTg: "Сатри ададҳо бо фосила. Ҷамъи ададҳои ҷуфтро чоп кунед.", starter: CS_MAIN,
        tests: [{ input: "1 2 3 4", expected: "6" }, { input: "5 7", expected: "0" }, { input: "-2 -4 3", expected: "-6", hidden: true }] },
      { ru: "Финальный проект: рейтинг студентов", tg: "Лоиҳаи ниҳоӣ: рейтинги донишҷӯён", final: true, points: 30, descRu: "Дано n, затем n строк `имя балл`. Выведите имена по убыванию балла (при равенстве — по алфавиту).", descTg: "n, баъд n сатри `ном хол`. Номҳоро аз рӯи камшавии хол чоп кунед (ҳангоми баробарӣ — аз рӯи алифбо).", starter: CS_MAIN,
        tests: [{ input: "3\nAli 90\nSara 95\nBek 90", expected: "Sara\nAli\nBek" }, { input: "1\nZarina 50", expected: "Zarina" }, { input: "2\nb 1\na 1", expected: "a\nb", hidden: true }] },
    ],
    quiz: [{ qRu: "Метод LINQ для фильтрации:", qTg: "Методи LINQ барои филтр:", optionsRu: ["Select", "Where", "OrderBy", "Sum"], optionsTg: ["Select", "Where", "OrderBy", "Sum"], correct: 1 }],
    final: [{ qRu: "Какая коллекция хранит пары ключ-значение?", qTg: "Кадом коллексия ҷуфтҳои калид-қиматро нигоҳ медорад?", optionsRu: ["List<T>", "Dictionary<K,V>", "Array", "Queue<T>"], optionsTg: ["List<T>", "Dictionary<K,V>", "Array", "Queue<T>"], correct: 1 }],
  },
  {
    slug: "csharp-advanced", track: "CSHARP", level: "ADVANCED", plan: "PRO", lang: "csharp", color: "#5B2A86",
    ru: "C# продвинутый уровень", tg: "C# сатҳи пешрафта",
    descRu: "Интерфейсы, обобщения, исключения, рекурсия и алгоритмы на графах.",
    descTg: "Интерфейсҳо, умумиятҳо, истисноҳо, рекурсия ва алгоритмҳо дар графҳо.",
    lessons: [
      { ru: "Интерфейсы и обобщения", tg: "Интерфейсҳо ва умумиятҳо", bodyRu: "## Generics\n~~~csharp\nT Max<T>(T a, T b) where T : IComparable<T> => a.CompareTo(b) > 0 ? a : b;\n~~~", bodyTg: "## Generics\n~~~csharp\nT Max<T>(T a, T b) where T : IComparable<T> => a.CompareTo(b) > 0 ? a : b;\n~~~" },
      { ru: "Исключения", tg: "Истисноҳо", bodyRu: "## try / catch\n~~~csharp\ntry { int.Parse(s); } catch (FormatException) { Console.WriteLine(\"bad\"); }\n~~~", bodyTg: "## try / catch\n~~~csharp\ntry { int.Parse(s); } catch (FormatException) { Console.WriteLine(\"bad\"); }\n~~~" },
      { ru: "Обход графа (BFS)", tg: "Гузариш дар граф (BFS)", bodyRu: "## BFS\nПоиск в ширину находит кратчайший путь в невзвешенном графе с помощью очереди `Queue<int>`.", bodyTg: "## BFS\nҶустуҷӯ дар паҳнӣ роҳи кӯтоҳтаринро дар графи бевазн бо ёрии навбати `Queue<int>` меёбад." },
    ],
    tasks: [
      { ru: "Финальный проект: кратчайший путь", tg: "Лоиҳаи ниҳоӣ: роҳи кӯтоҳтарин", final: true, points: 40, descRu: "Дано n m, затем m рёбер `u v` (вершины 1..n, неориентированный граф). Выведите длину кратчайшего пути от 1 до n или -1.", descTg: "n m, баъд m қирраи `u v` (қуллаҳо 1..n, графи бесамт). Дарозии роҳи кӯтоҳтаринро аз 1 то n ё -1 чоп кунед.", starter: CS_MAIN,
        tests: [{ input: "4 4\n1 2\n2 3\n3 4\n1 3", expected: "2" }, { input: "3 1\n1 2", expected: "-1" }, { input: "2 1\n1 2", expected: "1", hidden: true }] },
    ],
    quiz: [{ qRu: "Какая структура данных используется в BFS?", qTg: "Дар BFS кадом сохтори додаҳо истифода мешавад?", optionsRu: ["Стек", "Очередь", "Куча", "Хеш-таблица"], optionsTg: ["Стек", "Навбат", "Тӯда", "Ҷадвали хеш"], correct: 1 }],
    final: [{ qRu: "Блок, выполняющийся всегда после try/catch:", qTg: "Блоке, ки ҳамеша пас аз try/catch иҷро мешавад:", optionsRu: ["final", "finally", "always", "end"], optionsTg: ["final", "finally", "always", "end"], correct: 1 }],
  },
  // ======================= WEB =======================
  {
    slug: "html", track: "WEB", level: "GENERAL", plan: "FREE", lang: "html", color: "#E34F26",
    ru: "HTML", tg: "HTML",
    descRu: "Структура веб-страницы, семантические теги, ссылки, изображения и формы. Вводный курс — бесплатно.",
    descTg: "Сохтори саҳифаи веб, тегҳои семантикӣ, пайвандҳо, тасвирҳо ва шаклҳо. Курси муқаддимавӣ — ройгон.",
    lessons: [
      { ru: "Структура документа", tg: "Сохтори ҳуҷҷат", bodyRu: "## Каркас HTML\n~~~html\n<!doctype html>\n<html lang=\"ru\">\n  <head><title>Моя страница</title></head>\n  <body><h1>Привет!</h1></body>\n</html>\n~~~", bodyTg: "## Скелети HTML\n~~~html\n<!doctype html>\n<html lang=\"tg\">\n  <head><title>Саҳифаи ман</title></head>\n  <body><h1>Салом!</h1></body>\n</html>\n~~~" },
      { ru: "Семантика и ссылки", tg: "Семантика ва пайвандҳо", bodyRu: "## Семантические теги\n`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`.\n~~~html\n<a href=\"https://example.com\">Ссылка</a>\n<img src=\"logo.png\" alt=\"Логотип\">\n~~~", bodyTg: "## Тегҳои семантикӣ\n`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`.\n~~~html\n<a href=\"https://example.com\">Пайванд</a>\n<img src=\"logo.png\" alt=\"Логотип\">\n~~~" },
      { ru: "Формы", tg: "Шаклҳо", bodyRu: "## Формы\n~~~html\n<form>\n  <label>Имя <input name=\"name\" required></label>\n  <button type=\"submit\">Отправить</button>\n</form>\n~~~", bodyTg: "## Шаклҳо\n~~~html\n<form>\n  <label>Ном <input name=\"name\" required></label>\n  <button type=\"submit\">Фиристодан</button>\n</form>\n~~~" },
    ],
    tasks: [
      { ru: "Страница-визитка", tg: "Саҳифаи шиносномавӣ", descRu: "Создайте разметку с заголовком `<h1>`, абзацем `<p>` и ссылкой `<a href=...>`.", descTg: "Саҳифа бо сарлавҳаи `<h1>`, сарсатри `<p>` ва пайванди `<a href=...>` созед.", starter: "<!-- ваш HTML / HTML-и шумо -->\n",
        tests: [{ input: "<h1[^>]*>.+</h1>", expected: "Есть заголовок h1 / Сарлавҳаи h1" }, { input: "<p[^>]*>.+</p>", expected: "Есть абзац p / Сарсатри p" }, { input: "<a\\s[^>]*href=", expected: "Есть ссылка / Пайванд" }] },
      { ru: "Финальный проект: форма регистрации", tg: "Лоиҳаи ниҳоӣ: шакли сабти ном", final: true, points: 30, descRu: "Сделайте страницу с `<header>`, `<main>`, `<footer>` и формой: поле имени, поле телефона `type=\"tel\"` и кнопка отправки.", descTg: "Саҳифа бо `<header>`, `<main>`, `<footer>` ва шакл созед: майдони ном, майдони телефон `type=\"tel\"` ва тугмаи фиристодан.", starter: "<!-- ваш HTML / HTML-и шумо -->\n",
        tests: [{ input: "<header", expected: "header" }, { input: "<main", expected: "main" }, { input: "<footer", expected: "footer" }, { input: "<form", expected: "form" }, { input: "type=[\"']tel[\"']", expected: "input type=tel" }, { input: "<button|type=[\"']submit[\"']", expected: "submit" }] },
    ],
    quiz: [{ qRu: "Какой тег создаёт ссылку?", qTg: "Кадом тег пайванд месозад?", optionsRu: ["<link>", "<a>", "<href>", "<url>"], optionsTg: ["<link>", "<a>", "<href>", "<url>"], correct: 1 }],
    final: [
      { qRu: "Атрибут для альтернативного текста изображения:", qTg: "Атрибут барои матни алтернативии тасвир:", optionsRu: ["title", "alt", "src", "desc"], optionsTg: ["title", "alt", "src", "desc"], correct: 1 },
      { qRu: "Семантический тег основного содержимого:", qTg: "Теги семантикии мундариҷаи асосӣ:", optionsRu: ["<div>", "<main>", "<span>", "<body>"], optionsTg: ["<div>", "<main>", "<span>", "<body>"], correct: 1 },
    ],
  },
  {
    slug: "css", track: "WEB", level: "GENERAL", plan: "PRO", lang: "html", color: "#1572B6",
    ru: "CSS", tg: "CSS",
    descRu: "Селекторы, блочная модель, Flexbox, Grid, адаптивная вёрстка и анимации.",
    descTg: "Селекторҳо, модели блокӣ, Flexbox, Grid, тарҳбандии мутобиқ ва аниматсияҳо.",
    lessons: [
      { ru: "Селекторы и блочная модель", tg: "Селекторҳо ва модели блокӣ", bodyRu: "## Box model\n`margin` → `border` → `padding` → content. Используйте `box-sizing: border-box`.", bodyTg: "## Box model\n`margin` → `border` → `padding` → мундариҷа. `box-sizing: border-box`-ро истифода баред." },
      { ru: "Flexbox и Grid", tg: "Flexbox ва Grid", bodyRu: "## Flexbox\n~~~css\n.row { display: flex; gap: 16px; justify-content: space-between; }\n.grid { display: grid; grid-template-columns: repeat(3, 1fr); }\n~~~", bodyTg: "## Flexbox\n~~~css\n.row { display: flex; gap: 16px; justify-content: space-between; }\n.grid { display: grid; grid-template-columns: repeat(3, 1fr); }\n~~~" },
      { ru: "Адаптивность", tg: "Мутобиқшавӣ", bodyRu: "## Media queries\n~~~css\n@media (max-width: 640px) { .grid { grid-template-columns: 1fr; } }\n~~~", bodyTg: "## Media queries\n~~~css\n@media (max-width: 640px) { .grid { grid-template-columns: 1fr; } }\n~~~" },
    ],
    tasks: [
      { ru: "Финальный проект: адаптивная сетка карточек", tg: "Лоиҳаи ниҳоӣ: тӯри мутобиқи кортҳо", final: true, points: 30, descRu: "Напишите HTML с `<style>`: класс `.cards` с `display: grid`, свойство `gap`, и `@media` запрос для мобильных.", descTg: "HTML бо `<style>` нависед: синфи `.cards` бо `display: grid`, хосияти `gap` ва дархости `@media` барои мобилӣ.", starter: "<style>\n\n</style>\n<div class=\"cards\"></div>\n",
        tests: [{ input: "\\.cards\\s*\\{[^}]*display\\s*:\\s*grid", expected: ".cards display:grid" }, { input: "gap\\s*:", expected: "gap" }, { input: "@media", expected: "@media" }] },
    ],
    quiz: [{ qRu: "Какое свойство включает Flexbox?", qTg: "Кадом хосият Flexbox-ро фаъол мекунад?", optionsRu: ["display: flex", "flex: on", "position: flex", "float: flex"], optionsTg: ["display: flex", "flex: on", "position: flex", "float: flex"], correct: 0 }],
    final: [{ qRu: "Что делает `box-sizing: border-box`?", qTg: "`box-sizing: border-box` чӣ кор мекунад?", optionsRu: ["Убирает рамку", "Включает padding и border в ширину", "Делает блок строчным", "Ничего"], optionsTg: ["Чорчӯбаро нест мекунад", "padding ва border-ро ба паҳнӣ дохил мекунад", "Блокро сатрӣ мекунад", "Ҳеҷ чиз"], correct: 1 }],
  },
  {
    slug: "javascript", track: "WEB", level: "GENERAL", plan: "PRO", lang: "javascript", color: "#C9A227",
    ru: "JavaScript", tg: "JavaScript",
    descRu: "Переменные, функции, массивы, объекты, DOM и асинхронность.",
    descTg: "Тағйирёбандаҳо, функсияҳо, массивҳо, объектҳо, DOM ва асинхронӣ.",
    lessons: [
      { ru: "Основы языка", tg: "Асосҳои забон", bodyRu: "## let, const, функции\n~~~js\nconst greet = (name) => `Привет, ${name}!`;\nconsole.log(greet('PA'));\n~~~", bodyTg: "## let, const, функсияҳо\n~~~js\nconst greet = (name) => `Салом, ${name}!`;\nconsole.log(greet('PA'));\n~~~" },
      { ru: "Массивы и объекты", tg: "Массивҳо ва объектҳо", bodyRu: "## map / filter / reduce\n~~~js\nconst total = [1,2,3].map(x => x * 2).reduce((a, b) => a + b, 0);\n~~~", bodyTg: "## map / filter / reduce\n~~~js\nconst total = [1,2,3].map(x => x * 2).reduce((a, b) => a + b, 0);\n~~~" },
      { ru: "DOM и события", tg: "DOM ва рӯйдодҳо", bodyRu: "## DOM\n~~~js\ndocument.querySelector('#btn').addEventListener('click', () => alert('Клик!'));\n~~~\nПопробуйте в PA Web Studio.", bodyTg: "## DOM\n~~~js\ndocument.querySelector('#btn').addEventListener('click', () => alert('Клик!'));\n~~~\nДар PA Web Studio санҷед." },
    ],
    tasks: [
      { ru: "Сумма массива", tg: "Ҷамъи массив", descRu: "Дана строка чисел через пробел. Выведите их сумму.", descTg: "Сатри ададҳо бо фосила. Ҷамъи онҳоро чоп кунед.", starter: JS_MAIN,
        tests: [{ input: "1 2 3", expected: "6" }, { input: "-5 5", expected: "0" }, { input: "100", expected: "100", hidden: true }] },
      { ru: "Финальный проект: подсчёт слов", tg: "Лоиҳаи ниҳоӣ: ҳисоби калимаҳо", final: true, points: 30, descRu: "Дана строка текста. Выведите самое частое слово (в нижнем регистре) и его количество через пробел. При равенстве — первое по алфавиту.", descTg: "Сатри матн. Калимаи бештар такроршаванда (бо ҳарфҳои хурд) ва миқдорашро бо фосила чоп кунед. Ҳангоми баробарӣ — аввалин аз рӯи алифбо.", starter: JS_MAIN,
        tests: [{ input: "the cat and the dog", expected: "the 2" }, { input: "B a b A", expected: "a 2" }, { input: "one", expected: "one 1", hidden: true }] },
    ],
    quiz: [{ qRu: "Как объявить константу?", qTg: "Доимиро чӣ тавр эълон мекунанд?", optionsRu: ["var", "let", "const", "static"], optionsTg: ["var", "let", "const", "static"], correct: 2 }],
    final: [{ qRu: "Что вернёт `[1,2,3].filter(x => x > 1)`?", qTg: "`[1,2,3].filter(x => x > 1)` чиро бармегардонад?", optionsRu: ["[1]", "[2,3]", "2", "true"], optionsTg: ["[1]", "[2,3]", "2", "true"], correct: 1 }],
  },
  {
    slug: "typescript", track: "WEB", level: "GENERAL", plan: "PRO", lang: "typescript", color: "#3178C6",
    ru: "TypeScript", tg: "TypeScript",
    descRu: "Статическая типизация: типы, интерфейсы, обобщения и union-типы.",
    descTg: "Навъбандии статикӣ: навъҳо, интерфейсҳо, умумиятҳо ва навъҳои union.",
    lessons: [
      { ru: "Типы и интерфейсы", tg: "Навъҳо ва интерфейсҳо", bodyRu: "## Интерфейсы\n~~~ts\ninterface Student { name: string; score: number }\nconst s: Student = { name: 'Ali', score: 95 };\n~~~", bodyTg: "## Интерфейсҳо\n~~~ts\ninterface Student { name: string; score: number }\nconst s: Student = { name: 'Ali', score: 95 };\n~~~" },
      { ru: "Union и narrowing", tg: "Union ва narrowing", bodyRu: "## Union-типы\n~~~ts\nfunction len(x: string | string[]): number {\n  return typeof x === 'string' ? x.length : x.length;\n}\n~~~", bodyTg: "## Навъҳои union\n~~~ts\nfunction len(x: string | string[]): number {\n  return typeof x === 'string' ? x.length : x.length;\n}\n~~~" },
      { ru: "Обобщения", tg: "Умумиятҳо", bodyRu: "## Generics\n~~~ts\nfunction first<T>(arr: T[]): T | undefined { return arr[0]; }\n~~~", bodyTg: "## Generics\n~~~ts\nfunction first<T>(arr: T[]): T | undefined { return arr[0]; }\n~~~" },
    ],
    tasks: [
      { ru: "Финальный проект: средний балл", tg: "Лоиҳаи ниҳоӣ: холи миёна", final: true, points: 30, descRu: "Дано n, затем n строк `имя балл`. Выведите имя с максимальным баллом и средний балл с 1 знаком после запятой через пробел.", descTg: "n, баъд n сатри `ном хол`. Номи дорандаи холи баландтарин ва холи миёнаро бо 1 рақам пас аз вергул бо фосила чоп кунед.", starter: TS_MAIN,
        tests: [{ input: "2\nAli 80\nSara 90", expected: "Sara 85.0" }, { input: "1\nBek 70", expected: "Bek 70.0" }, { input: "3\nA 1\nB 2\nC 3", expected: "C 2.0", hidden: true }] },
    ],
    quiz: [{ qRu: "Как задать необязательное свойство?", qTg: "Хосияти ихтиёриро чӣ тавр муайян мекунанд?", optionsRu: ["name!: string", "name?: string", "optional name", "name: string | null!"], optionsTg: ["name!: string", "name?: string", "optional name", "name: string | null!"], correct: 1 }],
    final: [{ qRu: "Что такое `T` в `function f<T>(x: T)`?", qTg: "`T` дар `function f<T>(x: T)` чист?", optionsRu: ["Переменная", "Параметр типа", "Класс", "Константа"], optionsTg: ["Тағйирёбанда", "Параметри навъ", "Синф", "Доимӣ"], correct: 1 }],
  },
  {
    slug: "react", track: "WEB", level: "GENERAL", plan: "PRO", lang: "javascript", color: "#149ECA",
    ru: "React", tg: "React",
    descRu: "Компоненты, props, state, хуки и управление состоянием через reducer.",
    descTg: "Компонентҳо, props, state, hook-ҳо ва идоракунии ҳолат тавассути reducer.",
    lessons: [
      { ru: "Компоненты и props", tg: "Компонентҳо ва props", bodyRu: "## Компонент\n~~~jsx\nfunction Hello({ name }) {\n  return <h1>Привет, {name}!</h1>;\n}\n~~~", bodyTg: "## Компонент\n~~~jsx\nfunction Hello({ name }) {\n  return <h1>Салом, {name}!</h1>;\n}\n~~~" },
      { ru: "useState и useEffect", tg: "useState ва useEffect", bodyRu: "## Состояние\n~~~jsx\nconst [count, setCount] = useState(0);\nuseEffect(() => { document.title = `Счёт: ${count}`; }, [count]);\n~~~", bodyTg: "## Ҳолат\n~~~jsx\nconst [count, setCount] = useState(0);\nuseEffect(() => { document.title = `Ҳисоб: ${count}`; }, [count]);\n~~~" },
      { ru: "useReducer", tg: "useReducer", bodyRu: "## Reducer — чистая функция\n~~~js\nfunction reducer(state, action) {\n  switch (action.type) {\n    case 'inc': return { count: state.count + 1 };\n    default: return state;\n  }\n}\n~~~", bodyTg: "## Reducer — функсияи соф\n~~~js\nfunction reducer(state, action) {\n  switch (action.type) {\n    case 'inc': return { count: state.count + 1 };\n    default: return state;\n  }\n}\n~~~" },
    ],
    tasks: [
      { ru: "Финальный проект: reducer списка задач", tg: "Лоиҳаи ниҳоӣ: reducer-и рӯйхати вазифаҳо", final: true, points: 30,
        descRu: "Каждая строка ввода — действие: `add <текст>`, `toggle <индекс>`, `remove <индекс>` (индексы с 0). Реализуйте reducer и после всех действий выведите задачи в формате `[x] текст` / `[ ] текст`. Если список пуст — `empty`.",
        descTg: "Ҳар сатри воридот — амал: `add <матн>`, `toggle <индекс>`, `remove <индекс>` (индексҳо аз 0). Reducer-ро амалӣ кунед ва пас аз ҳама амалҳо вазифаҳоро дар шакли `[x] матн` / `[ ] матн` чоп кунед. Агар рӯйхат холӣ бошад — `empty`.",
        starter: "const actions = require('fs').readFileSync(0, 'utf8').trim().split('\\n');\n\nfunction reducer(state, line) {\n  // TODO\n  return state;\n}\n\nconst todos = actions.reduce(reducer, []);\n// вывод / чоп\n",
        tests: [{ input: "add Learn React\nadd Build app\ntoggle 0", expected: "[x] Learn React\n[ ] Build app" }, { input: "add A\nremove 0", expected: "empty" }, { input: "add A\nadd B\nremove 0\ntoggle 0", expected: "[x] B", hidden: true }] },
    ],
    quiz: [{ qRu: "Хук для локального состояния:", qTg: "Hook барои ҳолати маҳаллӣ:", optionsRu: ["useEffect", "useState", "useMemo", "useRef"], optionsTg: ["useEffect", "useState", "useMemo", "useRef"], correct: 1 }],
    final: [{ qRu: "Reducer должен быть:", qTg: "Reducer бояд бошад:", optionsRu: ["Асинхронным", "Чистой функцией", "Классом", "Компонентом"], optionsTg: ["Асинхронӣ", "Функсияи соф", "Синф", "Компонент"], correct: 1 }],
  },
];

export const ACHIEVEMENTS = [
  { key: "FIRST_LESSON", titleRu: "Первый шаг", titleTg: "Қадами аввал", descRu: "Завершён первый урок", descTg: "Дарси аввал анҷом ёфт", icon: "🎯" },
  { key: "FIRST_ACCEPTED", titleRu: "Первое решение", titleTg: "Ҳалли аввал", descRu: "Первое задание принято", descTg: "Вазифаи аввал қабул шуд", icon: "✅" },
  { key: "TEN_ACCEPTED", titleRu: "Решатель", titleTg: "Ҳалкунанда", descRu: "Решено 10 заданий", descTg: "10 вазифа ҳал шуд", icon: "🧠" },
  { key: "STREAK_7", titleRu: "Неделя без перерыва", titleTg: "Як ҳафта бе танаффус", descRu: "Учёба 7 дней подряд", descTg: "7 рӯз пайдарпай омӯзиш", icon: "🔥" },
  { key: "STREAK_30", titleRu: "Месяц дисциплины", titleTg: "Моҳи интизом", descRu: "Учёба 30 дней подряд", descTg: "30 рӯз пайдарпай омӯзиш", icon: "🏆" },
  { key: "COURSE_COMPLETE", titleRu: "Выпускник курса", titleTg: "Хатмкунандаи курс", descRu: "Полностью завершён курс", descTg: "Курс пурра анҷом ёфт", icon: "🎓" },
  { key: "OLYMPIAD_PARTICIPANT", titleRu: "Олимпиадник", titleTg: "Иштирокчии олимпиада", descRu: "Участие в олимпиаде PA", descTg: "Иштирок дар олимпиадаи PA", icon: "🥇" },
];
