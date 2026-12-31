# Tabora

Новая вкладка с группами сайтов, закреплениями и поиском. Ссылки хранятся в профиле браузера и доступны без сети.

[Установка, обновление и резервные копии](docs/user-guide.md)

## Запуск

В проекте используются Node.js 26, npm, React и WXT.

```sh
npm ci
npm run dev
```

Команда `npm run build` записывает сборку для Chrome в `.output/chrome-mv3`. Если расширение уже подключено из этой папки, перед обновлением скачайте JSON в разделе «Настройки» → «Данные». Храните копию вне проекта.

Для Firefox используйте `npm run firefox`. Команда `npm run package` создаёт архивы в `.output`.

## Где что лежит

- [Новая вкладка](entrypoints/newtab/App.tsx) собирает [панель поиска](entrypoints/newtab/Header.tsx), [группы сайтов](entrypoints/newtab/Board.tsx) и [диалоги](entrypoints/newtab/dialogs/). Фильтрация и раскладка по колонкам находятся в [layout.ts](entrypoints/newtab/layout.ts).
- [Переводы интерфейса](lib/i18n/) и [описание расширения в браузере](public/_locales/) поддерживают русский, английский и финский. Язык интерфейса выбирается в настройках Tabora, а описание и подсказка на панели зависят от языка браузера.
- [Окно на панели браузера](entrypoints/popup/main.tsx) сохраняет текущую вкладку.
- [Стили](entrypoints/newtab/styles/) подключаются в порядке, заданном в [style.css](entrypoints/newtab/style.css).
- [Настройки фона](entrypoints/newtab/dialogs/WallpaperFields.tsx) используют [сжатие фото](lib/wallpaper.ts) только при загрузке. [Предпросмотр и обновление вкладок](entrypoints/newtab/wallpaper.ts) работают с отдельной записью в IndexedDB.
- [Стартовая подборка](lib/sample.json) задаёт группы, ссылки и порядок закреплений. [Каталог значков](lib/sites.json) связывает сайты с файлами из [public/sites](public/sites/).
- [Манифест](wxt.config.ts) задаёт разрешения. [Permissions.tsx](entrypoints/newtab/Permissions.tsx) управляет доступом к вкладкам и истории. У [значков](entrypoints/newtab/Favicon.tsx) свои настройки доступа.

## Как сохраняется ссылка

[Обработчик формы](entrypoints/newtab/dialogs/edit.ts) проверяет адрес и ищет дубликаты. [Хранилище](lib/store.ts) записывает изменения в IndexedDB. Остальные вкладки получают уведомление через [useLibrary](entrypoints/newtab/useLibrary.ts).

[Фоновый процесс](entrypoints/background.ts) сверяет библиотеку с `storage.sync`. Правила объединения записей находятся в [model.ts](lib/model.ts), упаковка данных для браузера — в [codec.ts](lib/codec.ts). В старых копиях и текущем формате `n` означает название ссылки, `u` — адрес.

## Проверки

`npm run check` проверяет типы, `npm test` запускает модульные тесты.

Для браузерных тестов нужна сборка Chrome и Chromium с поддержкой распакованных расширений. Если Chromium установлен отдельно, укажите путь к нему в `CHROME_BIN`.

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

По умолчанию тесты создают временные профили. Чтобы проверить обновление, укажите в `OLD_BUILD` папку с распакованной предыдущей версией перед запуском `npm run profiles`.

Для обновления значков используйте `node scripts/generate-brands.mjs`. [Источники и лицензии](public/licenses.txt).
