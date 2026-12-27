# Huellas

[English version](README.md)

[![CI](https://github.com/kevin0018/Huellas/actions/workflows/ci.yml/badge.svg)](https://github.com/kevin0018/Huellas/actions/workflows/ci.yml)

Huellas reúne la información de cada animal en una cartilla digital. Puedes
consultar su última vacuna, comprobar qué cuidados tiene pendientes o preparar
un resumen para una visita. Si necesitas ayuda en casa, puedes buscar a una
persona voluntaria y escribirle en privado.

[Ejecutar en local](#demo-local-con-docker) · [Interfaz](#interfaz) · [Compartir un resumen](#compartir-un-resumen) · [Operación de la API](docs/OPERATIONS.md) · [English](README.md)

[![Cartilla de Pluma con visitas, tratamientos y vacunas agrupados por año](docs/huellas-preview-es.png)](docs/huellas-preview-es.png)

*Pluma es uno de los ocho animales de Vera. Todas las capturas proceden de una
instalación local con datos ficticios. La [demo con Docker](#demo-local-con-docker)
utiliza tu propia base de datos.*

## Funcionalidades

- **Mis cartillas.** Busca por nombre o raza, consulta los dos avisos prioritarios y abre la lista completa. Puedes completar o posponer un cuidado y programar citas.
- **Ficha de cada animal.** La foto y el nombre permanecen visibles al pasar del perfil al historial o al plan preventivo. Filtra los eventos, consulta el detalle de una visita y adjunta documentos privados.
- **Prevención.** Distingue los cuidados vencidos, los próximos y los que están al día. Cada estimación muestra el último registro y la pauta utilizada para calcular la fecha.
- **Voluntariado.** Filtra anuncios y abre una ficha para consultar la información publicada. Tú decides si quieres contactar.
- **Mis chats.** Consulta los últimos mensajes y carga los anteriores sin perder el punto de lectura. Cada participante tiene su propio contador de mensajes sin leer.
- **Accesibilidad.** La interfaz admite español, inglés y catalán, temas claro y oscuro, navegación con teclado y movimiento reducido. Las mascotas ilustradas reaccionan al cambiar de campo y al mostrar la contraseña.

## Interfaz

| Mis cartillas de Vera | Prevención de Pluma |
| --- | --- |
| [![Ocho animales y dos avisos prioritarios](docs/portfolio/care-agenda-es.jpg)](docs/portfolio/care-agenda-es.jpg) | [![Dos cuidados vencidos de Pluma](docs/portfolio/preventive-plan-es.jpg)](docs/portfolio/preventive-plan-es.jpg) |
| **Buscar voluntarios** | **Mis chats** |
| [![Tablón con buscador y seis anuncios ficticios](docs/portfolio/volunteers-es.jpg)](docs/portfolio/volunteers-es.jpg) | [![Cuatro conversaciones y el chat sobre visitas a gatos](docs/portfolio/chat-es.jpg)](docs/portfolio/chat-es.jpg) |
| **Iniciar sesión** | **Registro** |
| [![Formulario de acceso junto a las tres mascotas ilustradas](docs/portfolio/login-es.jpg)](docs/portfolio/login-es.jpg) | [![Registro con las opciones de titular y voluntariado](docs/portfolio/register-es.jpg)](docs/portfolio/register-es.jpg) |

[Galería completa en español e inglés](docs/portfolio/README.md) · [Recorrido por la versión anterior](docs/media/huellas-tour.mp4) · [Prototipo original](docs/media/legacy-demo.mp4)

## Compartir un resumen

Abre la cartilla y pulsa **Compartir**. Al empezar, todas las casillas están
vacías. Si necesitas un resumen de vacunación, marca **Vacunas** y, si quieres,
elige un intervalo de fechas. Las fechas se aplican a las vacunas y los demás
eventos en UTC. El filtro del historial no afecta al contenido del resumen.

[![Opciones para preparar un resumen sin secciones preseleccionadas](docs/portfolio/sharing-es.jpg)](docs/portfolio/sharing-es.jpg)

Puedes descargar una copia en HTML o revisar la vista previa y confirmar un
enlace de 24 horas. El nombre y el microchip del animal solo aparecen al incluir
su identidad. El resumen excluye los datos de la cuenta del titular y los archivos
privados. Revisa los textos libres por si contienen información personal.

Quien tenga el enlace podrá consultar los datos actualizados de las secciones
elegidas hasta que caduque o lo revoques. Vuelve a **Compartir** para revocarlo.
Las copias descargadas seguirán en manos de sus destinatarios.

Tanto `POST /api/pets/{petId}/health-export` como `POST /api/pets/{petId}/health-shares`
exigen una lista `sections` con al menos un valor y sin repeticiones. Se admiten
`identity`, `critical`, `vaccinations` y `events`. Por ejemplo, `{"sections":["vaccinations"]}`
incluye solo las vacunas. Una selección ausente o inválida devuelve HTTP 400.
Los enlaces existentes conservan las secciones guardadas, incluidos los antiguos
que abarcaban las cuatro.

## Arquitectura

```mermaid
flowchart TD
  UI[Vistas React y hooks de funcionalidades] --> Services[Servicios de aplicación del frontend]
  Services --> HTTP[Adaptadores HTTP y correlación de peticiones]
  UI --> Socket[Cliente Socket.IO]
  HTTP --> API[API Express: disponibilidad, autenticación y propiedad]
  API --> Modules[Raíz de composición y factorías de módulos]
  Modules --> Identity[Identidad y capacidades]
  Modules --> Care[Mascotas, salud y citas]
  Modules --> Community[Comunidad y chat]
  Identity --> Prisma[Repositorios Prisma]
  Care --> Prisma
  Community --> Prisma
  API --> Operations[Disponibilidad y métricas de base de datos]
  Operations --> SQL[Pool mysql2]
  Prisma --> DB[(MySQL)]
  SQL --> DB
  Identity --> Redis[(Redis)]
  Socket --> WS[Handlers Socket.IO autenticados]
  WS --> Community
```

El backend es un **monolito modular** construido de forma incremental. Su raíz
de composición es
[`createApplicationModules.ts`](backend/src/composition/createApplicationModules.ts).
Los módulos usan reglas de dominio, servicios de aplicación y adaptadores de
infraestructura donde esas fronteras resultan útiles. Los repositorios Prisma
persisten los datos del producto; un pool mysql2 independiente sirve a las
comprobaciones de disponibilidad y las métricas. La separación en capas varía
según el módulo.

El frontend se organiza en `app/`, `features/`, `modules/` y `shared/`, mientras
que `Views/` y `Components/` contienen la interfaz.
[`applicationServices.ts`](frontend/src/composition/applicationServices.ts)
compone los adaptadores compartidos. Las rutas privadas validan la sesión remota
y usan las capacidades que devuelve la API. El servidor mantiene la autoridad
sobre las comprobaciones de propiedad.

## Decisiones que merece la pena revisar

- **Un historial de salud:** los eventos registrados por el propietario son editables; los verificados, vinculados a citas o heredados permanecen en modo de lectura.
- **Cuidados preventivos derivados:** se prueban la recurrencia y los límites de fechas, incluidos los años bisiestos, en lugar de guardar un segundo estado editable.
- **Propiedad en la API:** las comprobaciones HTTP y WebSocket protegen los recursos privados aunque un cliente evite la navegación prevista.
- **Traducción en la presentación:** las etiquetas de enumeraciones viven fuera del dominio; cambiar de idioma conserva el contenido del usuario y no vuelve a enviar las peticiones.
- **Fallos operativos explícitos:** `/live` comprueba el proceso; `/ready` consulta Prisma, mysql2 y Redis. La admisión de tráfico a la API depende de esa disponibilidad.
- **Observabilidad con datos limitados:** los logs JSON y las métricas agregadas omiten contenido de salud; los reportes del navegador admiten categorías fijas en lugar de mensajes o trazas.
- **Almacenamiento recuperable:** los backups cifrados de MySQL se autentican antes de importarlos y solo se restauran en una base nueva, con un ensayo reproducible de aislamiento.

## Stack

| Área | Implementación |
| --- | --- |
| Frontend | React 19, TypeScript 5, React Router 7, Vite 7, Tailwind CSS 4 |
| API | Node.js 22, Express 4, TypeScript 5, Socket.IO 4 |
| Persistencia | MySQL 8.4, Prisma 6.19.3, mysql2, Redis 7 |
| Operación | Docker Compose, logs JSON de peticiones, cliente Prometheus, backups AES-256-GCM |
| Verificación | Vitest 3, Testing Library, axe-core, Supertest, Playwright, comprobaciones de contrato OpenAPI |
| Herramientas | pnpm 10.10.0, ESLint, GitHub Actions |

Cada aplicación tiene su propio `package.json` y lockfile de pnpm. El repositorio
no tiene un workspace pnpm en la raíz; usa los comandos por paquete indicados abajo.

## Estructura del proyecto

```text
Huellas/
├── frontend/
│   ├── src/{app,features,modules,shared}/
│   ├── src/{Views,Components,Styles,i18n}/
│   ├── public/media/
│   └── e2e/                         # Recorridos reales de navegador y HTTP
├── backend/
│   ├── src/composition/             # Composición de módulos
│   ├── src/contexts/                # Capacidades de negocio
│   ├── src/{routes,middleware,observability}/
│   ├── src/contracts/openapi.ts
│   ├── prisma/                      # Esquema y migraciones versionadas
│   ├── scripts/                     # Backup cifrado y ensayo de recuperación
│   └── docker-compose.yml           # Entorno de desarrollo
├── compose.e2e.yml                  # Servicios MySQL/Redis desechables
├── docs/                            # Capturas y guía operativa
└── .github/workflows/ci.yml
```

## Demo local con Docker

Requiere Git y Docker con Compose. Esta opción no necesita Node instalado en
el equipo. Desde una copia nueva del repositorio:

```sh
git clone https://github.com/kevin0018/Huellas.git
cd Huellas
docker compose -f backend/docker-compose.yml up --build -d
docker compose -f backend/docker-compose.yml ps
```

Abre [Huellas en local](http://localhost:5173), crea una cuenta y añade una mascota.
La API aplica las migraciones antes de arrancar y el frontend espera a que esté
lista. No hace falta ejecutar el seed y el arranque no reinicia los datos existentes.

| Servicio | Dirección local |
| --- | --- |
| Frontend | http://localhost:5173 |
| API / OpenAPI | http://localhost:3000/api/openapi.json |
| Disponibilidad | http://localhost:3000/ready |
| MySQL | `127.0.0.1:3307` |
| Redis | `127.0.0.1:6379` |
| Adminer | http://localhost:8080 |

`FRONTEND_PORT`, `PORT` y `CORS_ORIGINS` permiten cambiar los puertos públicos y
los orígenes desde el entorno del proceso que ejecuta Compose. Vite redirige
`/api` y `/socket.io` a la API. Compose reserva el puerto 5555, pero no inicia
Prisma Studio automáticamente.

```sh
docker compose -f backend/docker-compose.yml logs --tail=100 api frontend
docker compose -f backend/docker-compose.yml down
```

`down` conserva los volúmenes de la base de datos. El siguiente comando opcional
**borra y sustituye los datos de la aplicación** por datos de desarrollo; úsalo
solo en una base desechable:

```sh
docker compose -f backend/docker-compose.yml exec api pnpm db:seed
```

## Ejecutar Node directamente en el equipo

Usa Node **22.x** (`nvm use` lee `.nvmrc`) y pnpm **10.10.0**. Para esta alternativa,
detén primero el stack completo de Compose para liberar los puertos. Copia los
ejemplos de entorno solo si los archivos `.env` correspondientes no existen:

```sh
corepack enable
corepack prepare pnpm@10.10.0 --activate
pnpm --dir backend install --frozen-lockfile
pnpm --dir frontend install --frozen-lockfile
test -e backend/.env || cp backend/.env.example backend/.env
test -e frontend/.env || cp frontend/.env.example frontend/.env
pnpm --dir backend prisma:generate
docker compose -f backend/docker-compose.yml up -d --wait mysql redis
pnpm --dir backend prisma:deploy
```

Los ejemplos apuntan a los servicios locales de Compose e incluyen credenciales
públicas **solo para desarrollo**. `DATABASE_URL` y las variables `DB_*` deben
apuntar a la misma base MySQL, de modo que la persistencia del producto y las
comprobaciones operativas consulten la misma base.

Ejecuta estos comandos en dos terminales:

```sh
pnpm --dir backend dev
pnpm --dir frontend dev
```

Si cambias el puerto de la API, configura `PORT` en `backend/.env` y pasa
`API_PROXY_TARGET` en el entorno del proceso del frontend. Mantén los orígenes
CORS alineados con la dirección real del frontend. El ejemplo `VITE_SOCKET_URL=/`
mantiene el chat en el mismo origen.

## Verificación

Desde la raíz del repositorio:

| Comprobación | Frontend | Backend |
| --- | --- | --- |
| Lint | `pnpm --dir frontend lint` | `pnpm --dir backend lint` |
| Tipos | `pnpm --dir frontend typecheck` | `pnpm --dir backend typecheck` |
| Pruebas rápidas | `pnpm --dir frontend test:run` | `pnpm --dir backend test` |
| Compilación | `pnpm --dir frontend build` | `pnpm --dir backend build` |

La base local actual es de **228 pruebas de frontend, 275 de backend y 31 E2E**.
La suite de navegador cubre recorridos reales de cuidados, denegaciones de acceso
por propiedad, cambios de contraseña e idioma, diseños responsive y endpoints
operativos. Las pruebas de backend también comprueban contratos, reglas de
recurrencia y fallos de dependencias.

```sh
pnpm --dir frontend exec playwright install --with-deps chromium
docker compose -f compose.e2e.yml up -d --wait
pnpm --dir frontend test:e2e
pnpm --dir backend db:test-recovery
docker compose -f compose.e2e.yml down
```

Estos servicios usan puertos propios y datos efímeros. Consulta la
[guía E2E](frontend/e2e/README.md) antes de cambiar sus conexiones.
El [workflow de CI](.github/workflows/ci.yml) define las comprobaciones de ambos
paquetes, la integración HTTP/navegador real y un job independiente de recuperación
cifrada. Se ejecuta en pull requests y pushes a `main`. El badge enlaza al historial
de ejecuciones remotas; los recuentos anteriores corresponden a verificación local.

## Despliegue y operación

Los Dockerfiles y el stack Compose incluidos son para **desarrollo**. Un entorno
de producción debe servir `frontend/dist` con fallback de SPA, redirigir `/api` y
`/socket.io` (incluida la actualización a WebSocket) y ejecutar el backend compilado
como proceso Node persistente conectado a MySQL y Redis. El servidor preview de
Vite sirve para comprobaciones locales.

Para un despliegue bajo el mismo origen, usa `VITE_API_URL=/api` y
`VITE_SOCKET_URL=/` al compilar el frontend. En el servidor configura
`NODE_ENV=production`, un `JWT_SECRET` privado, `CORS_ORIGINS` explícitos, Redis y
las conexiones Prisma/SQL a la misma base. Aplica `pnpm --dir backend prisma:deploy`,
compila ambos paquetes y ejecuta `pnpm --dir backend start`. Usa TLS y admisión de
tráfico condicionada a la disponibilidad de la API.

Aplica la [migración de lectura del chat](backend/prisma/migrations/20261227113000_chat_read_position/migration.sql)
antes de iniciar la API actualizada. Conserva las marcas de lectura anteriores
basadas en fecha y hora. Publica primero la API para que la paginación del chat,
las lecturas y la vista previa del resumen usen la nueva lógica del servidor.

[OPERATIONS.md](docs/OPERATIONS.md) documenta los identificadores de correlación,
`/metrics` protegido, reportes acotados del navegador, apagado, backups cifrados y
recuperación. `METRICS_TOKEN` es un secreto operativo independiente y nunca una
variable del frontend. Los backups se ejecutan bajo demanda; su programación en
producción, retención externa y custodia de claves dependen del despliegue y no
se configuran automáticamente en este repositorio.

## Alcance, privacidad y atribuciones

Huellas organiza información de cuidados; no diagnostica ni sustituye el consejo
veterinario. Las pautas preventivas necesitan revisión profesional adecuada.
Los recordatorios actuales viven dentro de la aplicación; no hay envío de correo,
recuperación de contraseña por email ni integraciones con clínicas o aseguradoras.
El tablón y el chat no implican un servicio de moderación atendido ni un flujo de
permisos para cuidadores de confianza.

Las capturas de la cartilla y las pruebas usan datos sintéticos. Usa una cuenta desechable para
explorar el proyecto. Cualquier persona que tenga un enlace de resumen no caducado
puede leerlo; elige las secciones y revoca el acceso cuando termines. Los tokens de
sesión se guardan en localStorage del navegador. El proyecto no declara una
certificación de privacidad o seguridad; evalúa el despliegue antes de usar datos
personales o de salud reales.

La interfaz original, el logo y las ilustraciones de mascotas se atribuyen al
equipo del proyecto. Caprasimo y Geist se cargan mediante Google Fonts. Las
dependencias conservan sus propias licencias; no se ha declarado una licencia
general para el proyecto.

## Colaboradores

Todos los colaboradores participaron en frontend y backend. Las áreas principales
originales fueron:

- [Kevin Hernandez · @kevin0018](https://github.com/kevin0018): arquitectura, pruebas y backend.
- [Adriana Elias · @adriElias](https://github.com/adriElias): backend.
- [Aroa Granja · @MissAruru](https://github.com/MissAruru): diseño de interfaz, logo e identidad visual.
- [Fernanda Montalvan · @FerMon98](https://github.com/FerMon98): frontend.
