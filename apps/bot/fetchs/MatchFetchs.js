import 'dotenv/config';
import { logger } from '../logs/logger.js';

const API_URL = process.env.URL;
const BOT_SECRET = process.env.BOT_SECRET;

// Helper dinámico para construir los encabezados según el entorno
const getRequestHeaders = (token = null) => {
    const headers = {
        'Content-Type': 'application/json'
    };

    // Si existe el secreto (entorno Bot/Node), se agrega
    if (BOT_SECRET) {
        headers['x-bot-secret'] = BOT_SECRET;
    }

    // Si pasás un token (entorno Web/Frontend), se agrega
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
};

export const CreateMatch = async (data, token = null) => {
    try {
        const response = await fetch(`${API_URL}/matches`, {
            method: 'POST',
            headers: getRequestHeaders(token),
            body: JSON.stringify(data)
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        logger.error(`Error creating match: ${error}`);
        return null;
    }
};