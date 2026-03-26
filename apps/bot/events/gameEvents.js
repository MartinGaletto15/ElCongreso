import { logger } from "../logs/logger.js";
import { roomConfig } from "../config/roomConfig.js";
import { TRAINING_MAP, X2_MAP, X3_MAP } from "../maps/maps.js";
import { sleep } from "../utils/helpers.js";
import { kits } from "../utils/jerseys.js";
import { t } from "../utils/translator.js";
import { PlayerService } from "../api/PlayerService.js";

export class GameEventManager {
    constructor(context) {
        const { room, notify, teams, state, mvpManager } = context;
        this.room = room;
        this.notify = notify;
        this.teams = teams;
        this.state = state;
        this.mvpManager = mvpManager;
        this.currentMap = null;
        this.isChangingMap = false;
        this.lastKicker = null;
        this.lastAssister = null;
        this.lastKickerTime = 0;
        this.assistTime = 0;
        this.playersInGame = new Map();
    }

    /**
     * Se dispara al finalizar un partido.
     * Gestiona MVP, rotación de equipos y cambio de mapa.
     */
    async onVictory(scores) {
        // 1. MVP y Auditoría
        this.mvpManager.calculateAndAnnounceMVP();
        let playersWinners;
        let playersLose;
        if (scores.red > scores.blue) {
            playersWinners = this.room.getPlayerList().filter(p => p.team === 1);
            playersLose = this.room.getPlayerList().filter(p => p.team === 2);
        } else {
            playersWinners = this.room.getPlayerList().filter(p => p.team === 2);
            playersLose = this.room.getPlayerList().filter(p => p.team === 1);
        }
        playersWinners.forEach(p => {
            const session = this.state.getSession(p.id);
            if (session) session.status.isWinning = true;
        });
        playersLose.forEach(p => {
            const session = this.state.getSession(p.id);
            if (session) session.status.isWinning = false;
        });

        const playersList = this.room.getPlayerList();
        this._logMatchResults(scores, playersList);

        this.room.stopGame();
        await sleep(2000);

        // 2. Actualizar estadio según cantidad de jugadores
        this.updateStadium();

        // 3. Filtrado de jugadores activos (No AFK)
        const activePlayers = playersList.filter(p => {
            const session = this.state.getSession(p.id);
            return session && !session.status.isAfk;
        });

        // 4. Lógica de Rotación
        if (activePlayers.length > roomConfig.playerLimitForTeam * 2) {
            this.teams.handleWinnersStay(scores);
            this.notify.info(t("MATCH.RESERVES_ENTER"));
        } else {
            await this._shuffleTeams(activePlayers);
            this.notify.info(t("MATCH.TEAM_SHUFFLE"));
        }

        this.notify.success(t("MATCH.VICTORY_SUMMARY", {
            scoreRed: scores.red,
            scoreBlue: scores.blue
        }));

        await sleep(2000);
        this.room.startGame();
    }

    /**
     * Selecciona uniformes aleatorios.
     */
    setRandomDuelo() {
        const randomIndex = Math.floor(Math.random() * kits.izquierda.length);
        const redKit = kits.izquierda[randomIndex];
        const blueKit = kits.derecha.find(k => k.id === redKit.rival);

        if (!redKit || !blueKit) return logger.error("Error al cargar Kits de uniformes.");

        this.room.setTeamColors(1, redKit.angle, 0xFFFFFF, redKit.colors);
        this.room.setTeamColors(2, blueKit.angle, 0xFFFFFF, blueKit.colors);

        logger.info(`Duelo: ${redKit.name} vs ${blueKit.name}`);
        this.notify.success(t("MATCH.KITS_SELECTED", {
            home: redKit.name,
            away: blueKit.name
        }));
    }

    /**
     * Cambia el mapa automáticamente según el flujo de jugadores.
     */
    async updateStadium() {
        if (this.isChangingMap) return;

        const count = this.room.getPlayerList().filter(p => {
            const s = this.state.getSession(p.id);
            return s && !s.status.isAfk;
        }).length;

        let targetMap;
        if (count <= 1) targetMap = TRAINING_MAP;
        else if (count < 5) targetMap = X2_MAP;
        else targetMap = X3_MAP;

        if (this.currentMap === targetMap) return;

        this.isChangingMap = true;
        try {
            this.room.stopGame();
            this.room.setCustomStadium(targetMap);
            this.currentMap = targetMap;
            await sleep(2000);
            this.room.startGame();
            logger.info(`🏟️ Recinto actualizado a: ${count} jugadores.`);
        } finally {
            this.isChangingMap = false;
        }
    }

    onGameStart() {
        this.room.getPlayerList().forEach(p => {
            const session = this.state.getSession(p.id);
            if (session) session.status.afkCounter = 0;
        });
        this.playersInGame.clear();
        this.room.getPlayerList().filter(p => p.team !== 0).forEach(p => {
            this.playersInGame.set(p.id, {
                player: p,
                entryTime: Date.now()
            });
        });
    }

    // En tu archivo del Bot (gameEvents.js o donde esté onGameStop)

    async onGameStop() {
        logger.info("🛑 [GAME] Partida finalizada. Guardando stats...");

        // Obtenemos jugadores en cancha
        const players = this.room.getPlayerList().filter(p => p.team != 0);

        for (const p of players) {
            // 1. RECUPERAMOS LA SESIÓN (Aquí está el Auth seguro)
            const session = this.state.getSession(p.id);

            if (!session) {
                logger.error(`[ERROR] No hay sesión para el jugador ${p.name}`);
                continue;
            }

            // 2. EXTRAEMOS EL AUTH DE LA SESIÓN (No del player de haxball)
            const safeAuth = session.meta.auth;

            // Debug para confirmar que ahora sí tenemos el Auth
            logger.info(`[DEBUG] Guardando a: ${p.name} | Auth: ${safeAuth}`);

            if (!safeAuth) {
                logger.error(`[ERROR] Auth perdido para ${p.name}. No se puede guardar.`);
                continue;
            }

            // 3. Preparamos datos
            const payload = this.state.prepareUpdatePayload(p);

            if (payload) {
                // 4. Enviamos usando el Auth seguro
                await PlayerService.update(safeAuth, payload).catch(err => {
                    logger.error(`[FETCH ERROR] Falló guardado de ${p.name}: ${err}`);
                });

                // 5. Reseteamos stats del partido
                this.state.resetMatchStats(p.id);
            }
        }

        logger.info("✅ [GAME] Proceso de guardado finalizado.");
    }

    /**
     * Procesa quién hizo el gol, asistencias y autogoles.
     */
    onTeamGoal(team) {
        const player = this.lastKicker;
        const assist = this.lastAssister;
        const now = Date.now();
        const ASSIST_EXPIRATION = 7000;

        if (!player) return logger.warn(`[GOAL] Gol sin pateador registrado.`);

        const session = this.state.getSession(player.id);
        if (!session) return;

        // 1. GOL EN CONTRA (Ruta: session.match)
        if (player.team !== team) {
            logger.info(`[GOAL] Autogol de ${player.name}`);
            this.notify.alert(t("MATCH.OWN_GOAL", { player: player.name }), null, false);
            session.match.ownGoals++;
            this._resetBallStats();
            return;
        }

        // 2. GOL A FAVOR
        session.match.goals++;

        // Inicialización de seguridad para puntos MVP
        if (typeof session.match.mvpPoints === 'undefined') session.match.mvpPoints = 0;

        // 3. ASISTENCIA
        const timeElapsed = now - this.assistTime;
        if (assist && assist.id !== player.id && assist.team === team && timeElapsed <= ASSIST_EXPIRATION) {
            const aSession = this.state.getSession(assist.id);
            if (aSession) {
                aSession.match.assists++;
                if (typeof aSession.match.mvpPoints === 'undefined') aSession.match.mvpPoints = 0;
                this.notify.success(t("MATCH.GOAL_SCORED", { player: player.name, assist: assist.name }));
                logger.info(`[GOAL] Gol de ${player.name} (Asistencia: ${assist.name})`);
            }
        } else {
            this.notify.success(t("MATCH.GOAL_NO_ASSIST", { player: player.name }));
            logger.info(`[GOAL] Gol de ${player.name} (Sin asistencia)`);
        }

        this._resetBallStats();
    }

    /**
     * Registra cada toque de balón para determinar asistencias y estadísticas.
     */
    onPlayerBallKick(player) {
        const now = Date.now();

        // Si el que patea es distinto al anterior, el anterior es el potencial asistidor
        if (this.lastKicker && this.lastKicker.id !== player.id) {
            this.lastAssister = this.lastKicker;
            this.assistTime = this.lastKickerTime;
        }

        const session = this.state.getSession(player.id);
        if (session) {
            session.match.touches++;
            if (typeof session.match.mvpPoints === 'undefined') session.match.mvpPoints = 0;
        }

        this.lastKicker = player;
        this.lastKickerTime = now;
    }

    onPlayerTeamChange(changedPlayer) {
        const p = changedPlayer; // Corrección: Declarar la variable
        const now = Date.now();

        // Si entra a jugar (Equipo 1 o 2)
        console.log("cambio de equipo: ", p.name, " -> ", p.team);
        if (p.team !== 0) {
            // Solo registramos el tiempo si NO estaba ya jugando.
            // Esto evita reiniciar el contador si cambia de Red a Blue directamente.
            const exist = this.playersInGame.has(p.id);
            if (!exist) {
                this.playersInGame.set(p.id, {
                    player: p,
                    entryTime: now
                });
                logger.info(`⏱️ Cronómetro iniciado para ${p.name}`);
            } else {
                this.playersInGame.delete(p.id);
                this.playersInGame.set(p.id, {
                    player: p,
                    entryTime: now
                });
                logger.info(`⏱️ Cronómetro reiniciado para ${p.name}`);
            }
        }
        // Si sale a Espectador (Equipo 0)
        else {
            const record = this.playersInGame.get(p.id);

            if (record) {
                // Aquí tienes el tiempo total que jugó antes de salir
                const durationSeconds = ((now - record.entryTime) / 1000).toFixed(1);

                logger.info(`⏹️ ${p.name} jugó durante ${durationSeconds} segundos.`);

                // Limpiamos el registro
                this.playersInGame.delete(p.id);
            }
        }
    }

    getPlayerPlayTime(playerId) {
        const record = this.playersInGame.get(playerId);
        if (!record) return 0;
        return Date.now() - record.entryTime; // Retorna milisegundos
    }

    _resetBallStats() {
        this.lastAssister = null;
        this.lastKicker = null;
        this.lastKickerTime = 0;
        this.assistTime = 0;
    }

    // --- MÉTODOS PRIVADOS ---

    _logMatchResults(scores, players) {
        const redTeam = players.filter(p => p.team === 1).map(p => p.name).join(", ") || "Vacío";
        const blueTeam = players.filter(p => p.team === 2).map(p => p.name).join(", ") || "Vacío";

        logger.info(t("AUDIT.GAME_FINISHED", {
            scoreRed: scores.red,
            scoreBlue: scores.blue,
            redList: redTeam,
            blueList: blueTeam
        }));
    }

    async _shuffleTeams(players) {
        players.forEach(p => this.room.setPlayerTeam(p.id, 0));
        await sleep(500);

        for (const player of players) {
            if (this.state.getSession(player.id)) {
                this.teams.autoAssignTeam(player);
                await sleep(50);
            }
        }
    }
}