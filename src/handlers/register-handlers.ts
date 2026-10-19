import type { TypedServerSocket } from "../types/socket.js";
import { handleConnection } from "./connection/handle-connection.js";
import { handleDisconnection } from "./connection/handler-disconnection.js";

export async function registerHandlers(
  socket: TypedServerSocket,
): Promise<void> {
  socket.on("disconnect", () => {
    handleDisconnection(socket);
  });

  await handleConnection(socket);
}
