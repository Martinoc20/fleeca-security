import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { and, eq } from "drizzle-orm";
import { db } from "@/models/db";
import * as schema from "@/models/schema";

export const USERNAME_PATTERN = /^[a-z0-9_.]{2,32}$/;

/** Email interno sintético: Better Auth lo exige, pero nunca se usa para iniciar sesión. */
export function internalEmailFor(usernameValue: string) {
  return `${usernameValue}@cuentas.fleeca.internal`;
}

const bootstrapUsername = process.env.BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase() || null;

export const auth = betterAuth({
  appName: "Fleeca Security",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      rateLimit: schema.rateLimit,
    },
  }),
  emailAndPassword: {
    // Necesario para el plugin de usuario; el acceso por email está deshabilitado en disabledPaths.
    enabled: true,
    autoSignIn: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  user: {
    additionalFields: {
      accountStatus: { type: "string", required: false, defaultValue: "pendiente", input: false },
      isSuperAdmin: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 días
    updateAge: 60 * 60 * 24, // renovación diaria
    // Sin cookieCache: los cambios de estado (suspensión) se aplican en la siguiente petición.
  },
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/username": { window: 60, max: 8 },
      "/change-password": { window: 60, max: 5 },
    },
  },
  // Inicio de sesión exclusivamente con usuario + contraseña.
  // El registro se hace mediante /api/registro (validación propia + estado Pendiente).
  disabledPaths: [
    "/sign-in/email",
    "/sign-up/email",
    "/update-user",
    "/change-email",
    "/delete-user",
    "/request-password-reset",
    "/reset-password",
    "/send-verification-email",
    "/verify-email",
    "/sign-in/social",
    "/link-social",
  ],
  databaseHooks: {
    user: {
      create: {
        before: async (data) => {
          const uname = typeof data.username === "string" ? data.username.toLowerCase() : null;
          if (bootstrapUsername && uname === bootstrapUsername) {
            // Administrador inicial: solo si aún no existe ningún superadministrador.
            const existing = await db
              .select({ id: schema.user.id })
              .from(schema.user)
              .where(and(eq(schema.user.isSuperAdmin, true)))
              .limit(1);
            if (existing.length === 0) {
              return { data: { ...data, accountStatus: "aprobada", isSuperAdmin: true } };
            }
          }
          return { data: { ...data, accountStatus: "pendiente", isSuperAdmin: false } };
        },
      },
    },
  },
  plugins: [
    username({
      minUsernameLength: 2,
      maxUsernameLength: 32,
      usernameValidator: (value) => /^[a-zA-Z0-9_.]+$/.test(value),
    }),
    nextCookies(),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
