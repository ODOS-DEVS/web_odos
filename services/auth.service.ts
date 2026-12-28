import { AUTH_ENDPOINTS, IDENTITY_ENDPOINTS } from "@/libs/api-endpoint";
import type { AuthToken, MessageResponse, UserCreate, UserRead, UserUpdate } from "@/types/api";
import { apiFetch } from "./http";

export const authService = {
  /** The spec omits the body, but the API accepts JSON `{email, password}` (what the mobile app sends). */
  login: (input: { email: string; password: string }) =>
    apiFetch<AuthToken>(AUTH_ENDPOINTS.login, { method: "POST", body: input }),

  signup: (input: UserCreate) => apiFetch<UserRead>(AUTH_ENDPOINTS.signup, { method: "POST", body: input }),

  /** Exchanges a Google `id_token` for an ODOS session. Unauthenticated: no bearer is attached. */
  google: (idToken: string, pictureUrl?: string | null) =>
    apiFetch<AuthToken>(AUTH_ENDPOINTS.google, {
      method: "POST",
      body: { id_token: idToken, picture_url: pictureUrl ?? null },
    }),

  /** Every phone and browser, this one too. Leaving just this one is `libs/ended-sessions`. */
  logoutEverywhere: () => apiFetch<MessageResponse>(AUTH_ENDPOINTS.logoutEverywhere, { method: "POST" }),

  me: () => apiFetch<UserRead>(IDENTITY_ENDPOINTS.me, { revalidate: false }),

  /** The API stores the file and answers with the account. `updateMe` with a null `avatar_url` takes it off. */
  uploadPhoto: (photo: File) => {
    const form = new FormData();
    form.append("photo", photo);
    return apiFetch<UserRead>(IDENTITY_ENDPOINTS.photo, { method: "PUT", body: form });
  },

  updateMe: (input: UserUpdate) => apiFetch<UserRead>(IDENTITY_ENDPOINTS.me, { method: "PATCH", body: input }),

  /**
   * Sends a 6-digit OTP. `link_to_profile` tells the backend this number is meant to become the
   * account's phone, which is what later lets `PATCH /auth/me` accept it.
   */
  sendPhoneCode: (phoneNumber: string, linkToProfile = true) =>
    apiFetch<MessageResponse>(IDENTITY_ENDPOINTS.phoneSendCode, {
      method: "POST",
      body: { phone_number: phoneNumber, link_to_profile: linkToProfile },
    }),

  /** Returns the updated user: on success the backend has set `phone_number` and `phone_verified`. */
  verifyPhone: (phoneNumber: string, code: string, linkToProfile = true) =>
    apiFetch<UserRead>(IDENTITY_ENDPOINTS.phoneVerify, {
      method: "POST",
      body: { phone_number: phoneNumber, code, link_to_profile: linkToProfile },
    }),

  /** Every number this account has proven it controls. */
  async verifiedPhones(): Promise<string[]> {
    const result = await apiFetch<{ phones: string[] }>(IDENTITY_ENDPOINTS.phoneVerified, { revalidate: false });
    return result.phones ?? [];
  },

  /** Verifies and signs in, for an account that cannot log in yet. */
  confirmEmailVerification: (email: string, code: string) =>
    apiFetch<AuthToken>(IDENTITY_ENDPOINTS.confirmEmailVerification, {
      method: "POST",
      body: { email, code },
    }),

  /** Resend for a signed-out account. Answers neutrally whether or not the address is registered. */
  resendEmailVerificationPublic: (email: string) =>
    apiFetch<MessageResponse>(IDENTITY_ENDPOINTS.resendEmailVerificationPublic, {
      method: "POST",
      body: { email },
    }),

  verifyEmail: (code: string) =>
    apiFetch<UserRead>(IDENTITY_ENDPOINTS.verifyEmail, { method: "POST", body: { code } }),

  resendVerificationCode: () => apiFetch<MessageResponse>(IDENTITY_ENDPOINTS.resendVerificationCode, { method: "POST" }),

  /**
   * Step 1 of recovery. Always succeeds from the caller's point of view: the API
   * answers the same way whether or not the address is registered, so this
   * cannot be used to find out who has an ODOS account.
   */
  forgotPassword: (email: string) =>
    apiFetch<MessageResponse>(AUTH_ENDPOINTS.forgotPassword, { method: "POST", body: { email } }),

  /**
   * Step 2. Exchanges the emailed six-digit code for a single-use reset token.
   * The code never reaches the password form — only this token does, so a
   * shoulder-surfed code is useless once it has been spent here.
   */
  verifyResetCode: (email: string, code: string) =>
    apiFetch<{ message: string; reset_token: string }>(AUTH_ENDPOINTS.verifyResetCode, {
      method: "POST",
      body: { email, code },
    }),

  /**
   * Step 3. The API bumps `token_version` on success, which invalidates every
   * existing session for the account — including this browser's, which is why
   * the page sends the user to log in rather than pretending they are still in.
   */
  resetPassword: (email: string, resetToken: string, newPassword: string) =>
    apiFetch<MessageResponse>(AUTH_ENDPOINTS.resetPassword, {
      method: "POST",
      body: { email, reset_token: resetToken, new_password: newPassword },
    }),
};
