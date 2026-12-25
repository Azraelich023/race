// Бот: Telegram присылает сюда сообщения (webhook), Vercel запускает эту функцию.
// Токен и секрет задаются в настройках Vercel (Environment Variables), в коде их нет.
module.exports = async function handler(req, res) {
  const { BOT_TOKEN, WEBHOOK_SECRET } = process.env;
  console.log({
    hasSecret: Boolean(WEBHOOK_SECRET),
    hasTelegramHeader: Boolean(req.headers['x-telegram-bot-api-secret-token']),
    matches: req.headers['x-telegram-bot-api-secret-token'] === WEBHOOK_SECRET
  });

  // Открыли адрес в браузере — просто проверка, что всё настроено
  if (req.method !== 'POST') {
    return res.status(200).json({ ok: true, token: Boolean(BOT_TOKEN), secret: Boolean(WEBHOOK_SECRET) });
  }

  // Принимаем запросы только от Telegram
  if (!WEBHOOK_SECRET || req.headers['x-telegram-bot-api-secret-token'] !== WEBHOOK_SECRET) {
    return res.status(401).end();
  }

  const message = req.body?.message;
  if (message) {
    const answer = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: message.chat.id,
        text: 'Привет! Это игра «Гонки». Объезжай встречные машины и ставь рекорды.',
        reply_markup: {
          inline_keyboard: [[{ text: '🏎 Играть', web_app: { url: `https://${req.headers.host}/` } }]]
        }
      })
    });
    if (!answer.ok) console.error(await answer.text());
  }

  res.status(200).end();
};
