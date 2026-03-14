import 'dotenv/config';

import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Users } from "../models/Users.js";
import { validateEmail, validatePassword, validateString } from "./helpers/Validations.js";
import { logger } from "../utils/logger.js";

// Agregamos el "fallback" (la clave por defecto) para que NUNCA sea undefined
const SECRET_KEY = process.env.JWT_SECRET || 'politicbot-secret-2026';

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

// Middleware Universal
export const authorizeAccess = (rolesPermitidos = ['admin', 'mod']) => {
    return (req, res, next) => {
        const botSecret = req.header("x-bot-secret");
        const header = req.header("Authorization") || "";
        const token = header.split(" ")[1];

        // ¿Es el Bot?
        if (botSecret && botSecret === process.env.BOT_SECRET) return next();

        // ¿Es Staff?
        if (token) {
            try {
                const payload = jwt.verify(token, SECRET_KEY);
                req.user = payload;

                const currentRole = payload.role;

                if (rolesPermitidos.includes(currentRole)) return next();

                logger.warn(`[AUTH] Intento de acceso denegado (Rango insuficiente). User: ${payload.id}, Role: ${currentRole}`);
                return res.status(403).json({
                    message: `Rango insuficiente. Se requiere: ${rolesPermitidos.join(' o ')}`
                });
            } catch (error) {
                logger.warn(`[AUTH] Token inválido o expirado.`);
                return res.status(403).json({ message: "Token inválido o expirado." });
            }
        }
        return res.status(401).json({ message: "Se requiere Bot Secret o Token." });
    };
};

// CONTROLADORES

export const RegisterUser = async (req, res) => {
    const validation = validateUserRegister(req);
    if (validation.error) return res.status(400).json({ message: validation.message });

    try {
        const { name, lastname, email, password, auth } = req.body;
        if (await Users.findOne({ where: { email } })) return res.status(400).json({ message: "El correo ya existe" });

        const salt = await bcrypt.genSalt(12);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = await Users.create({
            name,
            lastname,
            email,
            password: hashedPassword,
            webRole: 'admin',
            auth
        });

        logger.info(`[AUTH] Nuevo admin registrado: ${email}`);
        res.status(201).json({ id: newUser.id, message: "Admin creado con éxito" });
    } catch (error) {
        logger.error(`[AUTH] Error en registro: ${error.message}`);
        res.status(500).json({ message: "Error en registro", error: error.message });
    }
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