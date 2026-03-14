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
Crea un archivo `.env` en la raíz del proyecto con las variables necesarias (token de la sala, secretos de JWT, etc.).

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

### Comandos de Jugador
- `!help`: Muestra la ayuda general.
- `!afk` / `!back` / `!vuelvo`: Cambia el estado AFK del jugador.
- `!sugerencia [mensaje]`: Envía una sugerencia al sistema.
- `!votekick [id]`: Inicia una votación para expulsar a un jugador.
- `!si`: Vota a favor en una votación activa.
- `!ids`: Muestra la lista de IDs de los jugadores presentes.
- `!ds`: Proporciona el enlace al servidor de Discord.
- `!bb`: Desconecta al jugador de la sala.

### Comandos de Administrador
- `!helpadmin`: Muestra los comandos administrativos.
- `!rr`: Reinicia el partido actual.
- `!adminkick [id] [razón]`: Expulsa a un jugador de la sala.
- `!adminban [id] [razón]`: Prohíbe la entrada a un jugador (ban).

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
