CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(name) <= 80),
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  city TEXT,
  is_rider INTEGER NOT NULL DEFAULT 0 CHECK(is_rider IN (0, 1))
);

CREATE TABLE IF NOT EXISTS bikes (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  model TEXT NOT NULL CHECK(length(model) <= 100),
  reg_no TEXT NOT NULL UNIQUE CHECK(length(reg_no) <= 20),
  type TEXT,
  cc INTEGER,
  helmet INTEGER NOT NULL DEFAULT 0 CHECK(helmet IN (0, 1)),
  pillion INTEGER NOT NULL CHECK(pillion = 1),
  verification TEXT NOT NULL DEFAULT 'unverified' CHECK(verification IN ('unverified', 'verified'))
);

CREATE TABLE IF NOT EXISTS rides (
  id INTEGER PRIMARY KEY,
  rider_id INTEGER NOT NULL REFERENCES users(id),
  bike_id INTEGER NOT NULL REFERENCES bikes(id),
  src TEXT NOT NULL CHECK(length(src) <= 80),
  dest TEXT NOT NULL CHECK(length(dest) <= 80),
  pickup TEXT NOT NULL CHECK(length(pickup) <= 150),
  drop_at TEXT NOT NULL CHECK(length(drop_at) <= 150),
  ride_date TEXT NOT NULL,
  ride_time TEXT NOT NULL,
  price REAL NOT NULL CHECK(price > 0),
  hours REAL NOT NULL CHECK(hours > 0),
  notes TEXT CHECK(notes IS NULL OR length(notes) <= 500),
  seats INTEGER NOT NULL DEFAULT 1 CHECK(seats BETWEEN 0 AND 1),
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS rides_date_route ON rides(ride_date, src, dest);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY,
  ride_id INTEGER NOT NULL REFERENCES rides(id),
  passenger_id INTEGER NOT NULL REFERENCES users(id),
  pickup TEXT NOT NULL CHECK(length(pickup) <= 150),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Accepted', 'Rejected', 'Cancelled', 'Completed'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id),
  author_id INTEGER NOT NULL REFERENCES users(id),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT CHECK(comment IS NULL OR length(comment) <= 500),
  UNIQUE(booking_id, author_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  message TEXT NOT NULL CHECK(length(message) <= 255),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
