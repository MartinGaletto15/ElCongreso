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

// 1. Rutas Públicas (No requieren Token ni Secret)
export const LoginUser = async (data) => {
    try {
        const response = await fetch(`${API_URL}/users/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        logger.error(`Error logging in user: ${error}`);
        return null;
    }
};

// 2. Rutas Protegidas (Bot o Staff Web)
export const RegisterUser = async (data) => {
    try {
        const response = await fetch(`${API_URL}/users/register`, {
            method: 'POST',
            body: JSON.stringify(data)
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        logger.error(`Error registering user: ${error}`);
        return null;
    }
};

export const LinkPlayerAuth = async (data, token = null) => {
    try {
        const response = await fetch(`${API_URL}/users/link`, {
            method: 'PUT',
            headers: getRequestHeaders(token),
            body: JSON.stringify(data)
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        logger.error(`Error linking player auth: ${error}`);
        return null;
    }
};

export const UnlinkPlayerAuth = async (data, token = null) => {
    try {
        const response = await fetch(`${API_URL}/users/unlink`, {
            method: 'DELETE',
            headers: getRequestHeaders(token),
            body: JSON.stringify(data)
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        logger.error(`Error unlinking player auth: ${error}`);
        return null;
    }
};

export const UpdateUserWebRole = async (id, data, token = null) => {
    try {
        const response = await fetch(`${API_URL}/users/${id}`, {
            method: 'PUT',
            headers: getRequestHeaders(token),
            body: JSON.stringify(data)
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        logger.error(`Error updating user web role: ${error}`);
        return null;
    }
};

export const GetAllUsers = async (token = null) => {
    try {
        const response = await fetch(`${API_URL}/users`, {
            method: 'GET',
            headers: getRequestHeaders(token)
        });
        return response.ok ? await response.json() : [];
    } catch (error) {
        logger.error(`Error fetching users: ${error}`);
        return [];
    }
};

export const DeleteUser = async (id, token = null) => {
    try {
        const response = await fetch(`${API_URL}/users/${id}`, {
            method: 'DELETE',
            headers: getRequestHeaders(token)
        });
        return response.ok;
    } catch (error) {
        logger.error(`Error deleting user: ${error}`);
        return false;
    }
};