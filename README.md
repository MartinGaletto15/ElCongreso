# PoliticBot 🏛️⚽

**PoliticBot** es un ecosistema completo para la gestión y automatización de salas de Haxball, estructurado como un monorepo para facilitar el desarrollo y la escalabilidad. Incluye una API robusta para el manejo de datos y un bot con lógica avanzada para mejorar la experiencia de juego.

## 🏗️ Estructura del Proyecto

El proyecto utiliza **npm workspaces** y está dividido en las siguientes aplicaciones y paquetes:

- **`apps/api`**: Servidor backend que gestiona la persistencia de datos.
  - **Tecnologías**: Express.js, Sequelize (ORM), SQLite3.
  - **Funcionalidades**: Autenticación JWT, gestión de jugadores, baneos, kits, sugerencias y usuarios.
- **`apps/bot`**: El bot de Haxball que interactúa directamente con la sala.
  - **Librería**: `haxball.js`.
  - **Lógica**: Sistema AFK, anti-flood, seguimiento de MVP, gestión de equipos y votaciones (votekick).
- **`packages/shared`**: Código compartido entre el bot y la API (ej. esquemas de validación).

## 🚀 Instalación y Ejecución

### Requisitos Previos
- Node.js (versión 20+ recomendada).
- Un token de Haxball Headless.

### Configuración
Copia `.env.example` a `.env` en la raíz del proyecto y completa las variables:

| Variable | Descripción |
| --- | --- |
| `HAXBALL_TOKEN` | Token del Haxball Headless Host. **Obligatoria** para arrancar el bot. |
| `ADMIN_AUTH` | Autenticaciones de super administradores, separadas por comas. |
| `DISCORD_WEBHOOK_URL` | Webhook de Discord para notificaciones (opcional). |
| `URL` | URL base de la API que consume el bot. |
| `BOT_SECRET` | Secreto compartido entre el bot y la API. |
| `JWT_SECRET` | Clave para firmar los JWT de la API. |
| `CORS_ORIGIN` | Orígenes permitidos por CORS, separados por comas (opcional; sin valor permite cualquiera). |

```bash
# Linux / macOS
cp .env.example .env
# Windows (PowerShell)
Copy-Item .env.example .env
```

> ⚠️ El token de Haxball es un secreto: nunca lo escribas en el código ni lo subas al repositorio.
> Si se filtró, revócalo y genera uno nuevo en <https://www.haxball.com/headlesstoken>.

### Comandos de Ejecución
Desde la raíz del proyecto:

```bash
# Iniciar la API
npm run start:api

# Iniciar el Bot
npm run start:bot
```

## 🎮 Comandos del Bot

El bot utiliza el prefijo `!` para los comandos.

### Roles y permisos
Cada jugador tiene un rol en la base de datos (`players.role`). El router de
comandos comprueba el nivel del rol antes de ejecutar cada comando:

| Rol | Nivel | Acceso |
| --- | --- | --- |
| `player` | 0 | Comandos de jugador. |
| `mod` | 1 | Además, `!adminkick` y `!adminwarn`. |
| `admin` | 2 | Además, `!rr` y `!adminban`. |
| `owner` | 3 | Además, `!msg` y `!info`. |

Los `auth` incluidos en `ADMIN_AUTH` también reciben permisos de administrador
en la sala, pero los comandos se autorizan siempre por el rol de la base de datos.

### Comandos de Jugador
- `!help`: Muestra los comandos disponibles para tu rol.
- `!afk` / `!back` / `!vuelvo`: Cambia el estado AFK del jugador.
- `!me`: Muestra tus estadísticas (goles, asistencias, MVPs, warns, winrate).
- `!sugerencia [mensaje]`: Envía una sugerencia al sistema.
- `!votekick [id]`: Inicia una votación para expulsar a un jugador.
- `!si`: Vota a favor en una votación activa.
- `!ids`: Muestra la lista de IDs de los jugadores presentes.
- `!ds`: Proporciona el enlace al servidor de Discord.
- `!bb`: Desconecta al jugador de la sala.

### Comandos de Moderador (`mod`)
- `!adminkick [id] [razón]`: Expulsa a un jugador de la sala.
- `!adminwarn [id] [razón]`: Añade una advertencia (a las 3 se aplica un ban de 24 h).

### Comandos de Administrador (`admin`)
- `!rr`: Reinicia el partido actual.
- `!adminban [id] [tipo] [razón]`: Prohíbe la entrada a un jugador. El tipo es opcional: `1` = 24 h (por defecto), `2` = 7 días, `3` = permanente. Si se omite, el segundo argumento se interpreta como parte de la razón.

### Comandos de Owner (`owner`)
- `!msg`: Activa/desactiva la recepción de mensajes de llegada.
- `!info [id]`: Muestra el perfil interno de un jugador.

## 🛠️ Desarrollo

### API Endpoints
La API expone rutas para gestionar el estado global:
- `/api/players`: Estadísticas y perfiles de jugadores.
- `/api/bans`: Control de accesos prohibidos.
- `/api/kits`: Gestión de equipaciones/jerseys.
- `/api/suggestions`: Buzón de sugerencias de los usuarios.

### Logs
El sistema mantiene logs detallados en:
- `apps/api/logs/`: Errores y eventos generales de la API.
- `apps/bot/logs/`: Registro de actividad de la sala y errores del bot.

---
*Desarrollado para la comunidad de Haxball.*
