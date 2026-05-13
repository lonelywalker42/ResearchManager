import api from './api'

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
}

export const weeklyAPI = {
  listPlans: () => api.get('/weekly/plans'),
  getCurrentPlan: () => api.get('/weekly/plans/current'),
  createPlan: (data) => api.post('/weekly/plans', data),
  copyPlan: (planId) => api.post(`/weekly/plans/${planId}/copy`),
  deletePlan: (planId) => api.delete(`/weekly/plans/${planId}`),
  createTask: (planId, data) => api.post(`/weekly/plans/${planId}/tasks`, data),
  updateTask: (taskId, data) => api.patch(`/weekly/tasks/${taskId}`, data),
  deleteTask: (taskId) => api.delete(`/weekly/tasks/${taskId}`),
}

export const topicAPI = {
  list: (params) => api.get('/topics', { params }),
  get: (id) => api.get(`/topics/${id}`),
  create: (data) => api.post('/topics', data),
  update: (id, data) => api.patch(`/topics/${id}`, data),
  delete: (id) => api.delete(`/topics/${id}`),
}

export const experimentAPI = {
  list: (params) => api.get('/experiments', { params }),
  get: (id) => api.get(`/experiments/${id}`),
  create: (data) => api.post('/experiments', data),
  update: (id, data) => api.patch(`/experiments/${id}`, data),
  delete: (id) => api.delete(`/experiments/${id}`),
  createResult: (expId, data) => api.post(`/experiments/${expId}/results`, data),
  updateResult: (resultId, data) => api.patch(`/experiments/results/${resultId}`, data),
  deleteResult: (resultId) => api.delete(`/experiments/results/${resultId}`),
}

export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
}

export const uploadAPI = {
  image: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post('/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}

export const linkAPI = {
  getForTopic: (topicId) => api.get(`/links/topic/${topicId}`),
  getForExperiment: (expId) => api.get(`/links/experiment/${expId}`),
  create: (data) => api.post('/links', data),
  delete: (linkId) => api.delete(`/links/${linkId}`),
}

export const notificationAPI = {
  list: (unreadOnly) => api.get('/notifications', { params: { unread_only: unreadOnly } }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
  getSettings: () => api.get('/notifications/settings'),
  updateSettings: (data) => api.put('/notifications/settings', data),
}

export const exportAPI = {
  weeklyExcel: (planId) => api.get(`/export/weekly/${planId}/excel`, { responseType: 'blob' }),
  experimentMarkdown: (expId) => api.get(`/export/experiment/${expId}/markdown`, { responseType: 'blob' }),
}
