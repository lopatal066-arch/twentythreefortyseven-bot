# Twenty Three Forty Seven — Telegram bot (облачный)

Бот **@twentythreefortysevenbot** работает на **GitHub Actions** (long polling), ПК и VPN не нужны.

## Как работает
- `.github/workflows/bot.yml` запускает `node bot.mjs` каждые 30 минут (cron) и вручную (Actions → twentythreefortyseven-bot → Run workflow).
- Один запуск живёт до ~5.5 ч, затем выходит, и cron поднимает новый.
- На `/start` бот отвечает: «обратный виженера ключ те самые 4 цифры алдёмдйз рш етгхш жг пьё» (та же логика, что у локального `bot.py`).

## Секрет
`BOT_TOKEN` хранится в Settings → Secrets and variables → Actions.

## Локальный вариант (не нужен для работы)
`bot.py` — локальная версия для ПК. Если поднимать его одновременно с облаком, Telegram будет слать `409 Conflict`.
