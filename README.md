# Колесо и Настроение

PWA: «Колесо решений» + трекер настроения. Работает офлайн, ставится на телефон.

## Деплой на GitHub Pages

1. Создайте репозиторий `wheel-mood`.
2. Залейте файлы в корень.
3. Settings → Pages → Source: `Deploy from a branch`, Branch: `main`, папка `/root`.
4. Через минуту приложение доступно по адресу `https://<username>.github.io/wheel-mood/`.
5. Откройте на телефоне → «Установить приложение» (Chrome/Safari).

## Локальный запуск

```bash
python3 -m http.server 8080
# открыть http://localhost:8080
