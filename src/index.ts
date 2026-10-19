import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { Server } from "socket.io";
import { roomManager } from "./application/room-manager-instance.js";
import { SocketGateway } from "./application/socket-gateway.js";
import { registerHandlers } from "./handlers/register-handlers.js";
import adminRoute from "./http/admin/admin.route.js";
import roomRoute from "./http/room.route.js";
import { socketAuthMiddleware } from "./middleware/socket.middleware.js";
import type { TypedServer } from "./types/socket.js";

const app = new Hono();

app.use(logger());
app.use("*", (c, next) => {
  const middleware = cors({
    origin: process.env.CORS_ORIGIN?.split(",") ?? [],
    maxAge: 86400, // 24 * 3600
    credentials: true,
  });

  return middleware(c, next);
});

app.route("/rooms", roomRoute);
app.route("/admin", adminRoute);

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

const httpServer = serve(
  {
    fetch: app.fetch,
    port: 3000,
  },
  (info) => {
    console.log(`Server is running on http://localhost:${info.port}`);
  },
);

const io: TypedServer = new Server(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN?.split(",") ?? [],
    maxAge: 86400,
    credentials: true,
  },
});

new SocketGateway(io, roomManager);

io.use(socketAuthMiddleware);

io.on("connect", async (socket) => {
  await registerHandlers(socket);
});
