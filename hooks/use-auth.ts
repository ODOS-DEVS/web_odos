"use client";

import { useRef, useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { clearSession, getAccessToken, getSession, setSession, subscribeSession, updateSessionUser } from "@/libs/auth-session";
import { endSession } from "@/libs/ended-sessions";
import { accountService } from "@/services/account.service";
import { authService } from "@/services/auth.service";
import { ApiError } from "@/services/http";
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

/**
 * Creates the account and stops there.
 *
 * It used to log straight in with the same credentials, which no longer works
 * and should not: the API refuses an unverified account, and the whole point
 * of verification is that signing up is not yet being signed in. The caller
 * sends them to the verification page.
 */
export function useSignup() {
  return useMutation({ mutationFn: (input: UserCreate) => authService.signup(input) });
}

/** Verifies the emailed code and lands the session it returns. */
export function useConfirmEmailVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) =>
      authService.confirmEmailVerification(email, code),
    onSuccess: ({ access_token, expires_in, user }) => {
      setSession(access_token, expires_in, user);
      queryClient.setQueryData(queryKeys.me, user);
    },
  });
}

export function useResendEmailVerification() {
  return useMutation({ mutationFn: (email: string) => authService.resendEmailVerificationPublic(email) });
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

/** Null takes the photo off. */
export function useProfilePhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (photo: File | null) => (photo ? authService.uploadPhoto(photo) : authService.updateMe({ avatar_url: null })),
    onSuccess: (user) => {
      updateSessionUser(user);
      queryClient.setQueryData(queryKeys.me, user);
    },
  });
}

/** What the last person leaves behind in this browser. */
function useForgetSession() {
  const queryClient = useQueryClient();
  return () => {
    clearSession();
    // Belongs to the person signing out, and the next user of this browser
    // cannot settle it -- verifying is scoped to whoever owns the payment.
    forgetPendingPayment();
    // Drop every cached private resource (orders, wallet, …) belonging to the previous user.
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "catalog" });
  };
}

/** Logs this browser out now. The server is told on the side, and until it has answered. */
export function useLogout() {
  const forget = useForgetSession();
  return () => {
    const token = getAccessToken();
    if (token) endSession(token);
    forget();
  };
}

/** Ends every sign-in on the account. Needs the server, so it can fail, and then nothing changes. */
export function useLogoutEverywhere() {
  const forget = useForgetSession();
  return useMutation({ mutationFn: authService.logoutEverywhere, onSuccess: forget });
}

/** What has to be settled before this account can be deleted. Asked afresh each time. */
export function useDeletionCheck(enabled: boolean) {
  return useQuery({ queryKey: ["account", "deletion-check"], queryFn: accountService.deletionCheck, enabled, staleTime: 0, gcTime: 0 });
}

/** Deletes the account and forgets it here. */
export function useDeleteAccount() {
  const forget = useForgetSession();
  const unanswered = useRef(false);
  return useMutation({
    mutationFn: async (password: string | null) => {
      try {
        await accountService.deleteAccount(password);
      } catch (error) {
        const status = error instanceof ApiError ? error.status : null;
        // A try that got no answer may still have gone through: the API then turns the account away.
        if (status === 403 && unanswered.current) return;
        if (status === 0) unanswered.current = true;
        throw error;
      }
    },
    onSuccess: forget,
  });
}
