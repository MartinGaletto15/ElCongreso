import { logger } from "../logs/logger.js";
import { roomConfig } from "../config/roomConfig.js";
import { t } from "../utils/translator.js";
import { CreatePlayer, GetPlayerData, UpdatePlayer } from "../fetchs/PlayerFetchs.js";

export class RoomEvents {
    constructor(room, notify, teams, state) {
        this.room = room;
        this.notify = notify;
        this.teams = teams;
        this.state = state;
        this.superAdmins = (process.env.ADMIN_AUTH || "").split(",").map(c => c.trim());
    }

    // MÉTODOS DE EVENTOS

    // Maneja la entrada de un nuevo jugador.
    async onJoin(player) {
        let playerData = await GetPlayerData(player.auth);

        if (!playerData) {
            playerData = await CreatePlayer({ username: player.name, auth: player.auth });
            logger.info(`Jugador ${player.name} registrado por primera vez.`);
        }

        // 1. Cargamos al State (aquí el DTO hace su magia)
        this.state.createSession(player, playerData);

        // 2. RECUPERAMOS la sesión limpia
        const session = this.state.getSession(player.id);
        if (!session) return;

        // 3. Usamos la sesión para TODO lo demás
        const playersInGame = this.room.getPlayerList().filter(p => p.team !== 0);
        if (playersInGame.length < roomConfig.playerLimitForTeam * 2) {
            this.teams.autoAssignTeam(player);
        }

        // Usamos session.persistence.role (el dato procesado por el DTO)
        const isAdmin = this.superAdmins.includes(player.auth) || session.persistence.role === 'admin';

        if (isAdmin) {
            this.room.setPlayerAdmin(player.id, true);
            logger.info(`Acceso administrativo concedido a: ${session.meta.name}`);
            this.notify.success(t("SESSION.WELCOME_PRESIDENT"));
        } else {
            this.notify.info(t("SESSION.WELCOME_MEMBER", { name: session.meta.name }));
        }
    }

    // Maneja la salida de un jugador (Desertor).
    onLeave(player) {
        if (player.team !== 0) {
            // El rebalanceo ya envía el mensaje correspondiente
            this.teams.attemptRebalance(player.name, "desertor");
        } else {
            this.notify.info(t("SESSION.USER_RESIGNATION", { name: player.name }));
        }
        const payload = this.state.prepareUpdatePayload(player);
        this.state.removeSession(player.id);
        if (!payload) return;
        UpdatePlayer(player.auth, payload);
        logger.info("sale de onleave")
    }

    // Maneja cambios de equipo y sincronización de estado AFK.
    onTeamChange(changedPlayer) {
        const session = this.state.getSession(changedPlayer.id);
        if (!session) return;

        // Si entra a jugar, se le quita el AFK automáticamente
        if (changedPlayer.team !== 0) {
            session.status.afkCounter = 0;
            session.status.isAfk = false;
        }

        // Si sale a spec estando marcado como AFK, disparamos rebalanceo
        if (changedPlayer.team === 0 && session.status.isAfk) {
            logger.info(`Rebalanceo por paso a AFK: ${changedPlayer.name}`);
            this.teams.attemptRebalance(changedPlayer.name, "Cuarto intermedio (AFK)");
        }
    }


    // Sistema de Chat Personalizado con Iconos y Privacidad.
    onChat(player, message) {
        if (message.startsWith("!")) return true;

        const session = this.state.getSession(player.id);
        const teamIcon = this._getChatIcon(player, session);
        const formattedMsg = `[${teamIcon}] ${player.name}: ${message}`;

        logger.chat(formattedMsg);

        // Distribución selectiva del mensaje
        this.room.getPlayerList().forEach(receiver => {
            const rSession = this.state.getSession(receiver.id);
            // Default to true if session not found (shouldn't happen for active players but safe)
            const wantsToSee = rSession ? rSession.status.seeMsg !== false : true;

            if (wantsToSee) {
                this.notify.chat(formattedMsg, receiver.id);
            }
        });

        return false; // Bloquea el chat nativo de Haxball
    }

    // HELPER PRIVADO

    _getChatIcon(player, session) {
        if (player.team === 1) return "🔴";
        if (player.team === 2) return "🔵";
        if (session?.status.isAfk) return "💤";
        return "⚪";
    }
}