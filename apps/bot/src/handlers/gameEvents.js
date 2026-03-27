import { logger } from "../utils/logger.js";
import { roomConfig } from "../core/roomConfig.js";
import { sleep } from "../utils/helpers.js";
import { t } from "../utils/translator.js";

import { StadiumManager } from "../managers/stadium.js";
import { KitManager } from "../managers/kits.js";
import { StatsManager } from "../managers/stats.js";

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

    /**
     * Gestión del flujo de victoria coordinando múltiples managers.
     */
    async onVictory(scores) {
        // 1. MVP y Auditoría de ganadores/perdedores
        this.mvpManager.calculateAndAnnounceMVP();
        this._updateWinnerStatus(scores);
        this._logMatchResults(scores);

        this.room.stopGame();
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

    /**
     * Delegación de eventos de bajo nivel a StatsManager
     */
    onGameStart() {
        this._resetAfkCounters();
        this.stats.startMatchTracking();
    }

    async onGameStop() {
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
        const activePlayers = this.room.getPlayerList().filter(p => {
            const session = this.state.getSession(p.id);
            return session && !session.status.isAfk;
        });

        if (activePlayers.length > roomConfig.playerLimitForTeam * 2) {
            this.teams.handleWinnersStay(scores, matchDuration);
            this.notify.info(t("MATCH.RESERVES_ENTER"));
        } else {
            await this._shuffleTeams(activePlayers);
            this.notify.info(t("MATCH.TEAM_SHUFFLE"));
        }
    }

    async _shuffleTeams(players) {
        players.forEach(p => this.room.setPlayerTeam(p.id, 0));
        await sleep(500);
        for (const player of players) {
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

        logger.info(t("AUDIT.GAME_FINISHED", {
            scoreRed: scores.red,
            scoreBlue: scores.blue,
            redList: redTeam,
            blueList: blueTeam
        }));
    }
}
