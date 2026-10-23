import { Users, Players } from "../models/index.js";
import { logger } from "../utils/logger.js";
import { WEB_ROLES, canAssignRole, canManageUser } from "./AuthServices.js";

/**
 * Resuelve el usuario sobre el que se quiere operar y valida que el actor
 * tenga permiso para hacerlo. Responde con el error correspondiente y
 * devuelve null si la operación no está permitida.
 *
 * - El bot (x-bot-secret, sin req.user) mantiene acceso.
 * - Cada cuenta puede gestionar su propio vínculo.
 * - Para gestionar a otro usuario se requiere un rango estrictamente superior
 *   (superadmin puede gestionar a otro superadmin).
 */
const resolveLinkTarget = async (req, res) => {
    const { userId } = req.body;

    if (userId === undefined || userId === null || userId === '') {
        res.status(400).json({ message: 'Falta el userId.' });
        return null;
    }

    const user = await Users.findByPk(userId);
    if (!user) {
        res.status(404).json({ message: 'Usuario no encontrado.' });
        return null;
    }

    // El bot ya fue autenticado por authorizeAccess con x-bot-secret.
    if (!req.user) return user;

    const isSelf = String(req.user.id) === String(user.id);

    if (!isSelf && !canManageUser(req.user.role, user.webRole)) {
        logger.warn(`[USER] User ${req.user.id} (${req.user.role}) intentó gestionar el vínculo del User ${user.id} (${user.webRole}).`);
        res.status(403).json({ message: 'Solo podés gestionar el vínculo de tu propia cuenta o de un rango inferior.' });
        return null;
    }

    return user;
};

export const LinkPlayerAuth = async (req, res) => {
    const { auth } = req.body;

    if (!auth || typeof auth !== 'string') {
        return res.status(400).json({ message: 'Falta el auth de Haxball.' });
    }

    try {
        const playerExists = await Players.findByPk(auth);
        if (!playerExists) {
            return res.status(404).json({ message: 'El auth de Haxball no existe en el padrón.' });
        }

        const targetUser = await resolveLinkTarget(req, res);
        if (!targetUser) return;

        // Evitamos que un mismo auth de Haxball quede vinculado a dos cuentas.
        const alreadyLinked = await Users.findOne({ where: { auth } });
        if (alreadyLinked && String(alreadyLinked.id) !== String(targetUser.id)) {
            return res.status(409).json({ message: 'Ese auth de Haxball ya está vinculado a otra cuenta.' });
        }

        await targetUser.update({ auth });
        logger.info(`[USER] Identidad vinculada: User ${targetUser.id} -> Auth ${auth}${req.user ? ` (por User ${req.user.id})` : ''}`);
        return res.status(200).json({ message: 'Identidades vinculadas correctamente.' });
    } catch (error) {
        logger.error(`Error al vincular: ${error}`);
        return res.status(500).json({ message: 'Error al realizar el vínculo.' });
    }
};

export const UnlinkPlayerAuth = async (req, res) => {
    const { auth } = req.body;

    try {
        if (auth) {
            const playerExists = await Players.findByPk(auth);
            if (!playerExists) {
                return res.status(404).json({ message: 'El auth de Haxball no existe en el padrón.' });
            }
        }

        const targetUser = await resolveLinkTarget(req, res);
        if (!targetUser) return;

        await targetUser.update({ auth: null });
        logger.info(`[USER] Identidad desvinculada: User ${targetUser.id}${req.user ? ` (por User ${req.user.id})` : ''}`);
        return res.status(200).json({ message: 'Identidades desvinculadas correctamente.' });
    } catch (error) {
        logger.error(`Error al desvincular: ${error}`);
        return res.status(500).json({ message: 'Error al realizar el desvínculo.' });
    }
};

export const UpdateUserWebRole = async (req, res) => {
    const { id } = req.params;
    const { webRole } = req.body;

    if (!WEB_ROLES.includes(webRole)) {
        return res.status(400).json({ message: 'Rol web no válido.' });
    }

    // El bot (x-bot-secret) entra sin req.user, pero no puede administrar roles.
    if (!req.user) {
        return res.status(403).json({ message: 'Se requiere una sesión de administrador para modificar roles.' });
    }

    try {
        const user = await Users.findByPk(id);
        if (!user) {
            return res.status(404).json({ message: 'Usuario no encontrado.' });
        }

        if (String(req.user.id) === String(user.id)) {
            return res.status(403).json({ message: 'No podés cambiar tu propio rol.' });
        }

        // Solo un rango superior puede modificar a otro usuario (un admin no
        // puede tocar a otro admin, y nadie fuera de superadmin a un superadmin).
        if (!canManageUser(req.user.role, user.webRole)) {
            logger.warn(`[USER] User ${req.user.id} (${req.user.role}) intentó modificar al User ${user.id} (${user.webRole}).`);
            return res.status(403).json({ message: 'Solo un rango superior puede modificar a este usuario.' });
        }

        if (!canAssignRole(req.user.role, webRole)) {
            logger.warn(`[USER] User ${req.user.id} (${req.user.role}) intentó asignar el rol '${webRole}'.`);
            return res.status(403).json({ message: `No podés asignar el rol '${webRole}'.` });
        }

        const isDemotingLastSuperadmin = user.webRole === 'superadmin' && webRole !== 'superadmin'
            && (await Users.count({ where: { webRole: 'superadmin' } })) <= 1;

        if (isDemotingLastSuperadmin) {
            return res.status(400).json({ message: 'No se puede degradar al último superadministrador.' });
        }

        await user.update({ webRole });
        logger.info(`[USER] Rol web actualizado: User ${id} -> ${webRole} (por User ${req.user.id})`);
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
        const user = await Users.findByPk(id);
        if (!user) return res.status(404).json({ message: 'Usuario no encontrado.' });

        // Solo un rango superior puede eliminar a otro usuario; el bot mantiene
        // su acceso (sin req.user) ya autenticado por x-bot-secret.
        if (req.user && !canManageUser(req.user.role, user.webRole)) {
            logger.warn(`[USER] User ${req.user.id} (${req.user.role}) intentó eliminar al User ${user.id} (${user.webRole}).`);
            return res.status(403).json({ message: 'Solo un rango superior puede eliminar a este usuario.' });
        }

        // Evitamos que el panel quede sin ningún superadministrador.
        if (user.webRole === 'superadmin'
            && (await Users.count({ where: { webRole: 'superadmin' } })) <= 1) {
            return res.status(400).json({ message: 'No se puede eliminar al último superadministrador.' });
        }

        await user.destroy();

        logger.info(`[USER] Usuario eliminado: ${id}${req.user ? ` (por User ${req.user.id})` : ''}`);
        return res.status(200).json({ message: 'Acceso administrativo revocado.' });
    } catch (error) {
        logger.error(`Error al eliminar usuario: ${error}`);
        return res.status(500).json({ message: 'Error al eliminar usuario.' });
    }
};