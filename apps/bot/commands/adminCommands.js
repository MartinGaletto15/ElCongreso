import { logger } from "../logs/logger.js";
import { t } from "../utils/translator.js";

export class AdminCommandManager {
    constructor(room, notify, state) {
        this.room = room;
        this.notify = notify;
        this.state = state;

        this.commands = {
            "helpadmin": (p) => this._cmdHelp(p),
            "rr": (p) => this._cmdRestart(p),
            "adminkick": (p, args) => this._cmdKick(p, args),
            "adminban": (p, args) => this._cmdBan(p, args)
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
        this.room.kickPlayer(targetId, reason, false);
    }

    _cmdBan(player, params) {
        const { targetId, targetPlayer, reason } = this._validateTarget(player, params);
        this.room.kickPlayer(targetId, reason, true);
    }

    _validateTarget(player, params) {
        const targetId = parseInt(params[0]);
        if (isNaN(targetId)) {
            return this.notify.alert(t("COMMANDS.KICK_USAGE_ERROR"), player.id, true);
        }

        const targetPlayer = this.room.getPlayer(targetId);
        const reason = params.slice(1).join(" ") || "Expulsado por un administrador.";

        if (!targetPlayer) {
            return this.notify.alert(t("DEV.ERROR_PLAYER_NOT_FOUND"), player.id, true);
        }

        // Crítica de seguridad: ¿Puede un admin kickear a otro admin?
        // Aquí podrías añadir una lógica de niveles de autoridad desde this.state

        logger.info(`Admin ${player.name} expulsó a ${targetPlayer.name} (ID ${targetId}).`);
        return { targetId, targetPlayer, reason };
    }
}