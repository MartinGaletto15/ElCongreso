import { Users, Players } from "../models/index.js";
import { logger } from "../utils/logger.js";

export const LinkPlayerAuth = async (req, res) => {
    const { userId, auth } = req.body;

    try {
        const playerExists = await Players.findByPk(auth);
        if (!playerExists) {
            return res.status(404).json({ message: 'El auth de Haxball no existe en el padrón.' });
        }

        await Users.update({ auth }, { where: { id: userId } });
        logger.info(`[USER] Identidad vinculada: User ${userId} -> Auth ${auth}`);
        return res.status(200).json({ message: 'Identidades vinculadas correctamente.' });
    } catch (error) {
        logger.error(`Error al vincular: ${error}`);
        return res.status(500).json({ message: 'Error al realizar el vínculo.' });
    }
};

export const UnlinkPlayerAuth = async (req, res) => {
    const { userId, auth } = req.body;

    try {
        const playerExists = await Players.findByPk(auth);
        if (!playerExists) {
            return res.status(404).json({ message: 'El auth de Haxball no existe en el padrón.' });
        }

        await Users.update({ auth: null }, { where: { id: userId } });
        logger.info(`[USER] Identidad desvinculada: User ${userId}`);
        return res.status(200).json({ message: 'Identidades desvinculadas correctamente.' });
    } catch (error) {
        logger.error(`Error al desvincular: ${error}`);
        return res.status(500).json({ message: 'Error al realizar el desvínculo.' });
    }
};

export const UpdateUserWebRole = async (req, res) => {
    const { id } = req.params;
    const { webRole } = req.body;

    try {
        const user = await Users.findByPk(id);
        if (!user) {
            return res.status(404).json({ message: 'Usuario no encontrado.' });
        }

        await user.update({ webRole });
        logger.info(`[USER] Rol web actualizado: User ${id} -> ${webRole}`);
        return res.status(200).json({ message: 'Usuario actualizado correctamente.' });
    } catch (error) {
        logger.error(`Error al actualizar rol web: ${error}`);
        return res.status(500).json({ message: 'Error al actualizar el usuario.' });
    }
};

export const GetAllUsers = async (req, res) => {
    try {
        const users = await Users.findAll({
            include: [{
                model: Players,
                attributes: ['username', 'reputation'] // Traemos datos del bot
            }]
        });
        return res.status(200).json(users);
    } catch (error) {
        logger.error(`Error al obtener usuarios: ${error}`);
        return res.status(500).json({ message: 'Error al obtener la lista de administradores.' });
    }
};

export const DeleteUser = async (req, res) => {
    const { id } = req.params;
    try {
        const deleted = await Users.destroy({ where: { id } });
        if (deleted === 0) return res.status(404).json({ message: 'Usuario no encontrado.' });

        logger.info(`[USER] Usuario eliminado: ${id}`);
        return res.status(200).json({ message: 'Acceso administrativo revocado.' });
    } catch (error) {
        logger.error(`Error al eliminar usuario: ${error}`);
        return res.status(500).json({ message: 'Error al eliminar usuario.' });
    }
};