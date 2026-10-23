import { t } from "../utils/translator.js";
import { getRoleLevel } from "../utils/roles.js";
import { commands } from "./list.js";

export class CommandRouter {
    constructor(context) {
        this.ctx = context;
        this.commands = new Map();
        this.aliases = new Map();

        // Registro de comandos y sus alias
        commands.forEach(cmd => {
            this.commands.set(cmd.name.toLowerCase(), cmd);
            if (cmd.aliases) {
                cmd.aliases.forEach(alias => this.aliases.set(alias.toLowerCase(), cmd.name));
            }
        });
    }

    /**
     * Punto de entrada principal para todos los mensajes de chat.
     */
    handle(player, message) {
        if (!message.startsWith("!")) return true;

        const args = message.slice(1).trim().split(/\s+/);
        const commandName = args.shift().toLowerCase();

        // Buscar comando por nombre o alias
        const actualName = this.aliases.get(commandName) || commandName;
        const cmd = this.commands.get(actualName);

        if (!cmd) {
            this.ctx.notify.alert(t("COMMANDS.NOT_FOUND"), player.id, true);
            return false;
        }

        // Validación de permisos automática
        const session = this.ctx.state.getSession(player.id);
        const playerRole = session?.persistence?.role || 'player';
        // Un rol desconocido cae en 0 (player) para no habilitar comandos de
        // administrador por comparaciones con undefined.
        const playerLevel = getRoleLevel(playerRole);

        if (playerLevel < cmd.permission) {
            this.ctx.notify.alert(t("MODERATION.HIERARCHY_ERROR"), player.id);
            return false;
        }

        try {
            const result = cmd.execute(this.ctx, player, args);
            // Varios comandos son async (adminban, adminwarn, rr...). El router
            // es sync para bloquear el chat, pero no debe perder sus errores.
            if (result && typeof result.catch === "function") {
                result.catch(error => console.error(`Error ejecutando comando !${commandName}:`, error));
            }
        } catch (error) {
            console.error(`Error ejecutando comando !${commandName}:`, error);
        }

        return false; // Bloquea chat nativo
    }
}
