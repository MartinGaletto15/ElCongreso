import { Op } from "sequelize";
import { Bans, Players, sequelize } from "../models/index.js";
import { logger } from "../utils/logger.js";

const VALID_BAN_TYPES = ["BanWarns", "FastBan", "StandarBan", "WeekBan", "PermaBan"];

const activeBanWhere = (auth) => ({
    auth,
    revokedAt: null,
    expiresAt: { [Op.gt]: new Date() }
});

export const CreateBan = async (req, res) => {
    const { auth, authAdmin, reason, duration, typeBan } = req.body;

    if (!auth || typeof auth !== "string") {
        return res.status(400).json({ message: "Falta el auth del jugador a banear." });
    }

    if (!reason || typeof reason !== "string") {
        return res.status(400).json({ message: "Falta la razón del baneo." });
    }

    if (!authAdmin || typeof authAdmin !== "string") {
        return res.status(400).json({ message: "Falta el auth del administrador." });
    }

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

        const durationHrs = parseInt(duration, 10) || 1;
        const expiresAt = new Date(Date.now() + durationHrs * 60 * 60 * 1000);
        const banType = VALID_BAN_TYPES.includes(typeBan) ? typeBan : "StandarBan";

        // Un nuevo ban reemplaza al activo anterior. La fila anterior no se
        // borra: queda como historial con revokedAt.
        const ban = await sequelize.transaction(async (transaction) => {
            await Bans.update(
                { revokedAt: new Date() },
                { where: activeBanWhere(auth), transaction }
            );

            return Bans.create({
                auth,
                authAdmin: authAdmin === "System" ? "System" : authAdmin,
                reason,
                expiresAt,
                typeof: banType
            }, { transaction });
        });

        logger.info(`[BAN] Jugador (Auth: ${auth}) baneado. Expira: ${expiresAt.toISOString()}. Razón: ${reason}`);

        return res.status(201).json({ message: 'Ban creado.', data: ban });
    } catch (error) {
        logger.error(`Error al crear ban: ${error}`);
        return res.status(500).json({ message: 'Error interno al procesar el baneo.' });
    }
}

export const GetBans = async (req, res) => {
    try {
        // Historial completo, del más reciente al más antiguo.
        const bans = await Bans.findAll({
            include: [{ model: Players, as: 'admin', attributes: ['username'] }],
            order: [['createdAt', 'DESC']]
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
        const ban = await Bans.findOne({
            where: activeBanWhere(auth),
            order: [['createdAt', 'DESC']]
        });

        if (!ban) {
            return res.status(404).json({ message: 'Ban no encontrado.' });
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

        // Incremento atómico en una sola sentencia para no perder advertencias en concurrencia.
        await Players.update(
            { warns: sequelize.literal('COALESCE(warns, 0) + 1') },
            { where: { auth } }
        );

        const updated = await Players.findByPk(auth, { attributes: ['warns'] });
        const newWarns = updated?.warns ?? (player.warns || 0) + 1;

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
        // Se revoca el ban activo sin borrar el historial.
        const [revokedCount] = await Bans.update(
            { revokedAt: new Date() },
            { where: activeBanWhere(auth) }
        );

        if (revokedCount === 0) {
            return res.status(404).json({ message: 'No se encontró un baneo activo para este usuario.' });
        }
        logger.info(`[UNBAN] Baneo revocado para auth: ${auth}`);
        return res.status(200).json({ message: 'El ciudadano ha sido indultado.' });
    } catch (error) {
        logger.error(`Error al eliminar ban: ${error}`);
        return res.status(500).json({ message: 'Error al procesar el indulto.' });
    }
}
