import axios from 'axios';

// Use a configurable API endpoint for deployment. In Vite, set VITE_API_URL.
// E.g., VITE_API_URL=https://api.example.com/api or http://<server-ip>:5000/api
const API_URL = import.meta.env.VITE_API_URL || '/api';
const api = axios.create({ baseURL: API_URL });

export const printerService = {
    // --- AUTH ---
    login: async (credentials) => {
        const res = await api.post('/auth/login', credentials);
        return res.data; 
    },
    signup: async (credentials) => {
        const res = await api.post('/auth/signup', credentials);
        return res.data;
    },

    // --- COMPANIES ---
    getCompanies: async () => {
        try {
            const res = await api.get('/companies');
            return res.data;
        } catch (error) { return []; }
    },

    // --- MODELS ---
    getModels: async () => {
        try {
            const res = await api.get('/models');
            return res.data;
        } catch (error) { return []; }
    },
    // ✅ UPDATED: Support for Bulk Items (isSerialized, stockQuantity)
    addModel: async (data) => {
        // Ensure default values for new fields
        const payload = {
            ...data,
            isSerialized: data.isSerialized !== false, // Default true
            stockQuantity: Number(data.stockQuantity) || 0
        };
        const res = await api.post('/models', payload);
        return res.data;
    },
    deleteModel: async (id) => {
        const res = await api.delete(`/models/${id}`);
        return res.data;
    },

    // --- SERIALS ---
    getSerials: async () => {
        try {
            const res = await api.get('/serials');
            return res.data;
        } catch (error) { return []; }
    },
    addSerial: async (data) => {
        const payload = {
            ...data,
            modelId: Number(data.modelId),
            landingPrice: Number(data.landingPrice) || 0
        };
        const res = await api.post('/serials', payload);
        return res.data;
    },
    deleteSerial: async (id) => {
        const res = await api.delete(`/serials/${id}`);
        return res.data;
    },

    // --- DISPATCHES ---
    getDispatches: async (includeDeleted = true) => {
        try {
            const res = await api.get(`/dispatches?includeDeleted=${includeDeleted}`);
            return res.data;
        } catch (error) { return []; }
    },

    getDispatchStats: async () => {
        try {
            const res = await api.get('/dispatches/stats');
            return res.data;
        } catch (error) { return null; }
    },
    
    // ✅ UPDATED: Single Dispatch (Support Quantity)
    addDispatch: async (data) => {
        const payload = {
            ...data,
            sellingPrice: Number(data.sellingPrice) || 0,
            quantity: Number(data.quantity) || 1 // Default 1
        };
        const res = await api.post('/dispatches', payload);
        return res.data;
    },

    // ✅ UPDATED: Bulk Dispatch Support
    addBulkDispatch: async (items) => {
        // Ensure quantity is passed in bulk too
        const safeItems = items.map(i => ({
            ...i,
            quantity: Number(i.quantity) || 1
        }));
        const res = await api.post('/dispatches/bulk', { items: safeItems });
        return res.data;
    },
    
    updateDispatch: async (id, updates) => {
        if (id) {
            // Single update
            const res = await api.put(`/dispatches/${id}`, updates);
            return res.data;
        } else {
            // Bulk update
            const res = await api.put('/dispatches', { updates });
            return res.data;
        }
    },

    // ✅ SOFT DELETE
    deleteDispatch: async (ids, reason, cancelledBy) => {
        const res = await api.delete('/dispatches', { 
            data: { 
                ids: Array.isArray(ids) ? ids : [ids], 
                reason, 
                cancelledBy 
            } 
        });
        return res.data;
    },

    // ✅ RESTORE
    restoreDispatch: async (ids) => {
        const res = await api.post('/dispatches/restore', { 
            ids: Array.isArray(ids) ? ids : [ids] 
        });
        return res.data;
    },

    // ✅ PERMANENT DELETE
    permanentDeleteDispatch: async (ids) => {
        const res = await api.delete('/dispatches/permanent', { 
            data: { ids: Array.isArray(ids) ? ids : [ids] } 
        });
        return res.data;
    },

    // --- RETURNS ---
    getReturns: async () => {
        try {
            const res = await api.get('/returns');
            return res.data;
        } catch (error) { return []; }
    },
    addReturn: async (serialValue, condition) => {
        const res = await api.post('/returns', { serialValue, condition });
        return res.data;
    },
    deleteReturn: async (id) => {
        const res = await api.delete(`/returns/${id}`);
        return res.data;
    },

    // ✅ REPORTS
    getReports: async (startDate, endDate) => {
        try {
            const res = await api.get(`/reports?startDate=${startDate}&endDate=${endDate}`);
            return res.data;
        } catch (error) { return null; }
    }
};