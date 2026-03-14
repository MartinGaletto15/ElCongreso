import { logger } from "../logs/logger.js";

export const notifications = (room) => {
    const send = (msg, targetId, color, style = "bold", sound = 1) => {
        room.sendAnnouncement(msg, targetId, color, style, sound);
    };

    return {
        // Notificaciones de Sistema (Neutras)
        info: (msg, targetId = null) => send(msg, targetId, 0x00FFFF, "bold", 1),
        infoSmall: (msg, targetId = null) => send(msg, targetId, 0x00FFFF, "small", 1),

        // Logros y Condecoraciones (Positivas)
        success: (msg, targetId = null) => send(msg, targetId, 0xFFD700, "bold", 1),

        // Alertas y Sanciones (Negativas)
        alert: (msg, targetId = null, critical = false) =>
            send(msg, targetId, critical ? 0xFF0000 : 0xFFFF00, "bold", critical ? 2 : 1),

        // El proceso Democrático (Único)
        vote: (msg, targetId = null) => send(msg, targetId, 0x6A5ACD, "bold", 1),

        // Chat
        chat: (msg, targetId = null) => send(msg, targetId, 0xFFFFFF, "normal", 1),

        // Desarrollo (SOLO ARCHIVO DE LOGS)
        debug: (msg) => logger.write("debug", msg)
    };
};