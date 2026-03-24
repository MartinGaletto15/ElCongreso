import 'dotenv/config'; // Esto solo tendrá efecto en el entorno de Node (el Bot)
import { logger } from '../logs/logger.js';

const API_URL = process.env.URL;
const BOT_SECRET = process.env.BOT_SECRET;

// 1. Helper dinámico para encabezados
const getRequestHeaders = (token = null) => {
    const headers = {
        'Content-Type': 'application/json'
    };

    // Si existe el secreto (entorno Bot), lo agregamos
    if (BOT_SECRET) {
        headers['x-bot-secret'] = BOT_SECRET;
    }

    // Si se pasa un token (entorno Web), agregamos la Authorization
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
};

// 2. Servicios
export const CreateBan = async (data, token = null) => {
    try {
        const response = await fetch(`${API_URL}/bans`, {
            method: 'POST',
            headers: getRequestHeaders(token),
            body: JSON.stringify(data)
        });
        const json = response.ok ? await response.json() : null;
        return { status: response.status, data: json };
    } catch (error) {
        logger.error(`Error creating ban: ${error}`);
        return { status: 500, data: null };
    }
};

export const GetBanByAuth = async (auth) => {
    try {
        const response = await fetch(`${API_URL}/bans/${auth}`, {
            method: 'GET',
            headers: getRequestHeaders()
        });
        const json = response.ok ? await response.json() : null;
        return { status: response.status, data: json };
    } catch (error) {
        logger.error(`Error getting ban: ${error}`);
        return { status: 500, data: null };
    }
};

export const AddWarnByAuth = async (auth) => {
    try {
        const response = await fetch(`${API_URL}/bans/warn/${auth}`, {
            method: 'GET',
            headers: getRequestHeaders()
        });
        const json = response.ok ? await response.json() : null;
        return { status: response.status, data: json };
    } catch (error) {
        logger.error(`Error adding warn: ${error}`);
        return { status: 500, data: null };
    }
};

export const GetBans = async () => {
    try {
        const response = await fetch(`${API_URL}/bans`, {
            method: 'GET'
        });
        return response.ok ? await response.json() : [];
    } catch (error) {
        logger.error(`Error fetching bans: ${error}`);
        return [];
    }
};

export const DeleteBan = async (auth, token = null) => {
    try {
        const response = await fetch(`${API_URL}/bans/${auth}`, {
            method: 'DELETE',
            headers: getRequestHeaders(token)
        });
        return response.ok;
    } catch (error) {
        logger.error(`Error deleting ban: ${error}`);
        return false;
    }
};