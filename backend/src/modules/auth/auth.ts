import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { admin, anonymous } from "better-auth/plugins";
import { AUTH_EVENTS, emitter } from "../../common/events/emitter";
import "../../common/events/auth.consumer";
import { db } from "../../config/database";
import { env } from "../../config/env";
import { anonymousAccountLinker } from "./anonymous-account-linker";
import { normalizeResetPasswordLink } from "./reset-password-link";
import {
  account,
  accountRelations,
  session,
  sessionRelations,
  user,
  userRelations,
  verification,
} from "./auth.model";

/** Set by the API from `req.ip` (see app.ts); clients cannot spoof it. */
export const CLIENT_IP_HEADER = "x-ox-client-ip";

function createAuth() {
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: [env.CLIENT_ORIGIN, env.BETTER_AUTH_URL],
    advanced: {
      database: {
        generateId: "uuid",
      },
      ipAddress: {
        ipAddressHeaders: [CLIENT_IP_HEADER],
      },
    },
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user,
        session,
        account,
        verification,
        userRelations,
        sessionRelations,
        accountRelations,
      },
      schemaName: "shop_schema",
    }),
    user: {
      additionalFields: {
        phone: {
          type: "string",
          required: true,
          input: true,
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      resetPasswordTokenExpiresIn: 60 * 15,
      sendResetPassword: async ({ user: resetUser, url }) => {
        emitter.emit(AUTH_EVENTS.RESET_PASSWORD_REQUESTED, {
          to: resetUser.email,
          firstName: resetUser.name.trim().split(/\s+/)[0] || resetUser.name,
          resetLink: normalizeResetPasswordLink(url, env.CLIENT_ORIGIN),
          expiryMinutes: 15,
        });
      },
    },
    plugins: [
      admin(),
      anonymous({
        generateName: () => "Guest",
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          await anonymousAccountLinker.linkAnonymousAccount({
            anonymousUserId: anonymousUser.user.id,
            newUserId: newUser.user.id,
            newUserRole:
              typeof newUser.user.role === "string" ? newUser.user.role : null,
          });
        },
      }),
    ],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  instance ??= createAuth();
  return instance;
}

export type Session = ReturnType<typeof getAuth>["$Infer"]["Session"];
