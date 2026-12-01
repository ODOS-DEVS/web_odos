"use client";

import { useSyncExternalStore } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { clearSession, getSession, setSession, subscribeSession, updateSessionUser } from "@/libs/auth-session";
import { authService } from "@/services/auth.service";
import { queryKeys } from "@/services/queries";
import { forgetPendingPayment } from "@/libs/pending-payment";
import type { UserCreate, UserUpdate } from "@/types/api";

/**
 * Current session (or null). `null` on the server and during hydration, then the stored session, so
 * anything gated on it should also handle the not-yet-known state.
 */
export function useSession() {
  return useSyncExternalStore(subscribeSession, getSession, () => null);
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authService.login,
    onSuccess: ({ access_token, expires_in, user }) => {
      setSession(access_token, expires_in, user);
      queryClient.setQueryData(queryKeys.me, user);
    },
  });
}

/** Signs in with a Google `id_token`, landing the same session a password login would. */
export function useGoogleLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ idToken, pictureUrl }: { idToken: string; pictureUrl?: string | null }) =>
      authService.google(idToken, pictureUrl),
    onSuccess: ({ access_token, expires_in, user }) => {
      setSession(access_token, expires_in, user);
      queryClient.setQueryData(queryKeys.me, user);
    },
  });
}

/** Signup returns the new user without a token, so log in straight away with the same credentials. */
export function useSignup() {
  const login = useLogin();
  return useMutation({
    mutationFn: async (input: UserCreate) => {
      await authService.signup(input);
      return login.mutateAsync({ email: input.email, password: input.password });
    },
  });
}

/* ---------- Password recovery ---------- */

export function useForgotPassword() {
  return useMutation({ mutationFn: (email: string) => authService.forgotPassword(email) });
}

export function useVerifyResetCode() {
  return useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) => authService.verifyResetCode(email, code),
  });
}

/**
 * Finishing a reset ends every session for that account, this one included.
 * Clearing locally keeps the browser honest about that rather than holding a
 * token the API will now refuse.
 */
export function useResetPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ email, resetToken, newPassword }: { email: string; resetToken: string; newPassword: string }) =>
      authService.resetPassword(email, resetToken, newPassword),
    onSuccess: () => {
      clearSession();
      queryClient.clear();
    },
  });
}

/** Saves profile changes. The signed-in user is stored in the session, so it moves with the update. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UserUpdate) => authService.updateMe(input),
    onSuccess: (user) => {
      updateSessionUser(user);
      queryClient.setQueryData(queryKeys.me, user);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        await authService.logout();
      } catch {
        // Logging out locally must always work, even if the server call fails.
      }
    },
    onSettled: () => {
      clearSession();
      // Belongs to the person signing out, and the next user of this browser
      // cannot settle it -- verifying is scoped to whoever owns the payment.
      forgetPendingPayment();
      // Drop every cached private resource (orders, wallet, …) belonging to the previous user.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "catalog" });
    },
  });
}
