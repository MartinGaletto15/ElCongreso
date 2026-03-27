import { api } from './apiClient.js';

/**
 * Servicios relacionados con el registro de encuentros (Matches).
 */
export const MatchService = {
    async create(data, token = null) {
        const response = await api.post('/matches', data, { token });
        return response.ok ? response.data : null;
    }
};
