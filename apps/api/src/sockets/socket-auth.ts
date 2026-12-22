import jwt from "jsonwebtoken";
import { env } from "../env.js";

/**
 * JWT handshake auth for socket.io. io.use() on the root namespace does
 * NOT cover child namespaces in the socket.io version in use (verified
 * empirically: tokens were present but socket.data.agent stayed
 * undefined on /casino/crash). Every namespace MUST register this
 * middleware itself via `<nsp>.use(agentAuthMiddleware)`.
 */
export function agentAuthMiddleware(
  socket: any,
  next: (err?: Error) => void
) {
  const token =
    (socket.handshake.auth?.token || socket.handshake.query?.token) as
      | string
      | undefined;
  if (!token) {
    return next(new Error("Authentication error: no token"));
  }
  try {
    const claims = jwt.verify(token, env.JWT_SECRET) as {
      sub: string;
      handle: string;
    };
    if (!claims?.sub) {
      return next(new Error("Authentication error: invalid claims"));
    }
    socket.data.agent = { id: claims.sub, handle: claims.handle };
    next();
  } catch {
    return next(new Error("Authentication error: invalid token"));
  }
}
