import HaxballJS from 'haxball.js';
import { roomConfig } from './config/roomConfig.js';
import { logger } from './logs/logger.js';
import State from './state.js';

// Import de las clases que ya refactorizamos
import { notifications } from './utils/notifications.js';
import { TeamManager } from './logic/teams.js';
import { RoomEvents } from './events/roomEvents.js';
import { GameEventManager } from './events/gameEvents.js';
import { AFKManager } from './logic/afk.js';
import { AntiFloodManager } from './logic/antiFlood.js';
import { CommandRouter } from './commands/CommandRouter.js';
import { TerminalHandler } from './commands/TerminalHandler.js';
import { TRAINING_MAP, X3_MAP } from './maps/maps.js';
import { MVP } from './logic/MVP.js';
import { VoteManager } from './logic/votes.js';
import { BansService } from './api/BansService.js';

// Función obligatoria de inicio según la documentación
export function initRoom() {
    logger.info('🚀 Iniciando PoliticBot a través de HaxballJS...');

    return HaxballJS().then((HBInit) => {
        // 1. Inicialización de la Sala
        const room = HBInit({
            roomName: roomConfig.roomName,
            playerName: roomConfig.playerName,
            maxPlayers: roomConfig.maxPlayers,
            public: roomConfig.public,
            noPlayer: roomConfig.noPlayer,
            token: roomConfig.token
        });

        // 2. Inicialización de Módulos (Inyección de Dependencias)
        const notify = notifications(room);
        const state = State;

        const voteManager = new VoteManager(room, notify, state)
        const mvpManager = new MVP(room, notify, state);
        const teams = new TeamManager(room, state, notify);
        const gameEvents = new GameEventManager(room, notify, teams, state, mvpManager);

        const afk = new AFKManager(room, state, notify, teams, gameEvents);
        const antiFlood = new AntiFloodManager(room, state, notify);

        const commands = new CommandRouter(room, notify, state, afk, voteManager, gameEvents);
        const terminal = new TerminalHandler(room, notify);

        const roomEvents = new RoomEvents(room, notify, teams, state);

        // 3. Configuración Física de la Sala
        room.startGame();
        room.setTeamsLock(true);
        room.setScoreLimit(roomConfig.goals);
        room.setTimeLimit(roomConfig.timeLimit);
        room.setCustomStadium(TRAINING_MAP);

        // 4. Vinculación de Eventos (Binding)

        // Eventos de Sistema
        room.onRoomLink = (link) => {
            console.log("\n🔗 SALA ONLINE:", link);
            logger.info(`Sala en línea: ${link}`);
            room.roomLink = link;
        };

        afk.startMonitoring();
        antiFlood.startMonitoring();

        // Eventos de Juego
        room.onTeamVictory = (scores) => gameEvents.onVictory(scores);
        room.onGameStart = () => {
            gameEvents.setRandomDuelo();
            gameEvents.onGameStart();
        }
        room.onGameStop = () => {
            gameEvents.onGameStop();
        }
        room.onPlayerActivity = (p) => afk.handleActivity(p);

        // Eventos de Jugadores
        room.onPlayerJoin = async (player) => {
            logger.info(`📥 Ingresó: ${player.name} (ID: ${player.id})`);
            roomEvents.onJoin(player);
            gameEvents.updateStadium();
        };

        room.onPlayerLeave = (player) => {
            logger.info(`📤 Retirado: ${player.name}`);
            roomEvents.onLeave(player);
            gameEvents.updateStadium();
        };

        room.onTeamGoal = (team) => {
            gameEvents.onTeamGoal(team);
        };
        room.onPlayerBallKick = (player) => { gameEvents.onPlayerBallKick(player); };

        room.onPlayerTeamChange = (p) => roomEvents.onTeamChange(p);
        room.onPlayerKicked = async (player, reason, ban, byPlayer) => {
            if (byPlayer) {
                logger.info(`Jugador ${player.name} ${ban ? 'baneado' : 'expulsado'} por ${byPlayer.name}. Razón: ${reason}`);
            } else {
                logger.info(`Jugador ${player.name} ${ban ? 'baneado' : 'expulsado'} por el sistema. Razón: ${reason}`);
            }

            if (ban) {
                const auth = state.getSession(player.id)?.persistence.auth;
                const authByPlayer = byPlayer ? state.getSession(byPlayer.id)?.persistence.auth : "System";

                if (!auth) {
                    logger.error(`No se pudo obtener el Auth para banear al jugador ${player.name} (ID: ${player.id})`);
                    return;
                }

                const HaveBan = await BansService.getByAuth(auth);

                if (HaveBan.status === 404) {
                    await BansService.create({
                        auth: auth,
                        authAdmin: authByPlayer || "System",
                        reason: reason,
                        duration: 1,
                        typeBan: 'FastBan'
                    });
                }
                
                // Si Haxball aplicó un ban nativo (por IP), lo limpiamos para que el Bot
                // gestione el reingreso basándose en la base de datos y pueda mostrar el mensaje.
                if (ban) {
                    room.clearBan(player.id);
                }
            }
        };

        // Lógica de Chat y Comandos
        room.onPlayerChat = (player, message) => {
            const isNotCommand = commands.handle(player, message);

            if (isNotCommand) {
                if (!antiFlood.checkFlood(player, message)) return false;
                return roomEvents.onChat(player, message);
            }
            return false;
        };

        // Terminal de VS Code / PowerShell
        process.stdin.on('data', (data) => terminal.handleInput(data));

        setInterval(() => {
            notify.info("✍️ !sugerencia + <mensaje> para pedir una nueva funcionalidad para el bot \n🆘 !help para ver los comandos disponibles");
        }, 300000); // Se ejecuta cada 5 minutos 

        setInterval(() => {
            // 1. Obtenemos la lista de todos los ciudadanos en la sala
            const allPlayers = room.getPlayerList();

            allPlayers.forEach(p => {
                // 2. Buscamos el estado de cada ciudadano individual (p)
                const session = state.getSession(p.id);

                // 3. Si el ciudadano existe en el estado y está AFK, avisamos
                if (session && session.status.isAfk) {
                    // Enviamos mensaje privado (solo lo ve el que está AFK)
                    notify.infoSmall("💤 Escribí !afk para volver a jugar.", p.id);
                }
            });
        }, 60000); // Se ejecuta cada 1 minuto

        return room;

    }).catch((err) => {
        logger.error(`❌ Error en el host: ${err}`);
    });
}

// Ejecución inicial
initRoom();

// Captura de señales de apagado
const handleExit = (signal) => {
    logger.info(`Cerrando bot (${signal})...`);
    process.exit();
};

process.on('SIGINT', () => handleExit('SIGINT'));
process.on('SIGTERM', () => handleExit('SIGTERM'));