import { logger } from '../utils/logger.js';

const API_URL = process.env.URL;
const BOT_SECRET = process.env.BOT_SECRET;

// Una API colgada no debe bloquear los eventos de Haxball (por ejemplo, onJoin
// espera la respuesta antes de crear la sesión del jugador).
const DEFAULT_TIMEOUT = 5000;

async function request(endpoint, options = {}) {
    const url = `${API_URL}${endpoint}`;
    const { token, timeout = DEFAULT_TIMEOUT, ...fetchOptions } = options;

    const headers = {
        'Content-Type': 'application/json',
        ...fetchOptions.headers
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    } else if (BOT_SECRET) {
        headers['x-bot-secret'] = BOT_SECRET;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
        const response = await fetch(url, {
            ...fetchOptions,
            headers,
            signal: controller.signal
        });

        const status = response.status;
        let data = null;

        if (status !== 204) {
            try {
                data = await response.json();
            } catch (e) {
                if (response.ok) logger.debug(`[API] Respuesta no-JSON recibida de ${endpoint}`);
            }
        }

        if (!response.ok) {
            logger.error(`[API ERROR] ${fetchOptions.method || 'GET'} ${endpoint} | Status: ${status}`);
        }

        return { ok: response.ok, status, data };
    } catch (error) {
        if (error.name === 'AbortError') {
            logger.error(`[API TIMEOUT] ${fetchOptions.method || 'GET'} ${endpoint} | Sin respuesta en ${timeout}ms`);
            return { ok: false, status: 504, data: null };
        }

        logger.error(`[API FATAL] Error de red en ${endpoint}: ${error.message}`);
        return { ok: false, status: 500, data: null };
    } finally {
        clearTimeout(timer);
    }
}

export const api = {
    get: (endpoint, options) => request(endpoint, { ...options, method: 'GET' }),
    post: (endpoint, data, options) => request(endpoint, { ...options, method: 'POST', body: JSON.stringify(data) }),
    put: (endpoint, data, options) => request(endpoint, { ...options, method: 'PUT', body: JSON.stringify(data) }),
    delete: (endpoint, options) => request(endpoint, { ...options, method: 'DELETE' }),
};
