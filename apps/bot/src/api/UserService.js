import { api } from './apiClient.js';

/**
 * Servicios de gestión de cuentas de usuario y acceso web.
 */
export const UserService = {
    /**
     * Inicia sesión de un usuario (principalmente entorno Web).
     */
    async login(data) {
        // En login no solemos mandar el bot-secret si es público
        const response = await api.post('/users/login', data, {
            headers: { 'x-bot-secret': undefined } 
        });
        return response.ok ? response.data : null;
    },

    /**
     * Registra un nuevo usuario administrativo o de staff.
     */
    async register(data) {
        const response = await api.post('/users/register', data);
        return response.ok ? response.data : null;
    },

    /**
     * Vincula una cuenta web con un Auth de Haxball.
     */
    async linkPlayer(data, token = null) {
        const response = await api.put('/users/link', data, { token });
        return response.ok ? response.data : null;
    },

    /**
     * Desvincula una cuenta web de un Auth de Haxball.
     */
    async unlinkPlayer(data, token = null) {
        const response = await api.delete('/users/unlink', { token, body: JSON.stringify(data) });
        return response.ok ? response.data : null;
    },

    /**
     * Actualiza el rol de un usuario en la plataforma web.
     */
    async updateWebRole(id, data, token = null) {
        const response = await api.put(`/users/${id}`, data, { token });
        return response.ok ? response.data : null;
    },

    /**
     * Obtiene la lista de todos los usuarios registrados en la web.
     */
    async getAll(token = null) {
        const response = await api.get('/users', { token });
        return response.ok ? response.data : [];
    },

    /**
     * Elimina un usuario del sistema web.
     */
    async delete(id, token = null) {
        const response = await api.delete(`/users/${id}`, { token });
        return response.ok;
    }
};
