import { ApplicationError } from "../../application/application-error.js";
import { toPublicGameState } from "../../application/game-state.js";
import type {
  AckCallback,
  DayVotePayload,
  MayorVotePayload,
  NightWolfProposePayload,
  NightWolfVotePayload,
  TypedServerSocket,
} from "../../types/socket.js";
import {
  emitPrivate,
  requirePayload,
  runGameHandler,
  submitCommand,
} from "./common.js";

export function handleMayorVote(
  socket: TypedServerSocket,
  payload: MayorVotePayload,
  ack: AckCallback,
): void {
  runGameHandler(socket, "mayor:vote", ack, (room) => {
    requirePayload(payload);
    if (typeof payload.targetId !== "string")
      throw new ApplicationError("BAD_REQUEST", "Invalid targetId");

    const result = submitCommand<void>(room, "MAYOR_ELECTION", {
      type: "mayor:vote",
      playerId: socket.data.playerId,
      targetId: payload.targetId,
    });

    if (result.ok) {
      const votes = { ...room.state.mayorElection?.votes };
      socket.nsp
        .to(room.state.roomId)
        .emit("mayor:voteProgress", { votedIds: Object.keys(votes), votes });

      emitPrivate(socket, room, socket.data.playerId);
    }

    ack(result);
  });
}

export function handleWolfVote(
  socket: TypedServerSocket,
  payload: NightWolfVotePayload,
  ack: AckCallback,
): void {
  handleWolfSelection(socket, payload, ack, "night:wolfVote");
}

export function handleWolfPropose(
  socket: TypedServerSocket,
  payload: NightWolfProposePayload,
  ack: AckCallback,
): void {
  handleWolfSelection(socket, payload, ack, "night:wolfPropose");
}

function handleWolfSelection(
  socket: TypedServerSocket,
  payload: NightWolfVotePayload | NightWolfProposePayload,
  ack: AckCallback,
  type: "night:wolfVote" | "night:wolfPropose",
): void {
  runGameHandler(socket, type, ack, (room) => {
    requirePayload(payload);
    if (typeof payload.targetId !== "string")
      throw new ApplicationError("BAD_REQUEST", "Invalid targetId");
    const result = submitCommand<void>(room, "WOLF_VOTE", {
      type,
      playerId: socket.data.playerId,
      targetId: payload.targetId,
    });

    if (result.ok) {
      for (const player of Object.values(room.players)) {
        if (player.team === "WEREWOLF" || player.role === "WHITE_WOLF")
          emitPrivate(socket, room, player.id);
      }
    }
    ack(result);
  });
}

export function handleDayVote(
  socket: TypedServerSocket,
  payload: DayVotePayload,
  ack: AckCallback,
): void {
  runGameHandler(socket, "day:vote", ack, (room) => {
    requirePayload(payload);
    if (typeof payload.choice !== "string")
      throw new ApplicationError("BAD_REQUEST", "Invalid vote choice");

    const result = submitCommand<void>(room, "DAY", {
      type: "day:vote",
      playerId: socket.data.playerId,
      choice: payload.choice,
    });

    if (result.ok) {
      const progress = toPublicGameState(room.state).dayVote;
      if (progress)
        socket.nsp.to(room.state.roomId).emit("day:voteProgress", progress);
      emitPrivate(socket, room, socket.data.playerId);
    }

    ack(result);
  });
}
