# Участие в проекте / Contributing

1. Создайте ветку от main. Описывайте одну проблему и проверяемый результат на PR.
2. Установите Node.js 24 и зависимости командой `npm ci`. Для разработки запустите `npm run dev`. Service Worker включается только в production-сборке.
3. Выполните `npx playwright install --with-deps chromium webkit`, `npm run build`, `npm test` и `npm audit`. На Windows для браузеров достаточно `npx playwright install chromium webkit`.
4. Используйте вымышленные файлы. Не коммитьте профили браузера, архивы, ключи или дампы. Сохраните локальную работу моделей и относительные пути. При изменении зависимостей обновите уведомления в THIRD_PARTY.txt.
5. Для изменений хранилища опишите совместимость и восстановление. Для интерфейса приложите скриншоты мобильной версии и проверьте клавиатуру, обе темы и крупный шрифт. Для проблем безопасности см. [SECURITY.md](SECURITY.md).

Branch from main and submit focused changes with a reproduction, tests and mobile screenshots where helpful. Run the commands above. Keep the application usable offline, use synthetic fixtures only, update third-party notices and explain any storage migration. Report vulnerabilities privately. Contributions are licensed under MIT.
