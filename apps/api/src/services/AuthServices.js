import 'dotenv/config';

import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Users } from "../models/Users.js";
import { validateEmail, validatePassword, validateString } from "./helpers/Validations.js";
import { logger } from "../utils/logger.js";

// Sin valor por defecto: un secreto hardcodeado permitiría falsificar tokens.
// Si falta la variable, la API debe negarse a arrancar en lugar de usar una clave conocida.
const SECRET_KEY = process.env.JWT_SECRET;

if (!SECRET_KEY) {
    throw new Error(
        "[AUTH] JWT_SECRET no está definido. Configurá la variable en el archivo .env antes de iniciar la API."
    );
}

// HELPERS DE VALIDACIÓN
const validateUserRegister = (req) => {
    const { name, lastname, email, password } = req.body;
    if (!name || !validateString(name, 3, 12)) return { error: true, message: "Nombre no válido." };
    if (!lastname || !validateString(lastname, 3, 12)) return { error: true, message: "Apellido no válido." };
    if (!email || !validateEmail(email)) return { error: true, message: "Email no válido." };
    if (!password || !validatePassword(password, 6, 12, true, true)) return { error: true, message: "Contraseña no válida." };
    return { error: false };
}

const validateUserLogin = (req) => {
    const { email, password } = req.body;
    if (!email || !validateEmail(email)) return { error: true, message: "Email no válido." };
    if (!password || !validatePassword(password, 6, 12, true, true)) return { error: true, message: "Contraseña no válida." };
    return { error: false };
}

// Roles del panel web. Fuente única de verdad para permisos y asignaciones.
export const WEB_ROLES = ["superadmin", "admin", "mod", "viewer"];

// Roles con acceso cuando una ruta no especifica una lista propia.
export const DEFAULT_ACCESS_ROLES = ["admin", "mod"];

// Jerarquía de rangos del panel. Un rango superior puede gestionar a uno inferior.
export const WEB_ROLE_LEVELS = {
    viewer: 0,
    mod: 1,
    admin: 2,
    superadmin: 3
};

// Roles que cada rol puede asignar o modificar en otras cuentas.
export const ASSIGNABLE_ROLES = {
    superadmin: WEB_ROLES,
    admin: ["admin", "mod", "viewer"]
};

export const canAssignRole = (actorRole, targetRole) =>
    (ASSIGNABLE_ROLES[actorRole] || []).includes(targetRole);

/**
 * Indica si `actorRole` puede gestionar la cuenta de `targetRole`.
 * Regla general: solo un rango estrictamente superior.
 * Excepción: entre superadmins, porque no existe un rango superior y de lo
 * contrario esas cuentas quedarían inmanejables.
 */
export const canManageUser = (actorRole, targetRole) => {
    const actorLevel = WEB_ROLE_LEVELS[actorRole];
    const targetLevel = WEB_ROLE_LEVELS[targetRole];

    if (actorLevel === undefined || targetLevel === undefined) return false;
    if (actorLevel === WEB_ROLE_LEVELS.superadmin && targetLevel === WEB_ROLE_LEVELS.superadmin) return true;

    return actorLevel > targetLevel;
};

// Middleware Universal
export const authorizeAccess = (rolesPermitidos = DEFAULT_ACCESS_ROLES) => {
    return async (req, res, next) => {
        const botSecret = req.header("x-bot-secret");
        const header = req.header("Authorization") || "";
        const token = header.split(" ")[1];

        // ¿Es el Bot?
        if (botSecret && botSecret === process.env.BOT_SECRET) return next();

        if (!token) {
            return res.status(401).json({ message: "Se requiere Bot Secret o Token." });
        }

        let payload;
        try {
            payload = jwt.verify(token, SECRET_KEY);
        } catch (error) {
            logger.warn(`[AUTH] Token inválido o expirado.`);
            return res.status(403).json({ message: "Token inválido o expirado." });
        }

        // El rol se revalida contra la DB: un token viejo no conserva permisos
        // después de una degradación o de que la cuenta sea eliminada.
        try {
            const user = await Users.findByPk(payload.id);
            if (!user) {
                logger.warn(`[AUTH] Token de un usuario inexistente. User: ${payload.id}`);
                return res.status(403).json({ message: "Sesión no válida." });
            }

            req.user = { id: user.id, role: user.webRole };

            // Al ser el rango máximo del panel, superadmin pasa cualquier lista de roles.
            if (user.webRole === "superadmin" || rolesPermitidos.includes(user.webRole)) return next();

            logger.warn(`[AUTH] Intento de acceso denegado (Rango insuficiente). User: ${user.id}, Role: ${user.webRole}`);
            return res.status(403).json({
                message: `Rango insuficiente. Se requiere: ${rolesPermitidos.join(' o ')}`
            });
        } catch (error) {
            logger.error(`[AUTH] Error al validar la sesión: ${error.message}`);
            return res.status(500).json({ message: "Error al validar la sesión." });
        }
    };
};

// CONTROLADORES

// Crea la cuenta. `webRole` viene ya resuelto por el llamador.
const createUser = async (req, res, webRole) => {
    try {
        const { name, lastname, email, password } = req.body;
        if (await Users.findOne({ where: { email } })) return res.status(400).json({ message: "El correo ya existe" });

        const salt = await bcrypt.genSalt(12);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = await Users.create({
            name,
            lastname,
            email,
            password: hashedPassword,
            webRole,
            auth: null // El vínculo con Haxball se hace después vía PUT /users/link
        });

        logger.info(`[AUTH] Nuevo usuario registrado: ${email} (rol: ${webRole})`);
        return res.status(201).json({ id: newUser.id, webRole: newUser.webRole, message: "Usuario creado con éxito" });
    } catch (error) {
        logger.error(`[AUTH] Error en registro: ${error.message}`);
        return res.status(500).json({ message: "Error en registro", error: error.message });
    }
};

export const RegisterUser = async (req, res) => {
    const validation = validateUserRegister(req);
    if (validation.error) return res.status(400).json({ message: validation.message });

    let isBootstrap;
    try {
        // Bootstrap: si todavía no existe ninguna cuenta, el primero que se registra es superadmin.
        isBootstrap = (await Users.count()) === 0;
    } catch (error) {
        logger.error(`[AUTH] Error al verificar usuarios existentes: ${error.message}`);
        return res.status(500).json({ message: "Error en registro" });
    }

    if (isBootstrap) {
        logger.info("[AUTH] Bootstrap del panel: creando el superadministrador inicial.");
        return createUser(req, res, "superadmin");
    }

    // A partir del segundo usuario, solo un admin o superadmin autenticado puede crear cuentas.
    return authorizeAccess(["admin", "superadmin"])(req, res, () => {
        // El bot (x-bot-secret) pasa authorizeAccess sin req.user, pero no puede crear cuentas de staff.
        if (!req.user) {
            return res.status(403).json({ message: "Se requiere una sesión de administrador para crear cuentas." });
        }

        const requestedRole = req.body.webRole || "viewer";
        if (!WEB_ROLES.includes(requestedRole)) {
            return res.status(400).json({ message: "Rol web no válido." });
        }

        if (!canAssignRole(req.user.role, requestedRole)) {
            logger.warn(`[AUTH] User ${req.user.id} intentó crear un '${requestedRole}' sin permiso.`);
            return res.status(403).json({ message: `No podés crear cuentas con rol '${requestedRole}'.` });
        }

        return createUser(req, res, requestedRole);
    });
};

export const LoginUser = async (req, res) => {
    const validation = validateUserLogin(req);
    if (validation.error) return res.status(400).json({ message: validation.message });

    try {
        const { email, password } = req.body;
        const user = await Users.findOne({ where: { email } });
        if (!user || !(await bcrypt.compare(password, user.password))) {
            logger.warn(`[AUTH] Login fallido para: ${email}`);
            return res.status(401).json({ message: "Credenciales incorrectas" });
        }

        const token = jwt.sign(
            { id: user.id, role: user.webRole },
            SECRET_KEY,
            { expiresIn: "4h" }
        );

        logger.info(`[AUTH] Login exitoso: ${email}`);

        return res.json({
            token,
            user: { id: user.id, full_name: `${user.name} ${user.lastname}`, role: user.webRole }
        });
    } catch (error) {
        logger.error(`[AUTH] Error interno en login: ${error}`);
        return res.status(500).json({ message: "Error interno" });
    }
};