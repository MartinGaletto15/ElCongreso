import { Bans, Players, Users } from "../models/index.js";
import { logger } from "../utils/logger.js";

export const CreateBan = async (req, res) => {
    const { auth, authAdmin, reason, duration, typeBan } = req.body;

    try {
        // Aseguramos que el administrador "System" exista si se solicita (Evita fallo de FK)
        if (authAdmin === "System") {
            await Players.findOrCreate({
                where: { auth: "System" },
                defaults: { username: "System", role: "admin" }
            });
        }

        let player = await Players.findByPk(auth);

        // Si el ciudadano no existe aún (race condition), lo creamos mínimamente para permitir el ban
        if (!player) {
            player = await Players.create({ auth, username: "Desconocido" });
            logger.info(`[AUTO-CREATE] Ciudadano creado para baneo: ${auth}`);
        }

        const durationHrs = parseInt(duration) || 1;
        const expiresAt = new Date(Date.now() + durationHrs * 60 * 60 * 1000);

        const ban = await Bans.create({
            auth,
            authAdmin: authAdmin === "System" ? "System" : authAdmin,
            reason,
            expiresAt,
            typeof: typeBan
        });

        logger.info(`[BAN] Jugador (Auth: ${auth}) baneado. Exira: ${expiresAt.toISOString()}. Razón: ${reason}`);

        return res.status(201).json({ message: 'Ban creado.', data: ban });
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

export const GetBanByAuth = async (req, res) => {
    const { auth } = req.params;
    try {
        const ban = await Bans.findOne({ where: { auth } });

        if (!ban) {
            return res.status(404).json({ message: 'Ban no encontrado.' });
        }

        if (ban.expiresAt < new Date()) {
            await Bans.destroy({ where: { auth } });
            return res.status(200).json({ message: 'Ban expirado y eliminado.', cleaned: true });
        }
        return res.status(200).json(ban);
    } catch (error) {
        logger.error(`Error al obtener ban: ${error}`);
        return res.status(500).json({ message: 'Error al obtener el ban.' });
    }
}

export const AddWarnByAuth = async (req, res) => {
    const { auth } = req.params;
    try {
        const player = await Players.findByPk(auth);

        if (!player) {
            return res.status(404).json({ message: 'Jugador no encontrado en el padrón.' });
        }

        // Incrementamos las advertencias
        const newWarns = (player.warns || 0) + 1;
        await Players.update({ warns: newWarns }, { where: { auth } });

        logger.info(`[WARN] Advertencia añadida a ${player.username} (${auth}). Total: ${newWarns}`);
        return res.status(200).json({ auth, warns: newWarns });
    } catch (error) {
        logger.error(`Error al procesar advertencia: ${error}`);
        return res.status(500).json({ message: 'Error al procesar la advertencia.' });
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