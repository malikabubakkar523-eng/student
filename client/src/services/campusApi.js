import { API_BASE, apiRequest, setAuthToken } from "./api";
const campusApi = {
  login: async (email, password) => {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    if (data?.token && !data?.requiresTwoFactor) {
      setAuthToken(data.token);
    }
    return data;
  },
  verifyTwoFactorLogin: async (challengeToken, pin) => {
    const data = await apiRequest("/auth/2fa/verify-login", {
      method: "POST",
      body: JSON.stringify({ challengeToken, pin })
    });
    if (data?.token) {
      setAuthToken(data.token);
    }
    return data;
  },
  loginWithTwoFactorPin: async (email, pin) => {
    const data = await apiRequest("/auth/2fa/login", {
      method: "POST",
      body: JSON.stringify({ email, pin })
    });
    setAuthToken(data.token);
    return data;
  },
  resetPasswordWithTwoFactorPin: (email, pin, newPassword) => apiRequest("/auth/2fa/reset-password", {
    method: "POST",
    body: JSON.stringify({ email, pin, newPassword })
  }),
  adminLogin: async (email, password) => {
    const data = await apiRequest("/auth/admin-login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    if (data?.token && !data?.requiresTwoFactor) {
      setAuthToken(data.token);
    }
    return data;
  },
  logout: () => apiRequest("/auth/logout", { method: "POST" }),
  getMe: () => apiRequest("/auth/me"),
  getSessions: () => apiRequest("/auth/sessions"),
  revokeSession: (sid) => apiRequest(`/auth/sessions/${encodeURIComponent(sid)}`, {
    method: "DELETE"
  }),
  revokeOtherSessions: () => apiRequest("/auth/sessions/revoke-others", {
    method: "POST"
  }),
  setupTwoFactorPin: (payload) => apiRequest("/auth/2fa/setup", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  disableTwoFactorPin: (payload) => apiRequest("/auth/2fa/disable", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  changePassword: (currentPassword, newPassword) => apiRequest("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword })
  }),
  adminResetPassword: (email, newPassword) => apiRequest("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ email, newPassword })
  }),
  forgotPassword: (email) => apiRequest("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email })
  }),
  confirmPasswordReset: (email, code, newPassword) => apiRequest("/auth/confirm-reset", {
    method: "POST",
    body: JSON.stringify({ email, code, newPassword })
  }),
  provisionUser: (payload) => apiRequest("/auth/provision-user", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  getPublicPortal: () => apiRequest("/portal/public"),
  getBootstrap: () => apiRequest("/portal/bootstrap"),
  getSyncState: () => apiRequest("/portal/sync-state"),
  getEventStreamUrl: (token) => `${API_BASE}/portal/events?token=${encodeURIComponent(token || "")}`,
  submitPublicForm: (formId, payload) => apiRequest(`/portal/forms/${encodeURIComponent(formId)}/submit`, {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  restoreBackup: (payload) => apiRequest("/portal/restore", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  upsert: (resource, item) => apiRequest(`/${resource}/${encodeURIComponent(item.id)}`, {
    method: "PUT",
    body: JSON.stringify(item)
  }),
  remove: (resource, id) => apiRequest(`/${resource}/${encodeURIComponent(id)}`, {
    method: "DELETE"
  }),
  saveSettings: (settings) => apiRequest("/settings", {
    method: "PUT",
    body: JSON.stringify(settings)
  }),
  bulkMarkAttendance: (records) => apiRequest("/attendance/bulk", {
    method: "POST",
    body: JSON.stringify({ records })
  })
};
export {
  campusApi
};
