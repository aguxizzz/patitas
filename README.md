# Patitas

Sitio web de Patitas, un grupo de protección animal de Aristóbulo del Valle (Misiones). Muestra los perros y gatos en adopción, las ventas solidarias con las que el grupo junta plata, cómo ayudar y donar, y formularios para pedir una adopción o escribir al grupo.

Los dueños del grupo cargan y editan todo desde un panel en `/admin`, sin tocar código. El proyecto se hizo en el colegio y quedó a cargo del colegio, para que lo sigan manteniendo los alumnos de los próximos años.

- Sitio publicado: https://patitas.iadvaristobulo.workers.dev
- Panel: https://patitas.iadvaristobulo.workers.dev/admin/

Este archivo explica el proyecto en general: dónde está alojado, qué cuentas hay, cómo se guarda la información y cómo hacer cambios. Los detalles de cada parte están en los comentarios dentro de cada archivo.

## Qué hace

- página pública con los animales en adopción, armada con los datos que se cargan en el panel
- búsqueda, filtro por especie y por edad, y orden de los animales
- la edad se guarda como fecha de nacimiento, así "4 meses" se actualiza sola con el tiempo
- franja "Ya encontraron casa" con los últimos 12 animales adoptados
- ventas solidarias que dejan de mostrarse solas cuando pasa su fecha
- formularios de adopción y de contacto que abren WhatsApp con el mensaje ya escrito (no se guardan en ningún lado)
- alias de Mercado Pago con botón para copiarlo
- modo claro y oscuro
- panel con usuario y contraseña para cargar animales, ventas y fotos, y para cambiar el WhatsApp y el alias en "Ajustes"

## Cómo funciona, en simple

Un sitio web tiene dos lados:

- **el navegador** (Chrome, el celular de quien visita): muestra la página. Lo que corre ahí está en `public/` y en `templates/`: HTML (la estructura), CSS (los colores y la forma) y JavaScript (lo que pasa cuando se toca un botón).
- **el servidor**: una computadora en internet que recibe los pedidos, lee y guarda datos, y responde. Lo que corre ahí está en `worker.js`, `api/` y `lib/`.

El recorrido de una visita es este:

```
alguien entra a la página
        │
        ▼
  servidor (worker.js) ──── lee animales, ventas y ajustes de la base de datos (D1)
        │                   y los mete en templates/index.html
        ▼
  el navegador recibe la página armada, y además pide:
    - los estilos y el JavaScript de public/   → se mandan tal cual
    - las fotos en /fotos/...                   → el servidor las lee de KV
```

Y cuando alguien del grupo usa el panel:

```
/admin/ (public/admin/)  ──pide──►  /api/session   entrar y salir
                                    /api/animals   listar, crear, editar y borrar animales
                                    /api/sales     lo mismo con las ventas
                                    /api/settings  WhatsApp y alias de Mercado Pago
                                    /api/upload    subir una foto
```

Cada cambio que se guarda en el panel se ve en la página pública al recargarla.

## Dónde está alojado

Todo está en **una sola cuenta de Cloudflare**, la del colegio (se entra con el Gmail institucional). Cloudflare es una empresa que da servidores y almacenamiento; el proyecto usa el plan gratis.

| Pieza | Qué es | Para qué se usa acá |
| --- | --- | --- |
| Worker `patitas` | un programa que corre en los servidores de Cloudflare cada vez que alguien entra | arma la página, atiende el panel y sirve las fotos |
| D1, base `patitas` | una base de datos (tipo SQLite: tablas con filas y columnas) | animales, ventas, ajustes, usuarios del panel e intentos de ingreso |
| KV, espacio `patitas-fotos` | un almacenamiento de "nombre → archivo" | las fotos que se suben desde el panel |

Las tres se ven en el panel de Cloudflare (https://dash.cloudflare.com) en "Workers & Pages", "D1" y "KV". Los identificadores de cada una están en `wrangler.jsonc`.

La dirección `patitas.iadvaristobulo.workers.dev` es gratis y viene con la cuenta. Si algún día se compra un dominio propio (por ejemplo `patitas.com.ar`), que quede a nombre del colegio. Para conectarlo:

1. Agregar el dominio a la cuenta de Cloudflare ("Add a domain", plan Free) y cambiar sus nameservers por los que da Cloudflare, en el sitio donde se compró (DonWeb, de donde salieron las opciones de la propuesta, o nic.ar para un `.com.ar`). Esperar a que figure como "Active".
2. Agregarlo en `wrangler.jsonc`, al mismo nivel que `"workers_dev"`:

   ```jsonc
   "routes": [
     { "pattern": "patitas.com.ar", "custom_domain": true },
     { "pattern": "www.patitas.com.ar", "custom_domain": true }
   ],
   ```

3. Publicar con `npm run deploy`. Cloudflare crea los registros DNS y el certificado https solo.

También se puede conectar desde el panel (Workers & Pages → patitas → Settings → Domains & Routes), pero igual hay que anotarlo en `wrangler.jsonc`: al publicar, Wrangler deja las rutas como dice ese archivo, y una que solo esté en el panel se puede perder. Mantener `"workers_dev": true` para que la dirección de workers.dev siga andando.

Las fotos van en KV y no en R2 (el servicio de Cloudflare pensado para archivos) porque R2 pide cargar una tarjeta aunque se use gratis.

### Límites del plan gratis

Para un grupo de este tamaño sobran, pero conviene saberlos. Se reinician todos los días a las 21 hs de Argentina (00:00 UTC).

- Worker: 100.000 visitas por día, y cada pedido puede usar hasta 10 ms de procesador. Por eso las contraseñas se procesan con un costo bajo (ver `lib/password.js`).
- D1: 5 millones de filas leídas y 100.000 escritas por día, 500 MB por base.
- KV: 1.000 fotos subidas por día y 1 GB en total. El panel achica cada foto antes de subirla y el servidor rechaza las de más de 3 MB.

Si se pasa un límite, esa parte deja de andar hasta el día siguiente; no se cobra nada.

### Historia

Hasta diciembre de 2026 el sitio estaba en Vercel (servidor), Neon (base de datos Postgres) y R2 (fotos), en cuentas personales de quien lo hizo. Se pasó todo a Cloudflare para que quede en una sola cuenta y a nombre del colegio. Esas cuentas viejas ya no se usan.

## Cuentas y accesos

- **Cloudflare**: la del Gmail institucional del colegio. Desde ahí se puede invitar a otras personas como miembros (Manage Account → Members) para que publiquen sin compartir la contraseña.
- **GitHub**: el código está en el GitHub del colegio. Subir cambios a GitHub **no** publica el sitio; eso se hace aparte (ver "Publicar cambios").
- **Panel del sitio**: hay un usuario, `administrador`. La contraseña la tiene el grupo y no está guardada en ningún archivo. Si se pierde, se crea una nueva con el comando de "Cambiar la contraseña del panel".

Ninguna contraseña ni clave secreta va en el código ni en GitHub.

## Variables de entorno y secretos

Una variable de entorno es un valor que el servidor lee de afuera del código, por ejemplo una clave que no conviene que esté en GitHub. Este proyecto usa una sola:

| Variable | Para qué | Dónde se guarda |
| --- | --- | --- |
| `SESSION_SECRET` | firma la cookie que mantiene la sesión del panel abierta (30 días), para que nadie pueda fabricar una | en el sitio publicado: como secreto en Cloudflare. En tu computadora: en el archivo `.dev.vars` |

- `.dev.vars.example` es el modelo: se copia como `.dev.vars` y se completa. `.dev.vars` está en `.gitignore`, así que nunca se sube a GitHub.
- Para cambiar el secreto del sitio publicado: `npx wrangler secret put SESSION_SECRET` (pide el valor). Al cambiarlo, todos los que tenían el panel abierto tienen que volver a entrar; no se pierde nada más.
- Un valor nuevo se genera con `openssl rand -base64 32`, o con cualquier texto al azar de 32 caracteres o más.

Lo demás que necesita el servidor (la base y el espacio de fotos) no son variables sino "bindings": conexiones que Cloudflare le da al Worker, declaradas en `wrangler.jsonc` con los nombres `DB`, `PHOTOS` y `ASSETS`. Los identificadores que aparecen ahí no son secretos: sin entrar a la cuenta no sirven para nada.

## Estructura del proyecto

```
worker.js            puerta de entrada del servidor: según la dirección pedida, decide qué código responde
wrangler.jsonc       configuración de Cloudflare: nombre, cuenta, base, fotos y qué carpeta es pública
package.json         dependencias y los comandos npm run ...

api/                 una "ruta" del servidor por archivo
  page.js            arma la página pública con los datos de la base
  session.js         entrar y salir del panel
  animals.js         animales (crear, editar, borrar)
  sales.js           ventas solidarias
  settings.js        ajustes (WhatsApp y alias)
  upload.js          subida de fotos

lib/                 funciones que comparten las rutas
  db.js              consultas a la base D1
  models.js          revisa los datos que llegan del panel antes de guardarlos; calcula edades
  render.js          convierte cada animal o venta en el HTML de su tarjeta
  storage.js         guardar, servir y borrar fotos en KV
  auth.js            cookie de sesión
  password.js        cifrado de contraseñas
  login-limit.js     tope de 5 intentos de ingreso cada 15 minutos por conexión
  http.js            respuestas en JSON

templates/index.html la página pública, con marcas como <!-- @animals --> que page.js reemplaza por datos

public/              archivos que se mandan al navegador tal cual
  css/               estilos: variables.css (colores y letras), base.css, components.css, sections.css
  js/main.js         interacción de la página pública: filtros, formularios, menú, modo oscuro
  img/               logo y foto de la portada
  admin/             el panel: index.html, admin.css y admin.js

db/
  schema.sql         las tablas de la base
  seed.sql           los 6 animales de ejemplo con los que arrancó el sitio

scripts/
  create-user.js     crea un usuario del panel o le cambia la contraseña
```

### La base de datos

| Tabla | Qué guarda |
| --- | --- |
| `animals` | cada animal: nombre, especie, sexo, fecha de nacimiento, descripción, foto y si está disponible o adoptado |
| `sales` | cada venta solidaria: título, precio, fecha, cómo pedir, foto y si está visible |
| `settings` | los valores de "Ajustes" (`whatsapp`, `mercadopago`) |
| `users` | usuarios del panel, con la contraseña cifrada |
| `login_attempts` | intentos de ingreso fallidos, para frenar a quien prueba contraseñas |

El detalle de cada columna está comentado en `db/schema.sql`.

## Correrlo en tu computadora

Hace falta [Node.js](https://nodejs.org) 20 o más nuevo y una terminal abierta en esta carpeta. No hace falta cuenta de Cloudflare: Wrangler (la herramienta de Cloudflare para trabajar con Workers) simula la base y las fotos en la carpeta `.wrangler/`, separadas de las del sitio publicado.

```sh
npm install                       # descarga wrangler y lo demás que usa el proyecto
cp .dev.vars.example .dev.vars    # después completar SESSION_SECRET adentro
npm run db:setup                  # crea las tablas y carga los animales de ejemplo
npm run user:create -- administrador "Administrador"   # pide una contraseña para el panel local
npm run dev                       # abre el sitio en http://localhost:8787 (panel en /admin/)
```

Lo que se carga en local no aparece en el sitio publicado, y al revés.

Las fotos de los animales de ejemplo no están en el repositorio, así que en local se ven rotas hasta que se cargan. Se pueden bajar del sitio publicado y subir al KV local, una por una:

```sh
npx wrangler kv key get --binding PHOTOS --remote IMG-20260609-WA0012.jpg > IMG-20260609-WA0012.jpg
npx wrangler kv key put --binding PHOTOS --local IMG-20260609-WA0012.jpg --path IMG-20260609-WA0012.jpg
```

(los nombres de las fotos están en `db/seed.sql`; el primer comando necesita haber hecho `npx wrangler login` con la cuenta del colegio)

## Publicar cambios

Una vez probado en local:

```sh
npx wrangler login     # solo la primera vez: abre el navegador para entrar con la cuenta del colegio
npm run deploy         # sube el código nuevo; en unos segundos está en el sitio
```

Publicar reemplaza el código, pero no toca la base ni las fotos: los animales y ventas cargados siguen ahí. Si algo sale mal, en el panel de Cloudflare (Workers & Pages → patitas → Deployments) se puede volver a la versión anterior.

Después de publicar, conviene también subir el cambio a GitHub para que el código quede guardado.

## Cambios comunes

- **Un texto de la página** (portada, preguntas frecuentes, cómo ayudar): `templates/index.html`.
- **Colores o tipos de letra**: `public/css/variables.css`. El modo oscuro tiene sus propios colores en el mismo archivo.
- **El aspecto de una sección**: `public/css/sections.css`, que está ordenado como la página, de arriba a abajo.
- **El WhatsApp o el alias**: no hace falta tocar código, se cambian en el panel, pestaña "Ajustes". Si el WhatsApp queda vacío, los formularios le dicen a la persona que escriba por Instagram.
- **Un dato nuevo de los animales** (por ejemplo "castrado"): hay que tocar varias partes: la columna en la base (ver abajo), `lib/models.js` para aceptarlo, `public/admin/` para el campo del formulario y `lib/render.js` para mostrarlo en la tarjeta.

### Cambiar la base del sitio publicado

`db/schema.sql` solo crea las tablas que faltan; no cambia tablas que ya existen. Para agregar una columna al sitio publicado hay que mandar la orden directo:

```sh
npx wrangler d1 execute patitas --remote --command "alter table animals add column castrado integer not null default 0"
```

y agregar la misma columna en `db/schema.sql` para que una base nueva ya la tenga. Probarlo antes en local, cambiando `--remote` por `--local`.

Ojo: `npm run db:setup:remote` vuelve a correr `schema.sql` y `seed.sql` sobre la base publicada. No borra nada, pero si la tabla de animales quedara vacía, volvería a cargar los animales de ejemplo.

### Recuperar datos borrados

D1 guarda la historia de la base de los últimos 7 días (en el plan gratis). Si se borra algo por error se puede volver la base entera a un momento anterior con `npx wrangler d1 time-travel restore patitas --timestamp=<fecha>`. Las fotos de KV no tienen esa historia.

## Cambiar la contraseña del panel

Desde esta carpeta, con `npx wrangler login` hecho en la cuenta del colegio:

```sh
npm run user:create -- administrador "Administrador" --remote
```

Pide la contraseña nueva (8 caracteres como mínimo). El mismo comando con otro nombre de usuario crea una cuenta nueva para el panel.

## Si algo no anda

- **La página muestra "Error interno"**: el servidor tuvo un error. El detalle queda en Cloudflare, en Workers & Pages → patitas → Logs (se guardan unos días).
- **No se puede entrar al panel después de varios intentos**: hay un bloqueo de 15 minutos por conexión tras 5 intentos fallidos. Esperar y volver a probar.
- **Una foto no sube**: puede ser que pese más de 3 MB o que se haya llegado a las 1.000 subidas del día.
