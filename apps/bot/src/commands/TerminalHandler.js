import { logger } from "../utils/logger.js";
import State from "../models/state.js";

export class TerminalHandler {
    constructor(context) {
        const { room, notify } = context;
        this.room = room;
        this.notify = notify;
    }

    // Procesa la entrada cruda de la terminal.
    handleInput(data) {
        const input = data.toString().trim();
        if (!input) return;

        const args = input.split(" ");
        const command = args[0].toLowerCase();
        const params = args.slice(1);

        logger.info(`💻 CONSOLA: Comando [!${command}] ejecutado.`);

        // Mapeo de comandos a métodos internos
        switch (command) {
            case "help": this._showHelp(); break;
            case "ids": this._listPlayers(); break;
            case "consolekick": this._kick(params, false); break;
            case "consoleban": this._kick(params, true); break;
            case "msg": this._broadcast(params); break;
            case "link": this._showLink(); break;
            default:
                console.log("❓ Comando desconocido. Tipeá 'help'.");
        }
    }

    // MÉTODOS PRIVADOS DE COMANDOS

    _showHelp() {
        console.log("\n📋 COMANDOS DE CONSOLA:");
        console.log("ids         - Lista de jugadores");
        console.log("consoleKick <id>   - Expulsa a un jugador");
        console.log("consoleBan <id>    - Banea a un jugador");
        console.log("msg <texto> - Mensaje global");
        console.log("link        - Re-muestra el link de la sala");
    }

    _listPlayers() {
        const players = this.room.getPlayerList();
        console.log("\n📋 POBLACIÓN ACTUAL:");
        players.forEach(p => {
            const team = p.team === 1 ? "🔴" : p.team === 2 ? "🔵" : "⚪";
            const session = State.getSession(p.id);
            const auth = session ? session.meta.auth.slice(0, 10) : "N/A";
            console.log(`ID: ${p.id} | ${team} ${p.name} | Auth: ${auth}...`);
        });
    }

    _kick(params, isBan) {
        const id = parseInt(params[0]);
        const reason = params.slice(1).join(" ") || "Decisión administrativa externa.";
        const target = this.room.getPlayer(id);

        if (!target) {
            console.log("❌ Ciudadano no encontrado.");
            return;
        }

        this.room.kickPlayer(id, reason, isBan);
        const type = isBan ? "🚫 BAN" : "🔨 KICK";
        logger.info(`${type} EXTERNO: ${target.name} por ${reason}`);
        console.log(`✅ Acceso revocado a ${target.name}.`);
    }

    _broadcast(params) {
        const content = params.join(" ");
        if (!content) return console.log("❌ El mensaje no puede estar vacío.");

        this.notify.info("📢 [ANUNCIO DEL SISTEMA]: " + content);
        logger.info(`📢 ANUNCIO EXTERNO: "${content}"`);
        console.log("✅ Mensaje enviado a la sala.");
    }

    _showLink() {
        // Intentamos obtener el link guardado en el objeto room
        const link = this.room.roomLink;

        if (link) {
            // Se muestra en la terminal de VS Code
            console.log(`\n🔗 LINK DE LA SALA: ${link}\n`);
        } else {
            console.log("\n❌ El link aún no ha sido generado o no se guardó correctamente.");
            console.log("Asegúrate de tener 'room.roomLink = link' en el evento onRoomLink.\n");
        }
    }
}
