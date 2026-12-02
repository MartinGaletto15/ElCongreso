import { logger } from "../utils/logger.js";
import { PlayerService } from "../api/PlayerService.js";
import { t } from "../utils/translator.js";

export class StatsManager {
    constructor(context) {
        this.room = context.room;
        this.state = context.state;
        this.notify = context.notify;

        // Estado local del partido
        this.lastKicker = null;
        this.lastAssister = null;
        this.lastKickerTime = 0;
        this.assistTime = 0;
        this.playersInGame = new Map();

        this.ASSIST_EXPIRATION = 10000;
    }

    /**
     * Registra el inicio de una partida para cronometrar a los jugadores.
     */
    startMatchTracking() {
        this.playersInGame.clear();
        this._resetBallStats();

        // Limpiamos el playTime de TODOS los jugadores de la sala (incluso los que están en banco)
        this.room.getPlayerList().forEach(p => {
            const session = this.state.getSession(p.id);
            if (session && session.match) session.match.playTime = 0;
        });

        this.room.getPlayerList().filter(p => p.team !== 0).forEach(p => {
            this.playersInGame.set(p.id, {
                player: p,
                entryTime: Date.now()
            });
        });
    }

    /**
     * Detiene el cronómetro y guarda las estadísticas persistentes en la base de datos.
     */
    async saveAllStats() {
        logger.info("🛑 [Stats] Persistiendo estadísticas en la base de datos...");
        const players = this.room.getPlayerList().filter(p => p.team !== 0);

        // Volcamos el cronómetro de los jugadores actuales a su sesión para que playTime sea preciso
        for (const p of players) {
            const record = this.playersInGame.get(p.id);
            if (record) {
                const durationMs = Date.now() - record.entryTime;
                const session = this.state.getSession(p.id);
                if (session) session.match.playTime = (session.match.playTime || 0) + durationMs;
                this.playersInGame.delete(p.id); // Evitar conteos duplicados al rotar despues
            }
        }

        for (const p of players) {
            const session = this.state.getSession(p.id);
            if (!session || !session.meta.auth) continue;

            const payload = this.state.prepareUpdatePayload(p);
            if (payload) {
                try {
                    const saved = await PlayerService.update(session.meta.auth, payload);

                    // Sin confirmación de la API no tocamos la sesión: el
                    // partido queda pendiente para reintentarse sin duplicar.
                    if (!saved) {
                        logger.error(`[Stats] La API no confirmó el guardado de ${p.name}; se mantiene la sesión para reintentar.`);
                        continue;
                    }

                    this.state.commitMatchStats(p.id);
                    this.state.resetMatchStats(p.id);
                } catch (err) {
                    logger.error(`[Stats] Error al guardar a ${p.name}: ${err}`);
                }
            }
        }
    }

    /**
     * Gestiona el registro de toques de balón y posibles asistencias.
     */
    handleBallKick(player) {
        const now = Date.now();
        const session = this.state.getSession(player.id);

        if (session) {
            session.match.touches++;
            if (typeof session.match.mvpPoints === 'undefined') session.match.mvpPoints = 0;
        }

        if (this.lastKicker && this.lastKicker.id !== player.id) {
            this.lastAssister = this.lastKicker;
            this.assistTime = this.lastKickerTime;
        }

        this.lastKicker = player;
        this.lastKickerTime = now;
    }

    /**
     * Procesa quién marcó el gol y si hubo asistencia o autogol.
     */
    handleGoal(team) {
        const player = this.lastKicker;
        const assist = this.lastAssister;
        const now = Date.now();

        if (!player) return;
        const session = this.state.getSession(player.id);
        if (!session) return;

        // Autogol
        if (player.team !== team) {
            this.notify.alert(t("MATCH.OWN_GOAL", { player: player.name }));
            session.match.ownGoals++;
            this._resetBallStats();
            return;
        }

        // Gol
        session.match.goals++;
        const timeElapsed = now - this.assistTime;

        if (assist && assist.id !== player.id && assist.team === team && timeElapsed <= this.ASSIST_EXPIRATION) {
            const aSession = this.state.getSession(assist.id);
            if (aSession) {
                aSession.match.assists++;
                this.notify.success(t("MATCH.GOAL_SCORED", { player: player.name, assist: assist.name }));
            }
        } else {
            this.notify.success(t("MATCH.GOAL_NO_ASSIST", { player: player.name }));
        }

        this._resetBallStats();
    }

    /**
     * Maneja el cronómetro cuando un jugador entra o sale de un equipo.
     */
    handleTeamChange(player) {
        const now = Date.now();
        if (player.team !== 0) {
            this.playersInGame.set(player.id, { player, entryTime: now });
        } else {
            const record = this.playersInGame.get(player.id);
            if (record) {
                const durationMs = now - record.entryTime;
                const durationSec = (durationMs / 1000).toFixed(1);

                // Acumulamos el tiempo en la sesión del partido
                const session = this.state.getSession(player.id);
                if (session) {
                    session.match.playTime = (session.match.playTime || 0) + durationMs;
                }

                logger.info(`⏱️ ${player.name} jugó ${durationSec}s en este turno.`);
                this.playersInGame.delete(player.id);
            }
        }
    }

    getPlayerPlayTime(playerId) {
        const record = this.playersInGame.get(playerId);
        return record ? Date.now() - record.entryTime : 0;
    }

    _resetBallStats() {
        this.lastKicker = null;
        this.lastAssister = null;
        this.lastKickerTime = 0;
        this.assistTime = 0;
    }
}
