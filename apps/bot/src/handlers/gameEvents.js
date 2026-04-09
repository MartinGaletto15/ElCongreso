import { logger } from "../utils/logger.js";
import { roomConfig } from "../core/roomConfig.js";
import { sleep } from "../utils/helpers.js";
import { t } from "../utils/translator.js";

import { StadiumManager } from "../managers/stadium.js";
import { KitManager } from "../managers/kits.js";
import { StatsManager } from "../managers/stats.js";
import { webhook } from "../utils/webhook.js";

export class GameEventManager {
    constructor(context) {
        this.room = context.room;
        this.notify = context.notify;
        this.teams = context.teams;
        this.state = context.state;
        this.mvpManager = context.mvp;

        // Managers especializados
        this.stadium = new StadiumManager(context);
        this.kits = new KitManager(context);
        this.stats = new StatsManager(context);
    }

    async onVictory(scores) {
        // 1. MVP y Auditoría de ganadores/perdedores
        this.mvpManager.calculateAndAnnounceMVP();
        this._updateWinnerStatus(scores);
        this._logMatchResults(scores);

        this.room.stopGame();

        try {
            const replay = this.room.stopRecording();
            
            // Formato de fecha argentina: DD-MM-YYYY_HHmm
            const now = new Date();
            const dateStr = now.toLocaleString("es-AR", { 
                timeZone: "America/Argentina/Buenos_Aires",
                day: "2-digit", month: "2-digit", year: "numeric",
                hour: "2-digit", minute: "2-digit", hour12: false
            }).replace(/\//g, "-").replace(", ", "_").replace(":", "");

            const fileName = `Congreso_${dateStr}_Rojo${scores.red}-Azul${scores.blue}.hbr`;

            // Obtener formaciones
            const players = this.room.getPlayerList();
            const redPlayers = players.filter(p => p.team === 1).map(p => p.name).join(", ");
            const bluePlayers = players.filter(p => p.team === 2).map(p => p.name).join(", ");

            const message = t("AUDIT.REPLAY_SENT_DISCORD", {
                scoreRed: scores.red,
                scoreBlue: scores.blue,
                redPlayers: redPlayers || "Vacío",
                bluePlayers: bluePlayers || "Vacío",
                date: now.toLocaleDateString("es-AR") + " " + now.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })
            });

            webhook.sendFile(replay, fileName, message);
        } catch (error) {
            logger.error(`[Webhook] Error al capturar repetición: ${error.message}`);
        }

        await sleep(2000);

        // 2. Gestionar Cambio de Estadio y Rotación
        const matchDuration = scores.time;
        await this.stadium.updateStadium();
        await this._handleRotation(scores, matchDuration);

        this.notify.success(t("MATCH.VICTORY_SUMMARY", {
            scoreRed: scores.red,
            scoreBlue: scores.blue
        }));

        await sleep(2000);
        this.room.startGame();
    }

    onGameStart() {
        this.room.startRecording();
        this._resetAfkCounters();
        this.stats.startMatchTracking();
    }

    async onGameStop() {
        this.room.stopRecording();
        await this.stats.saveAllStats();
    }

    onTeamGoal(team) {
        this.stats.handleGoal(team);
    }

    onPlayerBallKick(player) {
        this.stats.handleBallKick(player);
    }

    onPlayerTeamChange(player) {
        this.stats.handleTeamChange(player);
    }

    /**
     * Delegación a KitManager
     */
    setRandomDuelo() {
        this.kits.setRandomDuelo();
    }

    /**
     * Delegación a StadiumManager
     */
    async updateStadium() {
        await this.stadium.updateStadium();
    }

    // --- MÉTODOS DE APOYO (Lógica de flujo) ---

    _updateWinnerStatus(scores) {
        const winningTeam = scores.red > scores.blue ? 1 : 2;
        this.room.getPlayerList().forEach(p => {
            const session = this.state.getSession(p.id);
            if (session && p.team !== 0) {
                session.status.isWinning = (p.team === winningTeam);
            }
        });
    }

    async _handleRotation(scores, matchDuration) {
        const waitingReserves = this.teams._getAvailableReserves();

        if (waitingReserves.length === 0) {
            this.notify.info(t("MATCH.TEAM_SHUFFLE"));
            const activePlayers = this.room.getPlayerList().filter(p => p.team !== 0);
            await this._shuffleTeams(activePlayers);
        } else {
            this.teams.handleWinnersStay(scores, matchDuration);
            this.notify.info(t("MATCH.RESERVES_ENTER"));
        }
    }

    async _shuffleTeams(players) {
        players.forEach(p => this.room.setPlayerTeam(p.id, 0));
        await sleep(500);

        // Mezclar aleatoriamente el array para que los jugadores se agrupen diferente
        const shuffled = [...players].sort(() => Math.random() - 0.5);

        for (const player of shuffled) {
            this.teams.autoAssignTeam(player);
            await sleep(50);
        }
    }

    _resetAfkCounters() {
        this.room.getPlayerList().forEach(p => {
            const session = this.state.getSession(p.id);
            if (session) session.status.afkCounter = 0;
        });
    }

    _logMatchResults(scores) {
        const players = this.room.getPlayerList();
        const redTeam = players.filter(p => p.team === 1).map(p => p.name).join(", ") || "Vacío";
        const blueTeam = players.filter(p => p.team === 2).map(p => p.name).join(", ") || "Vacío";
        const subList = players.filter(p => {
            const session = this.state.getSession(p.id);
            return p.team === 0 && session && !session.status.isAfk;
        }).map(p => p.name).join(", ") || "Ninguno";

        logger.info(t("AUDIT.GAME_FINISHED", {
            scoreRed: scores.red,
            scoreBlue: scores.blue,
            redList: redTeam,
            blueList: blueTeam,
            subList: subList
        }));
    }
}
