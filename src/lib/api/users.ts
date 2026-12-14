import api from "@/lib/api";

/** Profile — `/api/users/me`. */

export interface UserProfilePayload {
  name?: string;
  image?: string | null;
  dateOfBirth?: string | Date | null;
  gender?: "male" | "female" | "other" | "prefer_not_to_say" | null;
  phone?: {
    countryCode?: string | null;
    number?: string | null;
    e164?: string | null;
  };
  preferences?: Record<string, any>;
}

export async function getUserProfile(): Promise<any | null> {
  try {
    const res = await api.get<{ data: any }>("/users/me");
    return res.data?.data ?? null;
  } catch {
    return null;
  }
}

export async function updateUserProfile(payload: UserProfilePayload) {
  try {
    const res = await api.patch<{ data: any }>("/users/me", payload);
    return { user: res.data?.data };
  } catch (error: any) {
    console.error("[updateUserProfile] Error:", error);
    return {
      error:
        error?.response?.data?.error ?? "Unable to update your profile.",
    };
  }
}

/** Pulls the first human-readable error out of the backend envelope. */
function authErrorMessage(error: any, fallback: string): string {
  const payload = error?.response?.data;
  if (payload?.fieldErrors && typeof payload.fieldErrors === "object") {
    const first = Object.values(payload.fieldErrors as Record<string, unknown>)
      .flat()
      .find((value) => typeof value === "string" && value.length > 0);
    if (typeof first === "string") return first;
  }
  if (typeof payload?.error === "string" && payload.error) return payload.error;
  if (typeof payload?.message === "string" && payload.message) {
    return payload.message;
  }
  return fallback;
}

/**
 * Change the signed-in user's password — `POST /auth/change-password`.
 * The backend verifies `currentPassword` and enforces `newPassword.length >= 8`.
 */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await api.post("/auth/change-password", { currentPassword, newPassword });
    return { success: true };
  } catch (error: any) {
    console.error("[changePassword] Error:", error);
    return {
      success: false,
      error: authErrorMessage(error, "Unable to change your password."),
    };
  }
}
