import { t } from "../utils/translator.js";
import { AdminCommandManager } from "./adminCommands.js";
import { PlayerCommandManager } from "./playerCommands.js";
import { DevCommandManager } from "./devCommands.js";
import { BansService } from "../api/BansService.js";

export class CommandRouter {
    constructor(room, notify, state, afk, VoteManager, gameEvents) {
        // Inicializamos los sub-manejadores como instancias de sus clases
        this.adminCmds = new AdminCommandManager(room, notify, state);
        this.playerCmds = new PlayerCommandManager(room, notify, state, afk, VoteManager);
        this.devCmds = new DevCommandManager(room, notify, state, gameEvents);

        this.room = room;
        this.notify = notify;
    }

    // El punto de entrada único para todos los comandos del chat.
    // Devuelve false siempre para ocultar el comando del chat nativo.
    handle(player, message) {
        if (!message.startsWith("!")) return true; // Si no hay !, es chat normal

        const args = message.slice(1).split(" ");
        const command = args[0].toLowerCase();
        const params = args.slice(1);

        // 1. Intentar Comandos de Infraestructura / Nativos
        if (player.admin) {
            if (command === "clearbans") {
                this.room.clearBans();
                this.notify.success(t("COMMANDS.ADMIN_CLEARBANS"), player.id);
                return false;
            }
            if (command === "clearban") {
                const id = parseInt(params[0]);
                if (!isNaN(id)) {
                    this.room.clearBan(id);
                    this.notify.success(t("COMMANDS.ADMIN_CLEARBAN", { id }), player.id);
                }
                return false;
            }
            if (command === "unban") {
                const auth = params[0];
                if (auth) {
                    BansService.delete(auth).then(success => {
                        if (success) this.notify.success(t("COMMANDS.ADMIN_UNBAN_SUCCESS"), player.id);
                        else this.notify.alert(t("COMMANDS.ADMIN_UNBAN_ERROR"), player.id);
                    });
                }
                return false;
            }

            // 2. Intentar Admin Managers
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