# Безопасность / Security

Сообщайте об уязвимостях через [закрытый отчёт GitHub](https://github.com/monktelegramov/offday/security/advisories/new). Укажите версию, браузер, шаги воспроизведения на вымышленных материалах и возможное влияние. Не публикуйте личные данные, коды, реальные билеты, парольные фразы или архивы. Поддерживается последняя версия ветки 0.1.x.

## Границы защиты

- Хранилище содержит одну зашифрованную запись в IndexedDB. Входная фраза проходит PBKDF2-HMAC-SHA-256 (600 000 итераций, случайная соль 16 байт). Web Crypto создаёт неизвлекаемый ключ AES-GCM-256. Каждая запись получает новый случайный 96-битный IV. Архив использует новую соль и отдельную фразу. Заголовок OFFDAY01, соль, IV, шифротекст и тег 128 бит составляют формат .offday. Смена формата требует новой версии.
- В открытом виде остаются размер записи, идентификатор ревизии, настройки темы и шрифта, публичные ресурсы приложения. Расшифрованные материалы существуют в памяти открытой страницы. Блокировка удаляет ссылки на ключ и состояние. Браузер управляет памятью и диском, гарантированного затирания нет. После сна или сворачивания проверка таймера выполняется при возвращении. Другие вкладки блокируются независимо.
- Встроенная проверка шаблонов не способна обнаружить все секреты. Пользователь проверяет документы и статические коды. Не открывайте недоверенные документы и архивы. Просмотр PDF выполняется через PDF.js в canvas. Страница не переходит по найденным ссылкам.
- Защита рассчитана на конфиденциальность данных в покое. Слабые фразы, скомпрометированный браузер, расширения, вредоносное обновление, скриншоты и доступ к разблокированной вкладке остаются рисками. У GitHub Pages несколько проектов владельца могут иметь общий origin. Для важных данных используйте собственный изолированный HTTPS-домен и проверенную сборку.
- Запросы статических файлов раскрывают хостингу обычные сетевые метаданные. Загрузка незашифрованного оригинала и печать выходят за границы приложения. Удаление хранилища не затрагивает внешние файлы, резервные копии или уже открытые вкладки. Закройте их отдельно.

## Reporting

Use the [private reporting form](https://github.com/monktelegramov/offday/security/advisories/new). Include version, impact and a minimal reproduction with synthetic data. Never include real documents, credentials, codes or archives. Only the latest 0.1.x release is supported.

Encryption protects stored content. It cannot protect an unlocked session, a compromised browser or host, weak passphrases, printing or copies saved outside the app. Tabs lock independently. Closing a tab releases references but cannot guarantee erasure. Use an isolated HTTPS origin for stronger separation from other sites. The app has not undergone an independent security audit.

[Web Crypto AES-GCM](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams) · [OWASP PBKDF2 guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
