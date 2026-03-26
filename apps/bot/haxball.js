import HaxballJS from 'haxball.js';
import { roomConfig } from './config/roomConfig.js';
import { logger } from './logs/logger.js';
import { Bootstrapper } from './Bootstrapper.js';

/**
 * Punto de entrada principal para el Bot de Haxball.
 * Se encarga de la conexión inicial y delega la lógica al Bootstrapper.
 */
export async function initRoom() {
    logger.info('🚀 Iniciando PoliticBot a través de HaxballJS...');

    try {
        const HBInit = await HaxballJS();
        
        const room = HBInit({
            roomName: roomConfig.roomName,
            playerName: roomConfig.playerName,
            maxPlayers: roomConfig.maxPlayers,
            public: roomConfig.public,
            noPlayer: roomConfig.noPlayer,
            token: roomConfig.token
        });

        // El Bootstrapper se encarga de todo el desacoplamiento
        const bot = new Bootstrapper(room);
        await bot.init();

        return room;
    } catch (err) {
        logger.error(`❌ Error fatal al iniciar el host: ${err.message}`);
        console.error(err);
    }
}

// Ejecución inicial
initRoom();
