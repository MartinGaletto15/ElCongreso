import { logger } from "../logs/logger.js";
import { t } from "../utils/translator.js";
import { BansService } from "../api/BansService.js";

export class AdminCommandManager {
    constructor(room, notify, state) {
        this.room = room;
        this.notify = notify;
        this.state = state;

        this.commands = {
            "helpadmin": (p) => this._cmdHelp(p),
            "rr": (p) => this._cmdRestart(p),
            "adminkick": (p, args) => this._cmdKick(p, args),
            "adminban": (p, args) => this._cmdBan(p, args), // !adminban <id> <typeBan> <reason>
            "adminwarn": (p, args) => this._cmdWarn(p, args) // !adminwarn <id> <reason>
        };
    }

    // Ejecuta un comando administrativo.
    // @returns {boolean} true si no es un comando admin o no tiene permiso, false si lo procesó.
    execute(player, command, params) {
        // Validación de Seguridad: Solo administradores nativos de Haxball
        if (!player.admin) return true;

        const action = this.commands[command];
        if (action) {
            action(player, params);
            return false;
        }
        return true;
    }

    // MÉTODOS PRIVADOS
    _cmdHelp(player) {
        this.notify.info(t("COMMANDS.HELP_ADMIN"), player.id);
    }

    _cmdRestart(player) {
        this.room.stopGame();
        this.room.startGame();
        logger.info(`Admin ${player.name} forzó reinicio de partido.`);
        this.notify.success(t("COMMANDS.ADMIN_RESTART"), player.id);
    }

    _cmdKick(player, params) {
        const { targetId, targetPlayer, reason } = this._validateTarget(player, params);
        if (!targetPlayer) return;
        this.room.kickPlayer(targetId, reason, false);
    }

    async _cmdBan(player, params) {
        const { targetId, targetPlayer, reason } = this._validateTarget(player, params);

        // traigo el state de los players ya que haxball no envia el auth en el player
        const targetPlayerState = this.state.getSession(targetId);
        const adminState = this.state.getSession(player.id);

        if (!targetPlayer) return; // Validación ya manejada en _validateTarget

        const typeBan = params[1];

        let duration = 24;
        let apiTypeBan = "StandarBan"; // Mapeamos los tipos del bot al ENUM de la API

        if (typeBan === "2") {
            duration = 168;
            apiTypeBan = "WeekBan";
        } else if (typeBan === "3") {
            duration = 9999; // Un valor razonable para permanente en horas si la API lo maneja
            apiTypeBan = "PermaBan";
        }

        const ban = await BansService.create({
            auth: targetPlayerState.persistence.auth,
            authAdmin: adminState.persistence.auth,
            reason,
            duration,
            typeBan: apiTypeBan
        });
        if (ban && ban.status === 201) {
            console.log("ban creado");
            this.room.kickPlayer(targetId, reason, false); // false para que el bot maneje el reingreso con mensaje
        } else {
            console.log("ban no creado", ban ? ban.status : "Error de red");
        }
    }

    async _cmdWarn(player, params) {
        const { targetId, targetPlayer, reason } = this._validateTarget(player, params);
        if (!targetPlayer) return;

        const targetPlayerState = this.state.getSession(targetId);
        const adminState = this.state.getSession(player.id);

        const response = await BansService.addWarn(targetPlayerState.persistence.auth);

        if (response && response.status === 200) {
            const warns = response.data.warns;

            if (warns >= 3) {
                // Aplicar baneo por acumulación de advertencias (24h)
                const banReason = reason !== "Expulsado por un administrador." ? reason : "Acumulación de 3 advertencias.";

                await BansService.create({
                    auth: targetPlayerState.persistence.auth,
                    authAdmin: adminState.persistence.auth,
                    reason: banReason,
                    duration: 24,
                    typeBan: "BanWarns"
                });

                this.room.kickPlayer(targetId, `Baneado 24h por: ${banReason}`, false); // false para persistencia con mensaje
                this.notify.success(t("COMMANDS.ADMIN_WARN_BAN", { name: targetPlayer.name }), player.id);
            } else {
                this.notify.info(`Advertencia aplicada a ${targetPlayer.name} (${warns}/3).`, player.id);
                this.room.sendAnnouncement(`⚠️ [ADVERTENCIA] ${targetPlayer.name} (${warns}/3). Motivo: ${reason}`, null, 0xFFFF00, "bold");
            }
        } else {
            this.notify.alert("No se pudo aplicar la advertencia. ¿El jugador está registrado?", player.id);
        }
    }

    _validateTarget(player, params) {
        const targetId = parseInt(params[0]);
        if (isNaN(targetId)) {
            this.notify.alert(t("COMMANDS.KICK_USAGE_ERROR"), player.id, true);
            return { targetId: null, targetPlayer: null, reason: null };
        }

        const targetPlayer = this.room.getPlayer(targetId);
        const reason = params.slice(2).join(" ") || "Expulsado por un administrador.";

        if (!targetPlayer) {
            this.notify.alert(t("DEV.ERROR_PLAYER_NOT_FOUND"), player.id, true);
            return { targetId, targetPlayer: null, reason };
        }

        // JERARQUÍA DE PODER
        const executorSession = this.state.getSession(player.id);
        const targetSession = this.state.getSession(targetId);

        if (executorSession && targetSession) {
            const ROLE_LEVELS = { 'player': 0, 'mod': 1, 'admin': 2, 'owner': 3 };
            const executorLevel = ROLE_LEVELS[executorSession.persistence.role] || 0;
            const targetLevel = ROLE_LEVELS[targetSession.persistence.role] || 0;

            if (executorLevel <= targetLevel) {
                this.notify.alert(t("MODERATION.HIERARCHY_ERROR"), player.id);
                return { targetId, targetPlayer: null, reason };
            }
        }

        logger.info(`Admin ${player.name} ejecutó acción sobre ${targetPlayer.name} (ID ${targetId}).`);
        return { targetId, targetPlayer, reason };
    }
}