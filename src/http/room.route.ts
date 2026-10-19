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

roomRoute.post("/", async (c) => {
  const body = await c.req.json().catch(() => {
    throw new HTTPException(400, { message: "Invalid JSON body" });
  });

  const result = createRoomSchema.safeParse(body);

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
  return c.json(createRoom(result.data), 201);
});

roomRoute.post("/join", async (c) => {
  const body = await c.req.json().catch(() => {
    throw new HTTPException(400, { message: "Invalid JSON body" });
  });
  const result = joinRoomSchema.safeParse(body);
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

  return c.json(joinRoom(result.data));
});

export default roomRoute;
