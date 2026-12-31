import { apiRequest } from "./apiClient";

export async function loginAdmin({ email, password }) {
  return apiRequest("/api/admin352/auth/login", {
    method: "POST",
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });
}

export async function logoutAdmin() {
  return apiRequest("/api/admin352/auth/logout", {
    method: "POST",
    credentials: "include",
  });
}

export async function getAdminMe() {
  return apiRequest("/api/admin352/auth/me", {
    method: "GET",
    credentials: "include",
  });
}

export async function requestPasswordResetOtp({ email }) {
  return apiRequest("/api/admin352/auth/forgot-password", {
    method: "POST",
    credentials: "include",
    body: JSON.stringify({ email }),
  });
}

export async function resetAdminPassword({ email, otp, newPassword }) {
  return apiRequest("/api/admin352/auth/reset-password", {
    method: "POST",
    credentials: "include",
    body: JSON.stringify({ email, otp, newPassword }),
  });
}
