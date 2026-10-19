import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { ApplicationError } from "../application/application-error.js";
import { createRoomSchema, joinRoomSchema } from "./schemas/room.schema.js";
import { createRoom, joinRoom, listRooms } from "./services/room.service.js";

const roomRoute = new Hono();

roomRoute.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});

roomRoute.onError((error, c) => {
  if (error instanceof ApplicationError) {
    const status = error.code === "ROOM_NOT_FOUND" ? 404 : 409;
    return c.json(
      { error: { code: error.code, message: error.message } },
      status,
    );
  }
  if (error instanceof HTTPException) {
    return c.json(
      { error: { code: "BAD_REQUEST", message: error.message } },
      400,
    );
  }
  console.error(error);
  return c.json(
    { error: { code: "INTERNAL", message: "Internal server error" } },
    500,
  );
});

roomRoute.get("/", (c) => c.json({ rooms: listRooms() }));

roomRoute.post(
  "/",
  zValidator("json", createRoomSchema, (result, c) => {
    if (!result.success) {
      return c.json(
        {
          error: {
            code: "BAD_REQUEST",
            message: "Invalid request",
            issues: result.error.issues,
          },
        },
        400,
      );
    }
  }),
  (c) => c.json(createRoom(c.req.valid("json")), 201),
);

roomRoute.post(
  "/join",
  zValidator("json", joinRoomSchema, (result, c) => {
    if (!result.success) {
      return c.json(
        {
          error: {
            code: "BAD_REQUEST",
            message: "Invalid request",
            issues: result.error.issues,
          },
        },
        400,
      );
    }
  }),
  (c) => c.json(joinRoom(c.req.valid("json"))),
);

export default roomRoute;
