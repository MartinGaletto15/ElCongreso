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
        this.stadium.waitForPendingSave = () => this._waitForPendingSave();
        this.kits = new KitManager(context);
        this.stats = new StatsManager(context);

        // Sincronización del final de partido: evita que un guardado async se
        // cruce con la rotación o con el inicio del siguiente partido.
        this._stopPromise = null;
        this._isRecording = false;
        this._matchEnding = false;
    }

    async onVictory(scores) {
        this._matchEnding = true;

        try {
            // La repetición debe capturarse antes de detener el partido: si
            // onGameStop la detiene primero, el archivo llega vacío.
            const replay = this._takeReplay();

            // 1. MVP y Auditoría de ganadores/perdedores (antes del guardado)
            await this.mvpManager.calculateAndAnnounceMVP();
            this._updateWinnerStatus(scores);
            this._logMatchResults(scores);

            // 2. Detener el partido y esperar a que onGameStop persista las
            // estadísticas antes de tocar equipos, mapa o iniciar otra partida.
            this.room.stopGame();
            await this._waitForPendingSave();

            this._sendReplay(replay, scores);

            await sleep(2000);

            // 3. Gestionar Cambio de Estadio y Rotación. El partido ya está
            // detenido: solo se cambia el mapa, sin un startGame intermedio.
            const matchDuration = scores.time;
            await this.stadium.updateStadium({ restart: false });
            await this._handleRotation(scores, matchDuration);

            this.notify.success(t("MATCH.VICTORY_SUMMARY", {
                scoreRed: scores.red,
                scoreBlue: scores.blue
            }));

            await sleep(2000);
            this.room.startGame();
        } finally {
            this._matchEnding = false;
        }
    }

    onGameStart() {
        this.room.startRecording();
        this._isRecording = true;
        this._resetAfkCounters();
        this.stats.startMatchTracking();
    }

    async onGameStop() {
        // Si ya hay un guardado en curso, no lo duplicamos (stopGame puede
        // dispararse más de una vez durante el cierre del partido).
        if (this._stopPromise) return this._stopPromise;

        this._takeReplay();
        this._stopPromise = this.stats.saveAllStats();

        try {
            await this._stopPromise;
        } finally {
            this._stopPromise = null;
        }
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
    async setRandomDuelo() {
        await this.kits.setRandomDuelo();
    }

    /**
     * Reinicio manual (!rr): espera el guardado disparado por stopGame antes
     * de iniciar la siguiente partida, para no resetear estadísticas a mitad
     * de la persistencia.
     */
    async restartMatch() {
        this._matchEnding = true;
        try {
            this.room.stopGame();
            await this._waitForPendingSave();
            this.room.startGame();
        } finally {
            this._matchEnding = false;
        }
    }

    /**
     * Delegación a StadiumManager.
     * Durante el cierre de un partido se ignora: el propio onVictory decide
     * cuándo cambiar el mapa y cuándo volver a iniciar.
     */
    async updateStadium(options = {}) {
        if (this._matchEnding) return;
        await this.stadium.updateStadium(options);
    }

    // --- MÉTODOS DE APOYO (Lógica de flujo) ---

    _takeReplay() {
        if (!this._isRecording) return null;

        this._isRecording = false;
        try {
            return this.room.stopRecording();
        } catch (error) {
            logger.error(`[Replay] Error al detener la grabación: ${error.message}`);
            return null;
        }
    }

    async _waitForPendingSave() {
        if (this._stopPromise) await this._stopPromise;
    }

    _sendReplay(replay, scores) {
        if (!replay) return;

        try {
            const now = new Date();
            const timeZone = "America/Argentina/Buenos_Aires";

            // Formato de fecha argentina: DD-MM-YYYY_HHmm
            const dateStr = now.toLocaleString("es-AR", {
                timeZone,
                day: "2-digit", month: "2-digit", year: "numeric",
                hour: "2-digit", minute: "2-digit", hour12: false
            }).replace(/\//g, "-").replace(", ", "_").replace(":", "");

            const fileName = `Congreso_${dateStr}_Rojo${scores.red}-Azul${scores.blue}.hbr`;

            // Formaciones: una línea por jugador para que el embed se lea como plantilla.
            const players = this.room.getPlayerList();
            const formatTeam = (team) => {
                const names = players
                    .filter(p => p.team === team && p.name?.trim())
                    .map(p => `• ${p.name.trim()}`);

                return names.length > 0
                    ? names.join("\n")
                    : t("AUDIT.REPLAY_EMBED.EMPTY_TEAM");
            };

            const winnerText = scores.red > scores.blue
                ? t("AUDIT.REPLAY_EMBED.WINNER_RED")
                : scores.blue > scores.red
                    ? t("AUDIT.REPLAY_EMBED.WINNER_BLUE")
                    : t("AUDIT.REPLAY_EMBED.DRAW");

            // El embed toma el color del ganador (gris si empatan).
            const winnerColor = scores.red === scores.blue
                ? 0x95A5A6
                : scores.red > scores.blue ? 0xE6413D : 0x3498DB;

            const readableDate = now.toLocaleString("es-AR", {
                timeZone,
                dateStyle: "long",
                timeStyle: "short"
            });

            const embed = {
                title: t("AUDIT.REPLAY_EMBED.TITLE"),
                description: [
                    t("AUDIT.REPLAY_EMBED.RESULT", { scoreRed: scores.red, scoreBlue: scores.blue }),
                    winnerText
                ].join("\n"),
                color: winnerColor,
                fields: [
                    { name: t("AUDIT.REPLAY_EMBED.RED_TEAM"), value: formatTeam(1), inline: true },
                    { name: t("AUDIT.REPLAY_EMBED.BLUE_TEAM"), value: formatTeam(2), inline: true }
                ],
                footer: { text: t("AUDIT.REPLAY_EMBED.FOOTER", { date: readableDate }) }
            };

            webhook.sendFile(replay, fileName, { embeds: [embed] });
        } catch (error) {
            logger.error(`[Webhook] Error al enviar la repetición: ${error.message}`);
        }
    }

    _updateWinnerStatus(scores) {
        // En empate no hay ganador: nadie suma victoria ni derrota.
        const isDraw = scores.red === scores.blue;
        const winningTeam = scores.red > scores.blue ? 1 : 2;

        this.room.getPlayerList().forEach(p => {
            const session = this.state.getSession(p.id);
            if (session && p.team !== 0) {
                session.status.isWinning = isDraw ? undefined : (p.team === winningTeam);
            }
        });
    }

    async _handleRotation(scores, matchDuration) {
        // Un empate no corona a ningún equipo: se mantienen ambos en cancha y
        // los suplentes esperan al próximo partido.
        if (scores.red === scores.blue) {
            this.notify.info(t("MATCH.DRAW_TEAMS_STAY"));
            return;
        }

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
