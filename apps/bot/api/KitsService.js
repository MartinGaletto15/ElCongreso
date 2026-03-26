import { api } from './apiClient.js';

/**
 * Servicios relacionados con la gestión de uniformes (Kits).
 */
export const KitsService = {
    async create(data, token = null) {
        const response = await api.post('/kits', data, { token });
        return response.ok ? response.data : null;
    },

    async getAll() {
        const response = await api.get('/kits');
        return response.ok ? response.data : [];
    },

    async get(id) {
        const response = await api.get(`/kits/${id}`);
        return response.ok ? response.data : null;
    },

    async update(id, data, token = null) {
        const response = await api.put(`/kits/${id}`, data, { token });
        return response.ok ? response.data : null;
    },

    async delete(id, token = null) {
        const response = await api.delete(`/kits/${id}`, { token });
        return response.ok;
    }
};
