CREATE TABLE customers (
  id TEXT PRIMARY KEY NOT NULL,
  created_at INTEGER NOT NULL,
  last_step INTEGER NOT NULL DEFAULT -1,
  session_hash TEXT UNIQUE,
  expires_at INTEGER
);
--> statement-breakpoint
CREATE TABLE limits (
  bucket TEXT PRIMARY KEY NOT NULL,
  hits INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE bookings (
  id TEXT PRIMARY KEY NOT NULL,
  customer TEXT NOT NULL REFERENCES customers(id),
  request_key TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('home','spa')),
  area TEXT NOT NULL,
  service INTEGER NOT NULL,
  duration INTEGER NOT NULL,
  day TEXT NOT NULL,
  hour TEXT NOT NULL,
  start_at INTEGER NOT NULL,
  end_at INTEGER NOT NULL,
  price INTEGER NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT,
  lat REAL,
  lng REAL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','declined','cancelled')),
  technician TEXT,
  venue TEXT,
  technician_key TEXT,
  venue_key TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(customer,request_key)
);
--> statement-breakpoint
CREATE INDEX bookings_owner ON bookings(customer,start_at);
--> statement-breakpoint
CREATE INDEX bookings_schedule ON bookings(status,start_at);
--> statement-breakpoint
CREATE INDEX limits_expiry ON limits(expires_at);
--> statement-breakpoint
CREATE INDEX customers_unverified ON customers(last_step,created_at);
--> statement-breakpoint
CREATE INDEX bookings_expiry ON bookings(end_at);
