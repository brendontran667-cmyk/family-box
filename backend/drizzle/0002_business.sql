CREATE TABLE business (
  id INTEGER PRIMARY KEY CHECK(id=1),
  version INTEGER NOT NULL,
  config TEXT NOT NULL
);
--> statement-breakpoint
ALTER TABLE bookings ADD COLUMN detail TEXT;
--> statement-breakpoint
CREATE TABLE receipts (
  booking TEXT PRIMARY KEY NOT NULL,
  day TEXT NOT NULL,
  paid_at INTEGER NOT NULL,
  mode TEXT NOT NULL,
  service TEXT NOT NULL,
  area TEXT NOT NULL,
  tech TEXT NOT NULL,
  tech_id INTEGER,
  venue TEXT,
  spa_id INTEGER,
  amount INTEGER NOT NULL CHECK(amount>0),
  tip INTEGER NOT NULL CHECK(tip>=0),
  tech_amount INTEGER NOT NULL,
  spa_amount INTEGER NOT NULL,
  platform INTEGER NOT NULL CHECK(platform>=0),
  settled_at INTEGER,
  CHECK(amount+tip=tech_amount+spa_amount+platform)
);
--> statement-breakpoint
CREATE INDEX receipts_day ON receipts(day);
--> statement-breakpoint
CREATE TABLE reviews (
  booking TEXT PRIMARY KEY NOT NULL REFERENCES receipts(booking),
  stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
