# BikeBuddy (steps 1 and 2)
Needs Node.js 20.6+ and MySQL 8.0.16+.

1. Database: `mysql -u root -p < server/schema.sql`
2. API: `cd server && cp .env.example .env` (edit it), then `npm install && npm run dev`
3. Frontend (second terminal, project root): `npm install && npm run dev`, open http://localhost:5173
4. Tests (third terminal, API running): `cd server && npm test`. Use a development database; it adds test rows.

API: register, login; bikes (GET, POST, PUT); rides (GET, POST, PUT, DELETE), my-rides; bookings (GET, POST, PATCH); notifications.
Not yet built: reviews API, identity/phone/email/bike verification, rate limiting, chat, admin.
