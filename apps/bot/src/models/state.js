import { toPlayerDTO } from './playersDTO.js';

// Estructura única de stats de partido (evita que create y reset se desincronicen)
const createMatchStats = (playTime = 0) => ({
    goals: 0,
    assists: 0,
    ownGoals: 0,
    touches: 0,
    playTime, // Tiempo total jugado en milisegundos
    mvps: 0,
    mvpPoints: 0
});

class StateManager {
    constructor() {
        this.sessions = new Map(); // Gestión de sesiones por ID de Haxball
        this.limbo = new Map(); // Sesiones eliminadas recientemente para evitar race conditions (Limbo)
        this.limboTimers = new Map(); // Timers de limpieza del limbo por jugador
    }

    _clearLimboTimer(playerId) {
        const timer = this.limboTimers.get(playerId);
        if (timer) {
            clearTimeout(timer);
            this.limboTimers.delete(playerId);
        }
    }

    // --- GESTIÓN DE MEMORIA ---

    createSession(player, dbData) {
        // Al crear una sesión nueva, limpiamos cualquier rastro del ID en el limbo
        // y cancelamos su timer para que no borre una sesión futura.
        this._clearLimboTimer(player.id);
        this.limbo.delete(player.id);

        // El DTO limpia y estructura los datos de la DB inmediatamente
        const persistence = toPlayerDTO(dbData || { auth: player.auth, name: player.name });

        this.sessions.set(player.id, {
            // METADATOS (Identidad fija en la sesión)
            meta: {
                name: player.name,
                auth: player.auth
            },

            // PERSISTENCIA (Espejo de la DB - Stats históricas)
            persistence,

            // STATUS (Estado volátil de la sesión técnica)
            status: {
                isAfk: false,
                isWinning: undefined,
                seeMsg: true,
                afkCounter: 0
            },

            // MATCH (Estadísticas exclusivas del partido en curso)
            match: createMatchStats(),

            // SEGURIDAD (Control de comportamiento)
            security: {
                spamStrikes: 0,
                msgHistory: [],
                lastMessageContent: "",
                repeatedMessageCount: 0,
                shortMute: false
            }
        });
    }

    getSession(playerId) {
        // Buscamos primero en sesiones activas, y si no existe (posible race condition de salida), buscamos en el Limbo
        return this.sessions.get(playerId) || this.limbo.get(playerId);
    }

    /**
     * Construye el payload con los totales que resultarían de aplicar el
     * partido en curso, SIN mutar la persistencia local. La sesión queda
     * intacta hasta que la API confirme el guardado (commitMatchStats).
     */
    prepareUpdatePayload(player) {
        const session = this.sessions.get(player.id);
        if (!session) return null;

        const { persistence: db, match, status } = session;
        const won = status.isWinning === true;
        const lost = status.isWinning === false;

        // El mute vive en la persistencia y debe viajar con cada guardado;
        // si no hay mute activo se envía null para limpiarlo en la DB.
        const mutedUntil = db.isMuted
            ? new Date(db.mutedUntil || 0).toISOString()
            : null;

        // Retornamos el payload limpio para el servicio de Fetch
        return {
            name: player.name,
            goals: db.goals + match.goals,
            assists: db.assists + match.assists,
            ownGoals: db.ownGoals + match.ownGoals,
            touches: db.touches + match.touches,
            reputation: db.reputation,
            mvps: db.mvps + match.mvps,
            wins: db.wins + (won ? 1 : 0),
            losses: db.losses + (lost ? 1 : 0),
            isMuted: db.isMuted ?? false,
            mutedUntil
        };
    }

    /**
     * Aplica el incremento del partido a la persistencia local. Debe llamarse
     * solo después de que la API confirmó el guardado, para no duplicar las
     * estadísticas si la petición falla y se reintenta.
     */
    commitMatchStats(playerId) {
        const session = this.sessions.get(playerId);
        if (!session) return false;

        const { persistence: db, match, status } = session;

        db.goals += match.goals;
        db.assists += match.assists;
        db.ownGoals += match.ownGoals;
        db.touches += match.touches;
        db.mvps += match.mvps;

        if (status.isWinning === true) {
            db.wins += 1;
        } else if (status.isWinning === false) {
            db.losses += 1;
        }

        return true;
    }

    resetMatchStats(playerId) {
        const session = this.sessions.get(playerId);
        if (session) {
            const cachedPlayTime = session.match.playTime || 0;
            session.match = createMatchStats(cachedPlayTime);
            session.status.isWinning = undefined;
        }
    }

    removeSession(playerId) {
        const session = this.sessions.get(playerId);
        if (session) {
            // El motor de Haxball dispara Leave y Kick casi simultáneamente.
            // Movemos la sesión a un "Limbo" temporal por 5 segundos antes de borrarla definitivamente.
            this._clearLimboTimer(playerId);
            this.limbo.set(playerId, session);
            this.sessions.delete(playerId);

            // Limpieza automática tras 5 segundos para no saturar la memoria.
            // Guardamos el handle para poder cancelarlo si el jugador vuelve a entrar.
            const timer = setTimeout(() => {
                this.limbo.delete(playerId);
                this.limboTimers.delete(playerId);
            }, 5000);
            timer.unref?.();
            this.limboTimers.set(playerId, timer);
        }
    }
}

export default new StateManager();