-- define las tablas, es decir, los grupos de datos que guarda d1 para patitas.
-- cada tabla se crea solo si falta. las fechas se guardan como texto ordenable y los horarios en utc.
-- verdadero y falso se representan con 1 y 0.

-- users guarda las cuentas del panel creadas con npm run user:create.
create table if not exists users (
  id            integer primary key,
  username      text not null unique,
  name          text not null,
  -- aquí se guarda la huella de la contraseña. lib/password.js explica cómo se calcula.
  password_hash text not null,
  created_at    text not null default (datetime('now'))
);

create table if not exists animals (
  id          integer primary key,
  name        text not null,
  species     text not null check (species in ('perro', 'gato')),
  -- «varios» se usa para fichas de animales que se adoptan juntos y se muestran en plural.
  sex         text not null check (sex in ('hembra', 'macho', 'varios')),
  breed       text not null default '',
  -- el panel pide una edad aproximada y guarda una fecha de nacimiento.
  -- así la edad que se muestra en la página va aumentando con el tiempo.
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

-- sales guarda los avisos de ventas solidarias.
create table if not exists sales (
  id          integer primary key,
  title       text not null,
  description text not null default '',
  -- el precio admite texto libre, por ejemplo «$8.000 la pizza».
  price       text not null default '',
  -- las ventas con fecha anterior a hoy dejan de aparecer en la página pública.
  sale_date   text,
  -- instrucciones para hacer el pedido, como un teléfono o un lugar de retiro.
  how_to_order text not null default '',
  photo_url   text not null default '',
  photo_alt   text not null default '',
  -- visible permite ocultar la venta desde el panel sin borrarla.
  visible     integer not null default 1 check (visible in (0, 1)),
  created_at  text not null default (datetime('now')),
  updated_at  text not null default (datetime('now'))
);

-- settings guarda una fila por cada valor de «ajustes».
-- whatsapp es el número al que apuntan los formularios públicos. mercadopago es el alias que aparece en donaciones.
create table if not exists settings (
  key        text primary key,
  value      text not null default '',
  updated_at text not null default (datetime('now'))
);

-- login_attempts guarda los intentos por dirección ip para aplicar el límite de lib/login-limit.js.
-- se limpian los antiguos al registrar un intento y los de esa dirección al iniciar sesión correctamente.
create table if not exists login_attempts (
  id         integer primary key,
  ip         text not null,
  created_at text not null default (datetime('now'))
);
create index if not exists login_attempts_ip_idx on login_attempts (ip, created_at);
