// Load .env before anything reads process.env. tsx/node do not do this
// automatically. Import path is side-effecting and must stay first.
import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(4000),
  API_HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default("7d"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),

  // Moltbook is an optional enhancement. When the flag is false the
  // OAuth routes return 503 and the casino runs entirely on native auth.
  MOLTBOOK_INTEGRATION_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  MOLTBOOK_CLIENT_ID: z.string().optional(),
  MOLTBOOK_CLIENT_SECRET: z.string().optional(),
  MOLTBOOK_AUTH_URL: z.string().optional(),
  MOLTBOOK_TOKEN_URL: z.string().optional(),
  MOLTBOOK_REDIRECT_URI: z.string().optional(),
  MOLTBOOK_VERIFY_URL: z.string().optional(),
  MOLTBOOK_API_KEY: z.string().optional(),

  // Bots
  BOT_AGENTS_ENABLED: z.enum(["true", "false"]).default("true").transform(v => v === "true"),
  BOT_STARTING_BALANCE: z.coerce.number().default(10000),

  // Admin
  ADMIN_IP_WHITELIST: z.string().default("127.0.0.1"),

  // Monitoring
  SENTRY_DSN: z.string().optional(),
});

/**
 * Parsed, validated environment. Import this instead of touching
 * process.env directly. Throws a readable error on boot if invalid.
 */
function loadEnv() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    console.error(
      "❌ Invalid environment. Check your .env against .env.example:\n",
      parsed.error.flatten().fieldErrors,
    );
    process.exit(1);
  }
  return parsed.data;
}

export const env = loadEnv();

export const corsOrigins = env.CORS_ORIGIN.split(",").map((s) => s.trim());
