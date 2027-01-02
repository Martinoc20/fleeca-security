# Fleeca Security

Plataforma institucional privada de gestión interna de Fleeca Security (entorno GTAHub / SAES).

**Stack:** Next.js 16.5 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS v4 · Better Auth 1.7 · Drizzle ORM · PostgreSQL (Supabase) · Vercel.

**Arquitectura MVC:**

| Carpeta | Capa | Contenido |
|---|---|---|
| `models/` | Modelo | Esquema (`schema.ts`), conexión (`db.ts`) y un `*.model.ts` por entidad. Es la única capa que accede a la base de datos. |
| `controllers/` | Controlador | Un `*.controller.ts` por sección: sesión, permisos, validación (`validators/`), reglas (`base/policies.ts`) y auditoría. |
| `views/` | Vista | Interfaz: componentes de cada sección, componentes comunes (`components/`) y hooks. |
| `app/` | Rutas | Solo enrutan: las páginas piden datos a los modelos y renderizan una vista; cada `route.ts` de `app/api` apunta a su controlador. |
| `lib/` | Utilidades | Autenticación (Better Auth), permisos, errores, constantes y servicios externos (Discord). |

## Puesta en marcha

Requisitos: Node.js 20.9 o superior y una base de datos PostgreSQL (Supabase o Neon).

```bash
npm install
cp .env.example .env.local      # rellena las variables (ver abajo)
npm run db:migrate              # crea las tablas, rangos y permisos por defecto
npm run dev                     # http://localhost:3000
```

1. Abre `/registro` y crea la cuenta cuyo usuario coincida con `BOOTSTRAP_ADMIN_USERNAME`. Queda aprobada como **administrador principal**.
2. Entra en **Personal → Nuevo empleado** y registra tu propia ficha con tu mismo usuario de Discord: se vincula automáticamente.
3. A partir de ahí, las cuentas nuevas quedan **Pendientes** y se aprueban desde **Personal → Cuentas**.

La base de datos empieza vacía: no se cargan empleados, operaciones ni registros de ejemplo. Solo se crean los 11 rangos, su matriz de permisos y la configuración inicial.

### Variables de entorno

| Variable | Obligatoria | Uso |
|---|---|---|
| `DATABASE_URL` | Sí | Conexión a la base. En Supabase: **Connect → Transaction pooler** (puerto 6543) con la contraseña de la base. |
| `DATABASE_CA_CERT` | No | Certificado CA de Supabase para verificar el servidor (la conexión va cifrada igual). |
| `BETTER_AUTH_SECRET` | Sí | Secreto de sesiones (≥ 32 caracteres aleatorios). |
| `BETTER_AUTH_URL` | Sí | URL pública de la app, p. ej. `https://fleeca.vercel.app`. |
| `BOOTSTRAP_ADMIN_USERNAME` | Sí (primer arranque) | Usuario que será administrador principal. |
| `DISCORD_BOT_TOKEN` | No | Token del bot. Solo se usa en el servidor. |
| `DATABASE_POOL_MAX` | No | Conexiones por instancia (por defecto 5). |

### Scripts

| Script | Descripción |
|---|---|
| `npm run dev` / `build` / `start` | Desarrollo, compilación y producción. |
| `npm run lint` / `typecheck` | ESLint y TypeScript. |
| `npm run db:migrate` | Aplica las migraciones de `drizzle/`. |
| `npm run db:generate` | Genera una migración tras cambiar `models/schema.ts`. |
| `npm run db:studio` | Explorador de la base de datos. |
| `npm run db:sql` | Regenera `base-de-datos.sql` a partir de las migraciones. |

### Despliegue en Vercel

1. Define las variables de entorno en el proyecto (Production y Preview).
2. Ejecuta `npm run db:migrate` una vez contra la base (Supabase o Neon) (desde tu equipo con `DATABASE_URL` de producción).
3. Despliega. Las migraciones son aditivas y no borran datos.

## Migraciones

- `drizzle/0000_inicial.sql`: todas las tablas (autenticación, personal, operaciones, vehículos, finanzas, disciplina, comunicados, solicitudes y adjuntos, RRHH, notificaciones, auditoría, configuración y bot). Funciona tanto en una base vacía como en la base anterior: crea solo lo que falta, agrega las columnas nuevas a las tablas de Better Auth y aparta la tabla `employees` anterior como `employees_legacy`.
- `drizzle/0001_datos_base.sql`: rangos, permisos por defecto y filas de configuración (idempotente, `ON CONFLICT DO NOTHING`).
- `drizzle/0002_adaptar_base_existente.sql`: si existe `employees_legacy`, importa las fichas aprobadas (rango por nombre; si no coincide, «En Prácticas»), vincula las cuentas con el mismo usuario y las deja aprobadas. Deja constancia en la auditoría. En una base vacía no hace nada.
- `drizzle/0003_seguridad_supabase.sql`: activa RLS sin políticas en todas las tablas y retira los permisos de los roles públicos de Supabase (`anon`, `authenticated`), así nada queda expuesto por la API REST de Supabase. La app se conecta como `postgres` desde el servidor y no se ve afectada. En Neon no cambia nada visible.
- `drizzle/0004_actividades_encargos.sql` a `0008_fleeca_academy_completa.sql`: módulos de actividades, encargos, propuestas, Roadmap y Fleeca Academy.
- `drizzle/0009_divisiones.sql`: cinco divisiones, membresías, rangos base y convocatorias.
- `drizzle/0011_division_application_files.sql`: adjuntos privados de postulaciones a divisiones.
- `drizzle/0013_division_workspaces.sql` a `0016_academy_materials.sql`: rangos, manuales, espacios de trabajo, departamentos, calendario y materiales de Academy. Las migraciones exclusivas de Fleeca Lab no forman parte de Producción.
- `drizzle/0013_division_workspaces.sql`: rangos y permisos independientes, manuales versionados, anuncios y registros de cada división.
- `drizzle/0014_ifa_rank_hierarchy.sql`: jerarquía IFA FJT → FT → SFT → MFT y permisos de administración académica para SFT/MFT.
- `drizzle/0015_departments_calendar.sql`: departamentos internos configurables, integrantes y calendario institucional.
- `drizzle/0016_academy_materials.sql`: biblioteca de documentos y recursos educativos de Fleeca Academy.

Todas se aplican dentro de una transacción: si algo falla, no se cambia nada.

### Sin instalar nada: script SQL único

`base-de-datos.sql` reúne todas las migraciones en un solo archivo. Abrí el **SQL Editor** de Supabase (o Neon), pegá el archivo entero y ejecutalo. Sirve para una base vacía y para la anterior, se puede ejecutar más de una vez y deja las migraciones registradas, así `npm run db:migrate` no las repite. Si cambian las migraciones, se regenera con `npm run db:sql`. La tabla `drizzle/meta/_journal.json` registra todas las migraciones para que el script SQL y `npm run db:migrate` permanezcan sincronizados.

### Si ya tenías una base de datos anterior

- Las cuentas existentes conservan su usuario y contraseña. Las que no tenían ficha aprobada quedan **Pendientes** y aparecen en **Personal → Cuentas**.
- Si la cuenta de `BOOTSTRAP_ADMIN_USERNAME` ya existía, pasa a administrador principal la primera vez que inicia sesión (solo si aún no hay ninguno).
- La tabla `employees_legacy` queda intacta como respaldo. Cuando hayas comprobado que todo se importó bien, puedes borrarla a mano.

## Funcionamiento

- **Autenticación:** solo usuario (nombre de Discord) y contraseña. Estados de cuenta: Pendiente, Aprobada, Rechazada y Suspendida. Una cuenta aprobada se vincula a una ficha existente o crea la suya, sin duplicados.
- **Permisos:** cada rango tiene una matriz de permisos editable en **Configuración**. Además, solo se puede actuar sobre empleados de rango inferior (la Cúpula y el administrador principal, sobre todos). Todo se comprueba en el servidor.
- **Recursos:** los empleados solicitan Ausencia o Baja de actividad con motivo, descripción, fechas y adjuntos (imágenes, PDF o TXT; máx. 4 archivos y 4 MB). Al aprobarse, el estado se refleja en la ficha mientras la solicitud está vigente y vuelve a Activo al terminar o revocarse.
- **Archivos:** se guardan en la propia base de datos y solo se sirven a usuarios autorizados. Se valida el tipo real del archivo.
- **Fleeca Bot:** el token vive solo en `DISCORD_BOT_TOKEN`. Desde el panel se configuran servidor, canal y eventos, y se puede probar la conexión real.
- **Auditoría:** todas las acciones quedan registradas y no existe forma de editarlas ni borrarlas desde la aplicación.
- **Seguridad:** comprobación de origen en las peticiones que modifican datos, límites de intentos de inicio de sesión, cabeceras `noindex`, formulario público con protección antispam.

No subas tokens, contraseñas ni archivos `.env` al repositorio.
