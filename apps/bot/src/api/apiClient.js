import { logger } from '../utils/logger.js';

const API_URL = process.env.URL;
const BOT_SECRET = process.env.BOT_SECRET;

async function request(endpoint, options = {}) {
    const url = `${API_URL}${endpoint}`;

    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };

    if (options.token) {
        headers['Authorization'] = `Bearer ${options.token}`;
    } else if (BOT_SECRET) {
        headers['x-bot-secret'] = BOT_SECRET;
    }

    try {
        const response = await fetch(url, {
            ...options,
            headers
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
            logger.error(`[API ERROR] ${options.method || 'GET'} ${endpoint} | Status: ${status}`);
        }

        return { ok: response.ok, status, data };
    } catch (error) {
        logger.error(`[API FATAL] Error de red en ${endpoint}: ${error.message}`);
        return { ok: false, status: 500, data: null };
    }
}

export const api = {
    get: (endpoint, options) => request(endpoint, { ...options, method: 'GET' }),
    post: (endpoint, data, options) => request(endpoint, { ...options, method: 'POST', body: JSON.stringify(data) }),
    put: (endpoint, data, options) => request(endpoint, { ...options, method: 'PUT', body: JSON.stringify(data) }),
    delete: (endpoint, options) => request(endpoint, { ...options, method: 'DELETE' }),
};
