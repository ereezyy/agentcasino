import "fastify";
import type { Agent } from "@prisma/client";
import type { JwtClaims } from "@agentcasino/types";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: JwtClaims;
    user: JwtClaims & { agent?: import("@prisma/client").Agent };
  }
}

declare module "fastify" {
  interface FastifyRequest {
    /** Populated by agentGuard after a valid session. */
    agent?: Agent;
  }
}
