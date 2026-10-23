import { api } from './apiClient.js';

export const BansService = {
    async create(data, token = null) {
        const response = await api.post('/bans', data, { token });
        return { status: response.status, data: response.data };
    },

    async getByAuth(auth) {
        const response = await api.get(`/bans/${auth}`);
        return { status: response.status, data: response.data };
    },

    async addWarn(auth) {
        const response = await api.post(`/bans/warn/${auth}`, {});
        return { status: response.status, data: response.data };
    },

    async getAll() {
        const response = await api.get('/bans');
        return response.ok ? response.data : [];
    },

    async delete(auth, token = null) {
        const response = await api.delete(`/bans/${auth}`, { token });
        return response.ok;
    }
};
