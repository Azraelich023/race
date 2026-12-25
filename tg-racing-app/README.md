# Гонки — Telegram Mini App

Игра из лабораторной (задание 11) + бот, который открывает её кнопкой «Играть».

## Файлы
- `index.html`, `style.css`, `game.js` — сама игра
- `api/bot.js` — бот (serverless-функция Vercel)

## Запуск
1. **Бот.** В Telegram напишите @BotFather → `/newbot` → придумайте имя и username (на конце `bot`). Сохраните токен и никому его не показывайте.
2. **Код на GitHub.** Создайте репозиторий и загрузите в него всё содержимое этой папки (Add file → Upload files). Папка `api` должна остаться папкой, а `index.html` лежать в корне.
3. **Vercel.** vercel.com → войти через GitHub → Add New → Project → выбрать репозиторий. Framework Preset: Other. Перед Deploy добавьте Environment Variables:
   - `BOT_TOKEN` — токен от BotFather
   - `WEBHOOK_SECRET` — любая ваша строка из латинских букв и цифр
4. **Проверка.** Возьмите основной адрес проекта (вида `https://имя.vercel.app`, поле Domains). Откройте `АДРЕС/api/bot` — должно быть `{"ok":true,"token":true,"secret":true}`.
5. **Webhook.** Один раз откройте в браузере, подставив свои значения:

       https://api.telegram.org/botТОКЕН/setWebhook?url=https://ИМЯ.vercel.app/api/bot&secret_token=СЕКРЕТ

   Ответ должен содержать `"ok":true`.
6. Напишите своему боту `/start` и нажмите «Играть».

По желанию: в BotFather → `/mybots` → Bot Settings → Menu Button укажите адрес игры, тогда она будет открываться и кнопкой меню.

## Если не работает
- Бот молчит: откройте `https://api.telegram.org/botТОКЕН/getWebhookInfo` и посмотрите `last_error_message`. `401` значит, что секрет в ссылке не совпадает с `WEBHOOK_SECRET`.
- Изменили переменные в Vercel — сделайте Redeploy.
