import { Players } from "../models/Players.js";
import { logger } from "../utils/logger.js";

const findByAuth = async (auth) => {
    return await Players.findOne({ where: { auth } });
};

// CONTROLADORES

export const CreatePlayer = async (req, res) => {
    const playerData = req.body;

    try {
        const existingPlayer = await findByAuth(playerData.auth);

        if (existingPlayer) {
            return res.status(400).json({ message: 'El ciudadano ya está registrado.' });
        }

        const player = await Players.create(playerData);

        logger.info(`[PLAYER] Nuevo jugador registrado: ${player.username} (Auth: ${player.auth})`);

        return res.status(201).json({
            message: 'Jugador creado exitosamente',
            data: player
        });
    } catch (error) {
        logger.error(`Error creating player: ${error}`);
        return res.status(500).json({ message: 'Error interno del servidor' });
    }
}

export const GetPlayer = async (req, res) => {
    const { auth } = req.params;
    try {
        const player = await findByAuth(auth);

        if (!player) {
            return res.status(404).json({ message: 'Jugador no encontrado' });
        }

        return res.status(200).json(player);
    } catch (error) {
        logger.error(`Error getting player: ${error}`);
        return res.status(500).json({ message: 'Error al obtener el jugador' });
    }
}

export const UpdatePlayer = async (req, res) => {
    const { auth } = req.params;
    const updateData = req.body;

    // 1. LOG DE ENTRADA: Confirma que la petición llegó al router
    logger.info(`[API_IN] ➡️ Intentando actualizar jugador: ${auth}`);

    // 2. LOG DE BODY: Confirma si llegan datos o si está vacío (error de Content-Type)
    if (!updateData || Object.keys(updateData).length === 0) {
        logger.warn(`[API_WARN] ⚠️ El body llegó VACÍO. ¿Olvidaste 'Content-Type: application/json' en el cliente?`);
    } else {
        logger.info(`[API_DATA] 📦 Datos recibidos: ${JSON.stringify(updateData)}`);
    }

    try {
        // 3. LOG PRE-DB: Justo antes de tocar la base de datos
        logger.info(`[API_DB] ⏳ Ejecutando Players.update en la base de datos...`);

        const [updatedRows] = await Players.update(updateData, {
            where: { auth }
        });

        // 4. LOG POST-DB: Si ves este log, la base de datos NO está bloqueada
        logger.info(`[API_DB] ✅ Query terminada. Filas afectadas: ${updatedRows}`);

        if (updatedRows === 0) {
            logger.warn(`[API_RES] ⚠️ Jugador no encontrado o datos idénticos.`);
            return res.status(404).json({ message: 'Jugador no encontrado o sin cambios que realizar' });
        }

        logger.info(`[API_RES] ✅ Respondiendo 200 OK al cliente.`);
        return res.status(200).json({ message: 'Datos actualizados correctamente' });

    } catch (error) {
        // 5. LOG DE ERROR FATAL
        logger.error(`[API_ERR] ❌ Error crítico actualizando player: ${error.message}`);
        logger.error(error.stack); // Stack trace completo para ver dónde explotó
        return res.status(500).json({ message: 'Error al actualizar', error: error.message });
    }
}

export const DeletePlayer = async (req, res) => {
    const { auth } = req.params;
    try {
        const deletedCount = await Players.destroy({
            where: { auth }
        });

        if (deletedCount === 0) {
            return res.status(404).json({ message: 'No se encontró al jugador para eliminar' });
        }

        logger.info(`[PLAYER] Jugador eliminado: ${auth}`);
        return res.status(200).json({ message: 'Jugador eliminado del padrón' });
    } catch (error) {
        logger.error(`Error deleting player: ${error}`);
        return res.status(500).json({ message: 'Error al eliminar jugador' });
    }
}

export const GetAllPlayers = async (req, res) => {
    try {
        const players = await Players.findAll();
        return res.status(200).json(players);
    } catch (error) {
        logger.error(`Error getting all players: ${error}`);
        return res.status(500).json({ message: 'Error al obtener la lista de jugadores' });
    }
}