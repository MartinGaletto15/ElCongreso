import { logger } from "../utils/logger.js";

/**
 * Gestiona la suscripción de múltiples manejadores a los eventos nativos de la sala de Haxball.
 * Maneja la lógica de retorno (si un handler devuelve false, se bloquea el evento nativo).
 */
export class EventManager {
    constructor(room) {
        this.room = room;
        this.handlers = new Map();
    }

    /**
     * Registra un manejador para un evento específico.
     * @param {string} eventName - Nombre del evento (ej: 'onPlayerJoin')
     * @param {Function} handler - Función a ejecutar
     */
    on(eventName, handler) {
        if (!this.handlers.has(eventName)) {
            this.handlers.set(eventName, []);
            
            // Vinculamos el evento nativo de la sala al EventManager
            this.room[eventName] = (...args) => {
                // El evento de Chat DEBE ser sincrónico en Haxball para poder retornar 'false' y bloquear el mensaje.
                if (eventName === 'onPlayerChat') {
                    return this._dispatchSync(eventName, ...args);
                }
                return this._dispatch(eventName, ...args);
            };
        }
        this.handlers.get(eventName).push(handler);
    }

    /**
     * Ejecuta todos los manejadores registrados para un evento.
     * Si algún manejador devuelve false, el evento nativo se cancela (si Haxball lo soporta).
     */
    async _dispatch(eventName, ...args) {
        let shouldContinue = true;
        const handlers = this.handlers.get(eventName) || [];

        for (const handler of handlers) {
            try {
                const result = await handler(...args);
                if (result === false) {
                    shouldContinue = false;
                }
            } catch (error) {
                logger.error(`Error en handler de ${eventName}: ${error.message}`);
                console.error(error);
            }
        }

        return shouldContinue;
    }

    /**
     * Versión sincrónica de dispatch para eventos críticos (onPlayerChat).
     */
    _dispatchSync(eventName, ...args) {
        let shouldContinue = true;
        const handlers = this.handlers.get(eventName) || [];

        for (const handler of handlers) {
            try {
                const result = handler(...args);
                if (result === false) {
                    shouldContinue = false;
                }
            } catch (error) {
                logger.error(`Error en handler sincrónico de ${eventName}: ${error.message}`);
                console.error(error);
            }
        }

        return shouldContinue;
    }
}
