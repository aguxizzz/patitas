# Patitas

Sitio de Patitas, un grupo de protección animal de Aristóbulo del Valle (Misiones). Muestra los perros y gatos en adopción, las ventas solidarias con las que juntan plata y un formulario para pedir una adopción. Los dueños cargan y editan todo desde un panel en `/admin`, sin tocar código.

## Stack

- HTML, CSS y JS sin framework ni build
- Todo en Cloudflare: un Worker sirve la página, el panel y las rutas de `api/`
- Base de datos en D1 (SQLite)
- Fotos en Workers KV, servidas por el mismo Worker en `/fotos/`

## Features

- página pública que se arma en el servidor con los animales y ventas de la base
- búsqueda, filtro por especie y edad y orden en los animales en adopción
- la edad se guarda como fecha de nacimiento, así "4 meses" sigue sumando sola
- franja de "Ya encontraron casa" con los adoptados
- ventas solidarias que desaparecen solas cuando pasa la fecha
- panel con login para cargar animales y ventas, con subida de fotos
- sesión en cookie firmada, contraseñas con scrypt y tope de 5 intentos de login cada 15 minutos por IP

## Cómo correrlo

Necesita Node 20+. En local, wrangler simula la base y las fotos en `.wrangler/`, sin cuenta de Cloudflare.

```sh
npm install
cp .dev.vars.example .dev.vars   # completar SESSION_SECRET
npm run db:setup                 # crea las tablas y carga los animales de ejemplo
npm run user:create -- administrador "Administrador"   # pide la contraseña
npm run dev                      # http://localhost:8787, panel en /admin
```

Las fotos de ejemplo del seed se cargan aparte en el KV local, con
`npx wrangler kv key put --binding PHOTOS --local <archivo>.jpg --path <archivo>.jpg`.

## Publicarlo

Con la cuenta de Cloudflare que va a tener el sitio (`npx wrangler login`):

```sh
npx wrangler d1 create patitas                   # copiar el database_id que devuelve a wrangler.jsonc
npx wrangler kv namespace create patitas-fotos   # copiar el id a wrangler.jsonc
npx wrangler secret put SESSION_SECRET
npm run db:setup:remote
# las fotos del seed, una por una:
npx wrangler kv key put --binding PHOTOS --remote <archivo>.jpg --path <archivo>.jpg
npm run user:create -- administrador "Administrador" --remote
npm run deploy
```
