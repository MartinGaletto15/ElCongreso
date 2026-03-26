import { logger } from "../logs/logger.js";
import { roomConfig } from "../config/roomConfig.js";
import { t } from "../utils/translator.js";

export class AFKManager {
    constructor(context) {
        const { room, state, notify, teams, gameEvents } = context;
        this.room = room;
        this.state = state;
        this.notify = notify;
        this.teams = teams;
        this.gameEvents = gameEvents;
        this.monitorInterval = null;
    }

    // Resetea el contador de inactividad cuando el jugador se mueve o patea.
    handleActivity(player) {
        const session = this.state.getSession(player.id);
        if (session && session.status.afkCounter > 0) {
            session.status.afkCounter = 0;
        }
    }

    // Inicia el bucle de vigilancia.
    startMonitoring() {
        if (this.monitorInterval) return; // Evitar duplicados

        this.monitorInterval = setInterval(() => {
            const playersInGame = this.room.getPlayerList().filter(p => p.team !== 0);
            playersInGame.forEach(p => this._checkInactivity(p));
        }, 1000);

        logger.info('Monitor AFK iniciado.');
    }


    // Lógica del comando !afk

    handleCommand(player) {
        const session = this.state.getSession(player.id);
        if (!session) return;

        const isBecomingAFK = !session.status.isAfk;
        session.status.isAfk = isBecomingAFK;
        session.status.afkCounter = 0;

        if (isBecomingAFK) {
            this._setPlayerAFK(player);
        } else {
            this._setPlayerBack(player);
        }
    }

    // MÉTODOS PRIVADOS

    _checkInactivity(player) {
        const session = this.state.getSession(player.id);
        if (!session) return;

        if (typeof session.status.afkCounter === 'undefined') {
            session.status.afkCounter = 0;
        }

        session.status.afkCounter++;

        if (session.status.afkCounter === roomConfig.WARN_THRESHOLD) {
            logger.warn(`Advertencia AFK: ${player.name}`);
            this.notify.alert(t("MODERATION.AFK_WARNING"), player.id, false);
        }

        if (session.status.afkCounter >= roomConfig.AFK_THRESHOLD) {
            this._setPlayerAFK(player, "Inactividad prolongada");
        }
    }

    _setPlayerAFK(player, reason = "Manual") {
        const session = this.state.getSession(player.id);
        this.gameEvents.updateStadium();
        if (!session) return;

        session.status.isAfk = true;
        session.status.afkCounter = 0;

        if (player.team === 0) {
            this.notify.info(t("MODERATION.AFK_PETITION", { name: player.name }));
        }

        logger.afk(player, reason);

        // 3. MOVIMIENTO FÍSICO
        if (player.team !== 0) {
            this.room.setPlayerTeam(player.id, 0);
        }
    }

    _setPlayerBack(player) {
        logger.info(`Regreso AFK: ${player.name}`);
        this.notify.info(t("MODERATION.AFK_RETURN", { name: player.name }));
        this.gameEvents.updateStadium();

        // Intentar reinsertar si hay lugar
        const playersInGame = this.room.getPlayerList().filter(p => p.team !== 0);
        if (playersInGame.length < roomConfig.playerLimitForTeam * 2) {
            this.teams.autoAssignTeam(player);
        }
    }
}