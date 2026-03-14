import 'dotenv/config';
import { logger } from '../logs/logger.js';

const API_URL = process.env.URL;
const BOT_SECRET = process.env.BOT_SECRET;

// Helper dinámico: Genera headers según el entorno (Bot o Web)
const getRequestHeaders = (token = null) => {
    const headers = { 'Content-Type': 'application/json' };

    // Solo se incluye si existe (Entorno Node/Bot)
    if (BOT_SECRET) {
        headers['x-bot-secret'] = BOT_SECRET;
    }

    // Solo se incluye si se pasa el token (Entorno Web)
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
};

export const CreateKit = async (data, token = null) => {
    try {
        const response = await fetch(`${API_URL}/kits`, {
            method: 'POST',
            headers: getRequestHeaders(token),
            body: JSON.stringify(data)
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        logger.error(`Error creating kit: ${error}`);
        return null;
    }
};

export const GetAllKits = async () => {
    try {
        const response = await fetch(`${API_URL}/kits`, {
            method: 'GET'
        });
        return response.ok ? await response.json() : [];
    } catch (error) {
        logger.error(`Error fetching kits: ${error}`);
        return [];
    }
};

export const GetKit = async (id) => {
    try {
        const response = await fetch(`${API_URL}/kits/${id}`, {
            method: 'GET'
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        logger.error(`Error fetching kit: ${error}`);
        return null;
    }
};

export const UpdateKit = async (id, data, token = null) => {
    try {
        const response = await fetch(`${API_URL}/kits/${id}`, {
            method: 'PUT',
            headers: getRequestHeaders(token),
            body: JSON.stringify(data)
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        logger.error(`Error updating kit: ${error}`);
        return null;
    }
};

export const DeleteKit = async (id, token = null) => {
    try {
        const response = await fetch(`${API_URL}/kits/${id}`, {
            method: 'DELETE',
            headers: getRequestHeaders(token)
        });
        return response.ok;
    } catch (error) {
        logger.error(`Error deleting kit: ${error}`);
        return false;
    }
};