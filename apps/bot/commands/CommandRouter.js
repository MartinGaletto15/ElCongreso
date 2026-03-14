import { t } from "../utils/translator.js";
import { AdminCommandManager } from "./adminCommands.js";
import { PlayerCommandManager } from "./playerCommands.js";
import { DevCommandManager } from "./devCommands.js";

export class CommandRouter {
    constructor(room, notify, state, afk, VoteManager, gameEvents) {
        // Inicializamos los sub-manejadores como instancias de sus clases
        this.adminCmds = new AdminCommandManager(room, notify, state);
        this.playerCmds = new PlayerCommandManager(room, notify, state, afk, VoteManager);
        this.devCmds = new DevCommandManager(room, notify, state, gameEvents);

        this.notify = notify;
    }

    // El punto de entrada único para todos los comandos del chat.
    // Devuelve false siempre para ocultar el comando del chat nativo.
    handle(player, message) {
        if (!message.startsWith("!")) return true; // Si no hay !, es chat normal

        const args = message.slice(1).split(" ");
        const command = args[0].toLowerCase();
        const params = args.slice(1);

        // 1. Intentar Admin
        // 2. Intentar Dev
        if (player.admin) {
            if (!this.adminCmds.execute(player, command, params)) return false;
            if (!this.devCmds.execute(player, command, params)) return false;
        }


        // 3. Intentar Jugador
        if (!this.playerCmds.execute(player, command, params)) return false;

        // 4. Si nadie lo tomó, error
        this.notify.alert(t("COMMANDS.NOT_FOUND"), player.id, true);
        return false;
    }
}