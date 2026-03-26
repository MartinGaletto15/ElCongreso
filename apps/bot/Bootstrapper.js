import { logger } from './logs/logger.js';
import { roomConfig } from './config/roomConfig.js';
import State from './state.js';
import { notifications } from './utils/notifications.js';
import { TeamManager } from './logic/teams.js';
import { RoomEvents } from './events/roomEvents.js';
import { GameEventManager } from './events/gameEvents.js';
import { AFKManager } from './logic/afk.js';
import { AntiFloodManager } from './logic/antiFlood.js';
import { CommandRouter } from './commands/CommandRouter.js';
import { TerminalHandler } from './commands/TerminalHandler.js';
import { TRAINING_MAP } from './maps/maps.js';
import { MVP } from './logic/MVP.js';
import { VoteManager } from './logic/votes.js';
import { EventManager } from './events/index.js';
import { BansService } from './api/BansService.js';

/**
 * El Bootstrapper orquestra la carga y configuración de todos los módulos del bot.
 */
export class Bootstrapper {
    constructor(room) {
        this.room = room;
        this.eventManager = new EventManager(room);
        this.context = {
            room,
            state: State,
            notify: notifications(room),
            bans: BansService
        };
    }

    async init() {
        logger.info('⚙️ Configurando PoliticBot Bootstrapper...');

        // 1. Instanciar Managers
        this._initManagers();

        // 2. Configurar Sala
        this._configureRoom();

        // 3. Registrar Eventos
        this._bindEvents();

        // 4. Iniciar Tareas secundarias
        this._startTasks();

        logger.info('🚀 PoliticBot inicializado correctamente.');
        return this.room;
    }

    _initManagers() {
        const { context } = this;

        // Inyectamos managers clave en el contexto
        context.votes = new VoteManager(context);
        context.mvp = new MVP(context);
        context.teams = new TeamManager(context);
        context.game = new GameEventManager(context);
        context.afk = new AFKManager(context);
        context.antiFlood = new AntiFloodManager(context);
        context.commands = new CommandRouter(context);
        
        // Manejadores de eventos específicos
        this.roomEvents = new RoomEvents(context);
        this.terminal = new TerminalHandler(context);
    }

    _configureRoom() {
        const { room } = this;
        room.startGame();
        room.setTeamsLock(true);
        room.setScoreLimit(roomConfig.goals);
        room.setTimeLimit(roomConfig.timeLimit);
        room.setCustomStadium(TRAINING_MAP);
    }

    _bindEvents() {
        const { room, eventManager, context, roomEvents, terminal } = this;
        const { afk, antiFlood, game, commands } = context;

        // --- Eventos de Sistema ---
        eventManager.on('onRoomLink', (link) => {
            console.log("\n🔗 SALA ONLINE:", link);
            logger.info(`Sala en línea: ${link}`);
            room.roomLink = link;
        });

        // --- Eventos de Juego ---
        eventManager.on('onTeamVictory', (scores) => game.onVictory(scores));
        eventManager.on('onGameStart', () => {
            game.setRandomDuelo();
            game.onGameStart();
        });
        eventManager.on('onGameStop', () => game.onGameStop());
        eventManager.on('onTeamGoal', (team) => game.onTeamGoal(team));
        eventManager.on('onPlayerBallKick', (player) => game.onPlayerBallKick(player));

        // --- Eventos de Jugadores ---
        eventManager.on('onPlayerJoin', async (player) => {
            logger.info(`📥 Ingresó: ${player.name} (ID: ${player.id})`);
            await roomEvents.onJoin(player);
            game.updateStadium();
        });

        eventManager.on('onPlayerLeave', (player) => {
            logger.info(`📤 Retirado: ${player.name}`);
            roomEvents.onLeave(player);
            game.updateStadium();
        });

        eventManager.on('onPlayerTeamChange', (player) => roomEvents.onTeamChange(player));
        eventManager.on('onPlayerActivity', (player) => afk.handleActivity(player));

        eventManager.on('onPlayerKicked', async (player, reason, ban, byPlayer) => {
            this._handleKicked(player, reason, ban, byPlayer);
        });

        // --- Eventos de Chat ---
        eventManager.on('onPlayerChat', async (player, message) => {
            const isNotCommand = commands.handle(player, message);
            if (isNotCommand) {
                if (!antiFlood.checkFlood(player, message)) return false;
                return roomEvents.onChat(player, message);
            }
            return false;
        });

        // --- Eventos Externos ---
        process.stdin.on('data', (data) => terminal.handleInput(data));
        
        process.on('SIGINT', () => this._handleExit('SIGINT'));
        process.on('SIGTERM', () => this._handleExit('SIGTERM'));
    }

    _startTasks() {
        const { context, room, notify } = this;

        // Iniciar monitores internos
        context.afk.startMonitoring();
        context.antiFlood.startMonitoring();

        // Intervalo de sugerencias
        setInterval(() => {
            notify.info("✍️ !sugerencia + <mensaje> para pedir una nueva funcionalidad para el bot \n🆘 !help para ver los comandos disponibles");
        }, 300000);

        // Intervalo de recordatorio AFK
        setInterval(() => {
            const allPlayers = room.getPlayerList();
            allPlayers.forEach(p => {
                const session = context.state.getSession(p.id);
                if (session && session.status.isAfk) {
                    notify.infoSmall("💤 Escribí !afk para volver a jugar.", p.id);
                }
            });
        }, 60000);
    }

    async _handleKicked(player, reason, ban, byPlayer) {
        const { room, context } = this;
        
        if (byPlayer) {
            logger.info(`Jugador ${player.name} ${ban ? 'baneado' : 'expulsado'} por ${byPlayer.name}. Razón: ${reason}`);
        } else {
            logger.info(`Jugador ${player.name} ${ban ? 'baneado' : 'expulsado'} por el sistema. Razón: ${reason}`);
        }

        if (ban) {
            const auth = context.state.getSession(player.id)?.persistence.auth;
            const authAdmin = byPlayer ? context.state.getSession(byPlayer.id)?.persistence.auth : "System";

            if (!auth) {
                logger.error(`No se pudo obtener el Auth para banear al jugador ${player.name}`);
                return;
            }

            const HaveBan = await BansService.getByAuth(auth);
            if (HaveBan.status === 404) {
                await BansService.create({
                    auth: auth,
                    authAdmin: authAdmin || "System",
                    reason: reason,
                    duration: 1,
                    typeBan: 'FastBan'
                });
            }
            room.clearBan(player.id);
        }
    }

    _handleExit(signal) {
        logger.info(`Cerrando bot (${signal})...`);
        process.exit();
    }
}
