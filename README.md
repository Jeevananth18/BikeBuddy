# BikeBuddy (steps 1 and 2)
Needs Node.js 22.5+.

1. API/database: `cd server && cp .env.example .env` (set a local `JWT_SECRET`), then `npm install && npm run dev`. SQLite creates `server/bikebuddy.sqlite` automatically; no separate database service is needed.
2. Frontend (second terminal, project root): `npm install && npm run dev`, open http://localhost:5173
3. Tests (third terminal, API running): `cd server && npm test`. Tests use the local database and add test rows.

The local SQLite database is temporary test storage. Back it up or export any data you need before replacing it with Supabase.

API: register, login; bikes (GET, POST, PUT); rides (GET, POST, PUT, DELETE), my-rides; bookings (GET, POST, PATCH); notifications.
Not yet built: reviews API, identity/phone/email/bike verification, rate limiting, chat, admin.
