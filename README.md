# WHEEL OF LIFE

Aplicación web de la **Rueda de la Vida**: puntúa diez áreas de 0 a 10, observa los desniveles y decide por dónde empezar.

- **Sin cuenta:** la rueda se queda en el dispositivo y se puede descargar como imagen.
- **Con cuenta aprobada:** ruedas guardadas con fecha, historial, comparador y evolución, y un plan por área con actividades, metas medibles y registro de avance.
- **En equipo:** el coach invita con un enlace y ve solo lo que cada persona decide compartir: rueda promedio, mapa de calor, tendencia, alertas y comentarios.
- **En el teléfono:** se instala como una app y la rueda se puede evaluar sin conexión.

## Requisitos

Node.js 24.15 o posterior y PostgreSQL 15 o posterior (probado con 17 y 18).

## Uso

```bash
npm install
cp .env.example .env     # escribe AUTH_SECRET (32 caracteres al azar) y la contraseña de PostgreSQL
npm run db:migrate       # crea la base wheel_of_life y sus tablas
npm run dev              # http://localhost:3000
```

Si la contraseña tiene símbolos como `@`, `#`, `/` o `%`, en la URL van codificados: `%40`, `%23`, `%2F` y `%25`.

Sin instalar PostgreSQL también se puede: `npm run db:local` levanta uno en el puerto 54329 mientras esté abierto. En `.env`, el puerto es entonces `54329` y la contraseña `postgres`.

Si completas las variables `ADMIN_*` de `.env`, `db:migrate` crea también el primer administrador y muestra un enlace para su contraseña. Para ascender una cuenta que ya existe:

```bash
npm run db:admin -- tu@correo.com
```

La aplicación no envía correos. Quien administra genera desde `/admin` los enlaces de invitación y de contraseña; si olvida la suya, `npm run db:password -- tu@correo.com` le da uno.

### Datos de demostración

```bash
npm run db:demo      # crea de cero la base wheel_of_life_demo y muestra sus cuentas
npm run dev:demo     # la aplicación sobre esa base, en lugar de npm run dev
```

Para una base remota, créala, define `DATABASE_URL` y `MIGRATION_DATABASE_URL` y ejecuta `npm run db:migrate`.

### Copias

```bash
npm run db:backup                  # guarda la base de .env en .local/copias
npm run db:restore -- copia.dump   # la restaura en una base vacía
```

Necesitan `pg_dump` y `pg_restore`. Las copias contienen datos personales.

## Producción

Variables en `.env.example`; `MIGRATION_DATABASE_URL` no se define en el servidor. `/api/salud` indica si la aplicación y la base responden.

```bash
npm run build && npm start         # o con Docker:
docker build -t wheel-of-life .
```

## Comprobaciones

```bash
npm run lint
npm run typecheck
npm test           # unidad y componentes
npm run test:db    # reglas y permisos de la base de datos
npm run build
npm run test:e2e   # extremo a extremo, sobre la compilación; usa Google Chrome
```

## Tecnología

Next.js 16, React 19, TypeScript, Tailwind CSS 4, PostgreSQL, Drizzle, Better Auth, d3-shape y Dexie.
