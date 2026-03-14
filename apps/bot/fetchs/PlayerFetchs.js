import 'dotenv/config';
import { logger } from '../logs/logger.js';

const API_URL = process.env.URL;
const BOT_SECRET = process.env.BOT_SECRET;

// Helper dinámico para construir los encabezados según el entorno
const getRequestHeaders = (token = null) => {
    const headers = {
        'Content-Type': 'application/json'
    };

    // Si existe el secreto (estamos en el Bot/Node), lo agrega
    if (BOT_SECRET) {
        headers['x-bot-secret'] = BOT_SECRET;
    }

    // Si pasás un token (estamos en la Web/Frontend), lo agrega
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
};

export const CreatePlayer = async (data, token = null) => {
    try {
        const response = await fetch(`${API_URL}/players`, {
            method: 'POST',
            headers: getRequestHeaders(token),
            body: JSON.stringify(data)
        });
        if (!response.ok) return null;

        const result = await response.json();
        return result.data;
    } catch (error) {
        logger.error(`Error creating player: ${error}`);
        return null;
    }
};

export const GetAllPlayers = async () => {
    try {
        const response = await fetch(`${API_URL}/players`, {
            method: 'GET'
        });
        return response.ok ? await response.json() : [];
    } catch (error) {
        logger.error(`Error fetching players: ${error}`);
        return [];
    }
};

export const GetPlayerData = async (auth) => {
    try {
        const response = await fetch(`${API_URL}/players/${auth}`, {
            method: 'GET'
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        logger.error(`Error consultando API: ${error}`);
        return null;
    }
};

export const UpdatePlayer = async (auth, data, token = null) => {
    try {
        const response = await fetch(`${API_URL}/players/${auth}`, {
            method: 'PUT',
            headers: getRequestHeaders(token),
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            const errorText = await response.text();
            logger.error(`[API ERROR] Status: ${response.status}. Msg: ${errorText}`);
            return null;
        }

        return await response.json();
    } catch (error) {
        logger.error(`Error de red/fetch: ${error}`);
        return null;
    }
};
export const DeletePlayer = async (auth, token = null) => {
    try {
        const response = await fetch(`${API_URL}/players/${auth}`, {
            method: 'DELETE',
            headers: getRequestHeaders(token)
        });
        return response.ok;
    } catch (error) {
        logger.error(`Error deleting player: ${error}`);
        return false;
    }
};