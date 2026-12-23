# -*- coding: utf-8 -*-
"""Telegram-бот @twentythreefortysevenbot: на /start отправляет сообщение-подсказку."""
import json
import logging
import os
import sys
import time
from logging.handlers import RotatingFileHandler
from pathlib import Path

import httpx

HERE = Path(__file__).resolve().parent
LOG_PATH = HERE / "bot.log"
TOKEN_FILE = HERE / "token.txt"

START_TEXT = "обратный виженера ключ те самые 4 цифры алдёмдйз рш етгхш жг пьё"

log = logging.getLogger("twentythreefortyseven-bot")
log.setLevel(logging.INFO)
fmt = logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s")
fh = RotatingFileHandler(LOG_PATH, maxBytes=2_000_000, backupCount=3, encoding="utf-8")
fh.setFormatter(fmt)
log.addHandler(fh)
if sys.stdout is not None:
    sh = logging.StreamHandler(sys.stdout)
    sh.setFormatter(fmt)
    log.addHandler(sh)

for noisy in ("httpx", "httpcore"):
    logging.getLogger(noisy).setLevel(logging.WARNING)


def load_token() -> str:
    token = os.getenv("BOT_TOKEN", "").strip()
    if token:
        return token
    if TOKEN_FILE.exists():
        token = TOKEN_FILE.read_text(encoding="utf-8").strip()
    if not token:
        raise SystemExit("Нет токена: положи его в token.txt рядом с bot.py или в BOT_TOKEN")
    return token


def is_start_command(text: str) -> bool:
    parts = text.strip().split(maxsplit=1)
    if not parts:
        return False
    cmd = parts[0].lower()
    return cmd == "/start" or cmd.startswith("/start@")


def send_start_message(client: httpx.Client, api: str, chat_id: int) -> None:
    for attempt in range(1, 4):
        try:
            r = client.post(
                f"{api}/sendMessage",
                json={"chat_id": chat_id, "text": START_TEXT},
            )
            data = r.json()
            if data.get("ok"):
                log.info("Отправлено /start в chat_id=%s", chat_id)
                return
            log.error("sendMessage chat_id=%s: %s", chat_id, data)
        except Exception as exc:
            log.warning("sendMessage попытка %s/3 ошибка: %r", attempt, exc)
        time.sleep(1)


def main() -> None:
    token = load_token()
    api = f"https://api.telegram.org/bot{token}"
    timeout = httpx.Timeout(connect=10.0, read=50.0, write=10.0, pool=10.0)

    with httpx.Client(timeout=timeout) as client:
        try:
            me = client.get(f"{api}/getMe").json()
            username = me.get("result", {}).get("username", "?")
            log.info("Бот @%s запущен", username)
        except Exception as exc:
            log.warning("getMe не удался при старте: %r", exc)

        offset = None
        while True:
            params = {"timeout": 40, "allowed_updates": json.dumps(["message"])}
            if offset is not None:
                params["offset"] = offset
            try:
                r = client.get(f"{api}/getUpdates", params=params)
                data = r.json()
            except Exception as exc:
                log.warning("getUpdates ошибка: %r", exc)
                time.sleep(2)
                continue

            if not data.get("ok"):
                log.error("getUpdates: %s", data)
                time.sleep(2)
                continue

            for update in data.get("result", []):
                offset = update["update_id"] + 1
                message = update.get("message") or {}
                text = message.get("text") or ""
                chat = message.get("chat") or {}
                if is_start_command(text) and "id" in chat:
                    try:
                        send_start_message(client, api, chat["id"])
                    except Exception as exc:
                        log.exception("Ошибка обработки /start: %r", exc)


if __name__ == "__main__":
    main()
