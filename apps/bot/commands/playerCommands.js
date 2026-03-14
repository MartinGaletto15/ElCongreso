import { logger } from "../logs/logger.js";
import { t } from "../utils/translator.js";

export class PlayerCommandManager {
    constructor(room, notify, state, afk, VoteManager) {
        this.room = room;
        this.notify = notify;
        this.state = state;
        this.VoteManager = VoteManager;
        this.afk = afk;

        // Registro de comandos: Nombre -> Método
        this.commands = {
            "help": (p) => this._cmdHelp(p),
            "bb": (p) => this._cmdBye(p),
            "ds": (p) => this._cmdDiscord(p),
            "afk": (p) => this._cmdAFK(p),
            "back": (p) => this._cmdAFK(p),
            "vuelvo": (p) => this._cmdAFK(p),
            "sugerencia": (p, args) => this._cmdSugerencia(p, args),
            "ids": (p) => this._cmdIds(p),
            "votekick": (p, args) => this._cmdKick(p, args),
            "si": (p) => this._cmdVote(p),
        };
    }

    // Punto de entrada desde el chat.
    execute(player, commandName, params) {
        const action = this.commands[commandName];

        if (action) {
            action(player, params);
            return false; // Éxito: Detiene la cascada
        }

        return true; // No encontrado: Sigue a la siguiente clase
    }

    // IMPLEMENTACIÓN DE COMANDOS (MÉTODOS PRIVADOS)

    _cmdHelp(player) {
        this.notify.info(t("COMMANDS.HELP_GENERAL"), player.id);
    }

    _cmdBye(player) {
        logger.info(`El jugador ${player.name} utilizó !bb y fue desconectado.`);
        this.room.kickPlayer(player.id, "Aca va el discord", false);
    }

    _cmdDiscord(player) {
        this.notify.info(t("COMMANDS.DISCORD_LINK", { url: "Aca va el discord" }), player.id);
    }

    _cmdAFK(player) {
        this.afk.handleCommand(player);
    }

    _cmdSugerencia(player, args) {
        const suggestion = args.join(" ").trim();

        if (!suggestion) {
            this.notify.alert(t("COMMANDS.SUGGESTION_ERROR"), player.id, true);
            return;
        }

        logger.sugerencia(player, suggestion);
        this.notify.success(t("COMMANDS.SUGGESTION_RECEIVED"), player.id);
    }

    _cmdIds(player) {
        const players = this.room.getPlayerList();
        const ids = players.map(p => `${p.name} (${p.id})`).join(", ");
        this.notify.info(ids, player.id);
    }

    _cmdKick(player, args) {
        if (!args.length) {
            this.notify.alert(t("COMMANDS.NOT_KICK"), player.id, true);
            return;
        }
        this.VoteManager.vote(player, args[0]);
    }

    _cmdVote(player) {
        // Accedemos al objeto actual del VoteManager
        const target = this.VoteManager.playerToKick;

        if (!target) {
            this.notify.alert(t("COMMANDS.NOT_VOTE"), player.id, true);
            return;
        }

        // Enviamos el ID del ciudadano que está siendo juzgado actualmente
        this.VoteManager.vote(player, target.id);
    }
}