import { api } from './apiClient.js';

export const PlayerService = {
    async get(auth) {
        const response = await api.get(`/players/${auth}`);
        return response.ok ? response.data : null;
    },

    async create(data) {
        const response = await api.post('/players', data);
        return response.ok ? response.data.data : null;
    },

    async update(auth, data) {
        const response = await api.put(`/players/${auth}`, data);
        return response.ok ? response.data : null;
    },

    async getAll() {
        const response = await api.get('/players');
        return response.ok ? response.data : [];
    },

    async delete(auth, token = null) {
        const response = await api.delete(`/players/${auth}`, { token });
        return response.ok;
    }
};
