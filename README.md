# Магазин обуви

Вариант А. Клиент — React + Vite, сервер — Express + Sequelize + PostgreSQL.

Сервер: создать БД, скопировать `server/.env.example` в `server/.env`, заполнить доступы, затем в папке `server` выполнить `npm install`, `npm run seed`, `npm start`.

Клиент: скопировать `client/.env.example` в `client/.env`, затем в папке `client` выполнить `npm install`, `npm run dev`. Адрес API задаётся через `VITE_API_URL`.

Вход без пароля: `client1`, `client2`, `manager1`, `admin1`.
