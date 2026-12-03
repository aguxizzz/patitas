-- Tables for the Patitas site, in SQLite for Cloudflare D1. Safe to run again: everything is "if not exists".
-- Applied with `npm run db:setup` (local) or `npm run db:setup:remote`, together with db/seed.sql.
-- SQLite has no date, timestamp or boolean types: dates are 'YYYY-MM-DD' text, timestamps are
-- 'YYYY-MM-DD HH:MM:SS' text in UTC (both sort correctly as text) and booleans are 0/1.

-- People who can log in to /admin. Created from the terminal with `npm run user:create`.
create table if not exists users (
  id            integer primary key,
  username      text not null unique,
  name          text not null,
  -- scrypt hash, see lib/auth.js
  password_hash text not null,
  created_at    text not null default (datetime('now'))
);

create table if not exists animals (
  id          integer primary key,
  name        text not null,
  species     text not null check (species in ('perro', 'gato')),
  -- 'varios' is for animals adopted together (Nube y Sombra): plural labels and "adoptarlos"
  sex         text not null check (sex in ('hembra', 'macho', 'varios')),
  breed       text not null default '',
  -- The panel asks for an approximate age and stores it as a birth date, so the age shown
  -- on the site keeps going up by itself instead of staying "4 meses" forever
  born_on     text not null,
  trait       text not null default '',
  description text not null default '',
  photo_url   text not null default '',
  photo_alt   text not null default '',
  status      text not null default 'disponible' check (status in ('disponible', 'adoptado')),
  adopted_on  text,
  created_at  text not null default (datetime('now')),
  updated_at  text not null default (datetime('now'))
);

-- Fundraising sales the group posts on Instagram (pizzas, pastelitos, raffles...)
create table if not exists sales (
  id          integer primary key,
  title       text not null,
  description text not null default '',
  -- Free text so it can say "$8.000 la pizza" or "2 x $5.000"
  price       text not null default '',
  -- Day of the sale or delivery. Past sales drop off the site by themselves
  sale_date   text,
  -- How to order: a phone, "por mensaje en Instagram", a pickup place...
  how_to_order text not null default '',
  photo_url   text not null default '',
  photo_alt   text not null default '',
  -- Lets them hide a sale without deleting it
  visible     integer not null default 1 check (visible in (0, 1)),
  created_at  text not null default (datetime('now')),
  updated_at  text not null default (datetime('now'))
);

-- Site-wide settings the owners change from the panel ("Ajustes"), one row per key.
-- 'whatsapp': the number the adoption and contact forms send their message to.
-- 'mercadopago': the alias shown in the "Doná" card; empty means "write to us for it"
create table if not exists settings (
  key        text primary key,
  value      text not null default '',
  updated_at text not null default (datetime('now'))
);

-- Login attempts per IP, for the cap in lib/login-limit.js. Rows older than a day get deleted
-- on the next login, and a successful login clears that IP's rows.
create table if not exists login_attempts (
  id         integer primary key,
  ip         text not null,
  created_at text not null default (datetime('now'))
);
create index if not exists login_attempts_ip_idx on login_attempts (ip, created_at);
