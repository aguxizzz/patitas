# Patitas

Sitio de Patitas, un grupo de protección animal de Aristóbulo del Valle (Misiones). Muestra los perros y gatos en adopción, las ventas solidarias con las que juntan plata y un formulario para pedir una adopción. Los dueños cargan y editan todo desde un panel en `/admin`, sin tocar código.

## Stack

- HTML, CSS y JS sin framework ni build
- Funciones de Vercel en `api/` (Node, `fetch` estándar)
- Postgres en Neon
- Fotos en Cloudflare R2

## Features

- página pública que se arma en el servidor con los animales y ventas de la base
- búsqueda, filtro por especie y edad, orden y favoritos en los animales en adopción
- la edad se guarda como fecha de nacimiento, así "4 meses" sigue sumando sola
- franja de "Ya encontraron casa" con los adoptados
- ventas solidarias que desaparecen solas cuando pasa la fecha
- panel con login para cargar animales y ventas, con subida de fotos a R2
- sesión en cookie firmada, contraseñas con scrypt y tope de 5 intentos de login cada 15 minutos por IP

## Cómo correrlo

Necesita Node 20+ y una base Postgres (Neon o local).

```sh
cp .env.example .env        # completar DATABASE_URL y SESSION_SECRET
npm install
npm run db:setup            # crea las tablas y carga animales de ejemplo
npm run user:create -- administrador "Administrador"   # pide la contraseña
npm run dev                 # http://localhost:3000, panel en /admin
```

Sin las variables de R2, las fotos subidas desde el panel se guardan en `public/uploads/`.

Para producción se sube a Vercel con las mismas variables de `.env.example`.
