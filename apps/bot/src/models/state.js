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
    }

    // --- GESTIÓN DE MEMORIA ---

    createSession(player, dbData) {
        // Al crear una sesión nueva, limpiamos cualquier rastro del ID en el limbo para evitar conflictos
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

    prepareUpdatePayload(player) {
        const session = this.sessions.get(player.id);
        if (!session) return null;

        const { persistence: db, match } = session;

        // Actualizamos la persistencia local en memoria
        db.goals += match.goals;
        db.assists += match.assists;
        db.ownGoals += match.ownGoals;
        db.touches += match.touches;
        db.mvps += match.mvps;

        if (session.status.isWinning) {
            db.wins += 1;
        } else if (session.status.isWinning === false) {
            db.losses += 1;
        }

        // Retornamos el payload limpio para el servicio de Fetch
        return {
            name: player.name,
            goals: db.goals,
            assists: db.assists,
            ownGoals: db.ownGoals,
            touches: db.touches,
            reputation: db.reputation,
            mvps: db.mvps,
            wins: db.wins,
            losses: db.losses
        };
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
            this.limbo.set(playerId, session);
            this.sessions.delete(playerId);

            // Limpieza automática tras 5 segundos para no saturar la memoria
            setTimeout(() => {
                this.limbo.delete(playerId);
            }, 5000);
        }
    }
}

export default new StateManager();