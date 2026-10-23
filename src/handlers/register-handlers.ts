import type { TypedServerSocket } from "../types/socket.js";
import { handleConnection } from "./connection/handle-connection.js";
import { handleDisconnection } from "./connection/handler-disconnection.js";
import { handleDictatorAim, handleHunterAim } from "./games/handle-aim.js";
import {
  handleDictatorShoot,
  handleHunterShoot,
} from "./games/handle-shoot.js";
import { handleMayorNominate } from "./games/handle-mayor-succession.js";
import { handleStart } from "./games/handle-start.js";
import { handleSubmitAction } from "./games/handle-submit-action.js";
import { handleSync } from "./games/handle-sync.js";
import {
  handleDayVote,
  handleMayorVote,
  handleWolfPropose,
  handleWolfVote,
} from "./games/handle-votes.js";
import { handleClose } from "./room/handle-close.js";
import { handleKick } from "./room/handle-kick.js";
import { handleLeave } from "./room/handle-leave.js";
import { handleSetColor, handleSetNickname, handleSetReady } from "./room/handle-player-settings.js";
import { handleReturnToLobby } from "./room/handle-return-to-lobby.js";
import { handleUpdateSettings } from "./room/handle-update-settings.js";

export async function registerHandlers(
  socket: TypedServerSocket,
): Promise<void> {
  socket.on("disconnect", () => {
    handleDisconnection(socket);
  });

  await handleConnection(socket);

  socket.on("game:start", (ack) => handleStart(socket, ack));
  socket.on("game:sync", (ack) => handleSync(socket, ack));
  socket.on("mayor:vote", (payload, ack) =>
    handleMayorVote(socket, payload, ack),
  );
  socket.on("mayor:nominate", (payload, ack) =>
    handleMayorNominate(socket, payload, ack),
  );
  socket.on("night:wolfVote", (payload, ack) =>
    handleWolfVote(socket, payload, ack),
  );
  socket.on("night:wolfPropose", (payload, ack) =>
    handleWolfPropose(socket, payload, ack),
  );
  socket.on("night:submitAction", (payload, ack) =>
    handleSubmitAction(socket, payload, ack),
  );
  socket.on("day:vote", (payload, ack) => handleDayVote(socket, payload, ack));
  socket.on("hunter:aim", (payload, ack) =>
    handleHunterAim(socket, payload, ack),
  );
  socket.on("dictator:aim", (payload, ack) =>
    handleDictatorAim(socket, payload, ack),
  );
  socket.on("hunter:shoot", (payload, ack) =>
    handleHunterShoot(socket, payload, ack),
  );
  socket.on("dictator:shoot", (payload, ack) =>
    handleDictatorShoot(socket, payload, ack),
  );

  socket.on("room:setReady", (payload, ack) => handleSetReady(socket, payload, ack));
  socket.on("room:setNickname", (payload, ack) => handleSetNickname(socket, payload, ack));
  socket.on("room:setColor", (payload, ack) => handleSetColor(socket, payload, ack));
  socket.on("room:leave", (ack) => handleLeave(socket, ack));
  socket.on("room:close", (ack) => handleClose(socket, ack));
  socket.on("room:kick", (payload, ack) => handleKick(socket, payload, ack));
  socket.on("room:updateSettings", (payload, ack) =>
    handleUpdateSettings(socket, payload, ack),
  );
  socket.on("room:returnToLobby", (ack) => handleReturnToLobby(socket, ack));
}
