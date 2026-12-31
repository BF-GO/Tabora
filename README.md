# Tabora

Русский · [English](README.en.md)

Tabora заменяет страницу новой вкладки в Chrome, Edge, Brave и Firefox. На ней можно собрать сайты в группы, разделить рабочие и личные ссылки и закрепить самые нужные над списком. Поиск по сохранённым ссылкам работает без интернета.

Интерфейс доступен на русском, английском и финском.

## Скачать Tabora

- [Chrome, Edge и Brave (ZIP)](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-chrome.zip)
- [Firefox 140 и новее (ZIP для временной установки)](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-firefox.zip)

Распакуй архив в постоянную папку и [подключи расширение](docs/user-guide.md#установка). Если Tabora уже установлена, [обнови её в прежней папке](docs/user-guide.md#обновление).

На пустой вкладке можно выбрать стартовый набор из 12 сайтов. Чтобы поделиться им, скачай JSON с названиями на нужном языке.

[Русский](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-starter-ru.json) · [English](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-starter-en.json) · [Suomi](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-starter-fi.json)

[Все версии](https://github.com/BF-GO/Tabora/releases) · [Резервные копии](docs/user-guide.md#резервные-копии) · [Синхронизация](docs/user-guide.md#синхронизация)

## Собрать расширение

Проект написан на TypeScript и React. За сборку отвечает WXT. Установи Node.js 26 с npm.

Если Tabora уже установлена из этой папки, **перед сборкой скачай копию ссылок** через «Настройки» → «Данные» → «Скачать JSON». Сохрани файл вне проекта.

Выполни команды в папке проекта.

```sh
npm ci
npm run build
```

При первой установке открой `chrome://extensions`, включи режим разработчика и нажми «Загрузить распакованное расширение». Выбери папку `.output/chrome-mv3`. Если расширение уже подключено, [обнови его на месте](docs/user-guide.md#обновление).

| Команда | Результат |
| --- | --- |
| `npm run dev` | Запускает WXT в режиме разработки |
| `npm run build` | Собирает расширение для Chrome, Edge и Brave в `.output/chrome-mv3` |
| `npm run firefox` | Собирает расширение для [Firefox](docs/user-guide.md#firefox) в `.output/firefox-mv3` |
| `npm run package` | Сохраняет архивы и стартовые JSON-файлы в `.output` |

## Как выпустить новую версию

[GitHub Actions](.github/workflows/build.yml) проверяет типы, запускает тесты и собирает оба архива при изменениях в `main` и в запросах на слияние. Тестовые сборки доступны на [странице запусков](https://github.com/BF-GO/Tabora/actions/workflows/build.yml) семь дней.

Обнови версию в `package.json` и `package-lock.json`. Когда изменения попадут в `main` и пройдут проверки, поставь на этот коммит тег вида `vX.Y.Z` и отправь его на GitHub. Номер после `v` должен совпадать с версией пакета. GitHub Actions заново проверит сборку и опубликует оба ZIP и стартовые наборы в [релизах](https://github.com/BF-GO/Tabora/releases).

## Где менять код

| Задача | Файлы |
| --- | --- |
| Изменить новую вкладку | [Страница](entrypoints/newtab/App.tsx), [верхняя панель](entrypoints/newtab/Header.tsx), [группы и ссылки](entrypoints/newtab/Board.tsx) |
| Изменить поиск или раскладку групп | [layout.ts](entrypoints/newtab/layout.ts) |
| Изменить формы и настройки | [Диалоги](entrypoints/newtab/dialogs/) и [окно сохранения текущей страницы](entrypoints/popup/main.tsx) |
| Настроить внешний вид | [Стили](entrypoints/newtab/styles/), [порядок их подключения](entrypoints/newtab/style.css) и [настройки фона](entrypoints/newtab/dialogs/WallpaperFields.tsx) |
| Исправить перевод | [Тексты интерфейса](lib/i18n/) и [описание расширения в браузере](public/_locales/) |
| Обновить готовые группы или значки | [Стартовый набор](lib/starter.json), [большой набор](lib/sample.json), [каталог сайтов](lib/sites.json) и [файлы SVG](public/sites/) |
| Изменить разрешения | [Манифест](wxt.config.ts), [доступ к вкладкам и истории](entrypoints/newtab/Permissions.tsx), [источники значков](entrypoints/newtab/Favicon.tsx) |

## Как сохраняется ссылка

1. [Обработчик формы](entrypoints/newtab/dialogs/edit.ts) проверяет адрес и ищет совпадения в выбранной группе.
2. [Хранилище](lib/store.ts) записывает библиотеку в IndexedDB. Остальные вкладки Tabora узнают об изменении через [useLibrary](entrypoints/newtab/useLibrary.ts).
3. [Фоновый процесс](entrypoints/background.ts) сверяет библиотеку с данными в `storage.sync`. [model.ts](lib/model.ts) определяет, как объединять изменения с разных устройств. [codec.ts](lib/codec.ts) упаковывает и сжимает данные.

В файлах JSON поле `n` хранит название ссылки, а `u` хранит адрес. Эти имена нужны для совместимости со старыми копиями.

Фон хранится отдельно от библиотеки. При загрузке [обработчик фото](lib/wallpaper.ts) один раз сжимает изображение. [Новая вкладка](entrypoints/newtab/wallpaper.ts) использует готовую копию.

## Проверки

```sh
npm run check
npm test
```

Первая команда проверяет типы, вторая запускает модульные тесты.

Для браузерных тестов нужен Chromium с поддержкой распакованных расширений. Установи его командой `npx playwright-core install chromium` или укажи путь к уже установленному браузеру в `CHROME_BIN`. По умолчанию тесты создают временные профили.

```sh
npm run build
npm run e2e
npm run profiles
node tests/tabs.mjs
node tests/visits.mjs
node tests/favicon.mjs
node tests/languages.mjs
node tests/wallpaper.mjs
```

Чтобы проверить обновление, перед запуском `npm run profiles` укажи в `OLD_BUILD` путь к распакованной предыдущей сборке Chrome. Тест проверит, что сохранились ссылки и идентификатор расширения.

Для обновления каталога значков запусти `node scripts/generate-brands.mjs`. Скрипту нужны доступ к интернету и `tar`. [Источники и лицензии значков](public/licenses.txt).
