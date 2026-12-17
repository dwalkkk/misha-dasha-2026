# Публикация и обновление игры на GitHub Pages

- **Опубликованная игра**: https://dwalkkk.github.io/misha-dasha-2026/
- **Репозиторий GitHub**: https://github.com/dwalkkk/misha-dasha-2026 (ветка `main`, корень `/`)

> **Важно про приватность:** на бесплатном тарифе GitHub Pages репозиторий и сайт публичные — любой, у кого есть ссылка, может открыть игру.
> Если понадобится закрыть доступ паролем или перевести репозиторий в Private:
> - Приватный репозиторий с GitHub Pages доступен на плане GitHub Pro.
> - Бесплатная альтернатива с авторизацией по почте — **Cloudflare Pages + Cloudflare Access**.

---

## Как выкатить обновление после правок

1. **Обязательно увеличь версию `?v=N` на `+1`** у всех 10 локальных подключений `.css` и `.js` в [index.html](index.html) (текущая версия — `?v=67`), чтобы мобильный Safari на iPhone и браузер на ПК сразу подтянули свежий код без старого кэша.
2. Прогони проверку синтаксиса и автотест карты:

```powershell
node --check app.js
node --check sprites.js
node --check trail.js
python tests/playtest_map.py
```

3. Закоммить изменения и отправь в `origin main`:

```powershell
git status --short
git add -A
git commit -m "Описание обновления"
git push origin main
```

4. Через 40–60 секунд GitHub Pages автоматически обновит сайт по адресу https://dwalkkk.github.io/misha-dasha-2026/.

---

## Настройки репозитория (для справки при переносе)

1. В корне проекта лежит файл `.nojekyll`, чтобы GitHub Pages отдавал статические папки (`fonts/`, `media/`) без обработки Jekyll.
2. Папка `media/references/` и временные файлы исключены из публикации через `.gitignore`.
3. В **Settings -> Pages -> Build and deployment** выбрано:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` / `/ (root)`
4. Перед финальной отправкой ссылки Даше проверь, что в `data.js` установлено `showEditorButton: false`.
