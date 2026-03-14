import { Bans, Players } from "../models/index.js";
import { logger } from "../utils/logger.js";

export const CreateBan = async (req, res) => {
    const { auth, authAdmin, reason, duration } = req.body;

    try {
        const player = await Players.findByPk(auth);
        if (!player) {
            return res.status(404).json({ message: 'No se puede banear a un ciudadano inexistente.' });
        }

        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + parseInt(duration));

        const ban = await Bans.create({
            auth,
            authAdmin,
            reason,
            expiresAt
        });

        logger.info(`[BAN] Jugador ${player.username} (Auth: ${auth}) baneado por admin (Auth: ${authAdmin}). Razón: ${reason}`);

        return res.status(201).json({ message: 'Justicia aplicada: Ban creado.', data: ban });
    } catch (error) {
        logger.error(`Error al crear ban: ${error}`);
        return res.status(500).json({ message: 'Error interno al procesar el baneo.' });
    }
}

export const GetBans = async (req, res) => {
    try {
        const bans = await Bans.findAll({
            include: [{ model: Players, as: 'admin', attributes: ['username'] }]
        });
        return res.status(200).json(bans);
    } catch (error) {
        logger.error(`Error al obtener bans: ${error}`);
        return res.status(500).json({ message: 'Error al obtener la lista de bans.' });
    }
}

export const DeleteBan = async (req, res) => {
    const { auth } = req.params;
    try {
        const deletedCount = await Bans.destroy({ where: { auth } });

        if (deletedCount === 0) {
            return res.status(404).json({ message: 'No se encontró un baneo activo para este usuario.' });
        }
        logger.info(`[UNBAN] Baneo revocado para auth: ${auth}`);
        return res.status(200).json({ message: 'El ciudadano ha sido indultado.' });
    } catch (error) {
        logger.error(`Error al eliminar ban: ${error}`);
        return res.status(500).json({ message: 'Error al procesar el indulto.' });
    }
}