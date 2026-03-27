import { api } from './apiClient.js';

/**
 * Servicios relacionados con el buzón de sugerencias.
 */
export const SuggestionService = {
    async create(data, token = null) {
        const response = await api.post('/suggestions', data, { token });
        return response.ok ? response.data : null;
    },

    async getAll() {
        const response = await api.get('/suggestions');
        return response.ok ? response.data : [];
    },

    async updateStatus(id, data, token = null) {
        const response = await api.put(`/suggestions/${id}`, data, { token });
        return response.ok ? response.data : null;
    }
};
