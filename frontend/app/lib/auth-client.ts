import { adminClient, anonymousClient, inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { useState } from "react";
import { useNavigate } from "react-router";

export const authClient = createAuthClient({
  fetchOptions: { credentials: "include" },
  plugins: [
    adminClient(),
    anonymousClient(),
    inferAdditionalFields({
      user: {
        phone: {
          type: "string",
          required: true,
        },
      },
    }),
  ],
});

export function useSignOut(redirectTo = "/") {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);

  async function signOut(after?: () => void) {
    setPending(true);
    try {
      await authClient.signOut();
    } finally {
      after?.();
      await navigate(redirectTo);
    }
  }

  return { signOut, pending };
}
