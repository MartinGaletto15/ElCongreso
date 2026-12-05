import { logger } from "../utils/logger.js";
import { roomConfig } from "../core/roomConfig.js";
import { t } from "../utils/translator.js";

export class TeamManager {
    constructor(context) {
        const { room, state, notify } = context;
        this.room = room;
        this.state = state;
        this.notify = notify;
    }

    // MÉTODOS DE UTILIDAD (Getters internos)

    _getPlayersByTeam(teamId) {
        return this.room.getPlayerList().filter(p => p.team === teamId);
    }

    _getAvailableReserves() {
        return this.room.getPlayerList().filter(p => {
            const session = this.state.getSession(p.id);
            return p.team === 0 && session && !session.status.isAfk;
        });
    }

    // LÓGICA PRINCIPAL

    autoAssignTeam(player) {
        const redPlayers = this._getPlayersByTeam(1);
        const bluePlayers = this._getPlayersByTeam(2);

        logger.info(`Asignando equipo a ${player.name}...`);

        // Caso: Sala vacía
        if (redPlayers.length === 0 && bluePlayers.length === 0) {
            this.room.setPlayerTeam(player.id, 1);
            return;
        }

        // Caso: Desbalance de cantidad
        if (redPlayers.length !== bluePlayers.length) {
            const targetTeam = redPlayers.length > bluePlayers.length ? 2 : 1;
            this.room.setPlayerTeam(player.id, targetTeam);
            return;
        }

        // Caso: Cantidades iguales, miramos el marcador
        const scores = this.room.getScores();
        if (scores) {
            const targetTeam = scores.red > scores.blue ? 2 : 1;
            this.room.setPlayerTeam(player.id, targetTeam);
        } else {
            // Puro azar si no hay marcador
            this.room.setPlayerTeam(player.id, Math.random() < 0.5 ? 1 : 2);
        }
    }

    handleWinnersStay(scores, matchDuration) {
        // Sin ganador no hay "gana queda": ambos equipos conservan su lugar.
        if (scores.red === scores.blue) return;

        const winningTeam = scores.red > scores.blue ? 1 : 2;
        const losingTeam = winningTeam === 1 ? 2 : 1;
        const currentLosers = this._getPlayersByTeam(losingTeam);
        const waitingReserves = this._getAvailableReserves();

        logger.info(`"Gana Queda": Perdedores a spec: ${currentLosers.map(p => p.name).join(", ")}`);

        // Identificar perdedores con < 33% de tiempo de juego
        const losersToPrioritize = [];
        const normalLosers = [];

        currentLosers.forEach(p => {
            const session = this.state.getSession(p.id);
            if (session && matchDuration > 0) {
                const playTimeSeconds = session.match.playTime / 1000;
                const percentage = (playTimeSeconds / matchDuration);
                
                if (percentage < 0.33) {
                    logger.info(`[Rotation] Priorizando a ${p.name} por jugar solo ${(percentage * 100).toFixed(1)}% del partido.`);
                    losersToPrioritize.push(p);
                } else {
                    normalLosers.push(p);
                }
            } else {
                normalLosers.push(p);
            }
            
            // Todos van a spec momentáneamente para limpiar el campo
            this.room.setPlayerTeam(p.id, 0);
        });

        // Unimos en orden: Prioritarios > Reservas > Losers normales (en reverso para mantener orden de llegada original si aplica)
        const priorityQueue = [...losersToPrioritize, ...waitingReserves, ...normalLosers.reverse()];

        for (let i = 0; i < roomConfig.playerLimitForTeam; i++) {
            if (priorityQueue[i]) {
                this.room.setPlayerTeam(priorityQueue[i].id, losingTeam);
            }
        }
    }

    attemptRebalance(playerName, reason = "salida") {
        logger.info(`Intento de rebalanceo por ${reason} de ${playerName}.`);

        const isAFK = reason === "Cuarto intermedio (AFK)";
        const notifyMethod = this.notify.info;
        const titulo = isAFK
            ? t("MODERATION.AFK_PETITION", { name: playerName })
            : t("SESSION.USER_RESIGNATION", { name: playerName });

        // Intentar con suplente
        const playerWaiting = this._getAvailableReserves()[0];
        if (playerWaiting) {
            this.autoAssignTeam(playerWaiting);
            notifyMethod(`${titulo}.\n${t("MATCH.REPLACEMENT_JURA", { name: playerWaiting.name })}`);
            return true;
        }

        // Balancear activos si no hay suplentes
        return this._forceBalance(titulo, notifyMethod);
    }

    _forceBalance(titulo, notifyMethod) {
        const redActive = this._getPlayersByTeam(1);
        const blueActive = this._getPlayersByTeam(2);

        // Si la diferencia es de 1 o 0, el juego puede seguir pero avisamos que no hay más gente
        if (Math.abs(redActive.length - blueActive.length) <= 1) {
            const teamWithEmptyBench = redActive.length <= blueActive.length ? 'Rojo' : 'Azul';

            // CORRECCIÓN: Pasamos la variable { team } que pide el archivo de idiomas
            notifyMethod(`${titulo}.\n${t("MATCH.EMPTY_BENCH", { team: teamWithEmptyBench })}`);
            return false;
        }

        const many = redActive.length > blueActive.length ? redActive : blueActive;
        const fewTeamId = redActive.length > blueActive.length ? 2 : 1;
        const mover = many[many.length - 1];

        const targetTeamName = fewTeamId === 1 ? 'Rojo' : 'Azul';

        this.room.setPlayerTeam(mover.id, fewTeamId);
        notifyMethod(`${titulo}.\n${t("MATCH.TEAM_REBALANCE", { name: mover.name, team: targetTeamName })}`);
        return true;
    }
}