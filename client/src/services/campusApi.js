import { API_BASE, apiRequest, getAuthToken, setAuthToken } from "./api";
import { consumeSseChunk } from "../utils/assistantChatLogic";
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
  }),
  streamAssistantChat: async ({
    messages,
    focusedAssignmentId = "",
    previewStudentId = "",
    signal,
    onEvent
  }) => {
    const token = getAuthToken();
    const headers = {
      "Content-Type": "application/json"
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(`${API_BASE}/assistant/chat`, {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify({
        messages,
        focusedAssignmentId: focusedAssignmentId || void 0,
        previewStudentId: previewStudentId || void 0
      })
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ ok: false, error: `Request failed (${res.status})` }));
      const err = new Error(body?.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = body?.code || "";
      throw err;
    }
    if (!res.body) {
      throw new Error("Streaming response is unavailable in this browser.");
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let carry = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunkText = decoder.decode(value, { stream: true });
      const { events, remainder } = consumeSseChunk(carry, chunkText);
      carry = remainder;
      for (const evt of events) {
        onEvent?.(evt);
      }
    }
    if (carry.trim()) {
      const { events } = consumeSseChunk(carry, "\n\n");
      for (const evt of events) {
        onEvent?.(evt);
      }
    }
  }
};
export {
  campusApi
};
