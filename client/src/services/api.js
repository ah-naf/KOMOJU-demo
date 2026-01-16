import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Auth API
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  getCurrentUser: () => api.get('/auth/me')
};

// Dashboard API
export const dashboardAPI = {
  getDashboard: () => api.get('/dashboard'),
  getCustomer: () => api.get('/dashboard/customer'),
  saveCustomer: (data) => api.post('/dashboard/customer', data)
};

// Payment API
export const paymentAPI = {
  createPayment: (data) => api.post('/payment/create', data),
  getPaymentStatus: (sessionId) => api.get(`/payment/status/${sessionId}`),
  getPaymentDetail: (id) => api.get(`/payment/${id}`),
  retryPayment: (sessionId) => api.post(`/payment/${sessionId}/retry`),
  cancelPayment: (sessionId) => api.post(`/payment/${sessionId}/cancel`),
  refundPayment: (sessionId, amount) => api.post(`/payment/${sessionId}/refund`, amount ? { amount } : {})
};

export default api;
