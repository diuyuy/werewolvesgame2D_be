import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { roomManager } from "../../application/room-manager-instance.js";

const adminRoute = new Hono();
const adminKeySchema = z.object({ adminKey: z.string().min(1) });

adminRoute.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});

adminRoute.onError((error, c) => {
  if (error instanceof HTTPException && error.status === 400) {
    return c.json(
      { error: { code: "BAD_REQUEST", message: "Invalid request" } },
      400,
    );
  }
  console.error(error);
  return c.json(
    { error: { code: "INTERNAL", message: "Internal server error" } },
    500,
  );
});

adminRoute.delete(
  "/rooms",
  zValidator("json", adminKeySchema, (result, c) => {
    if (!result.success) {
      return c.json(
        { error: { code: "BAD_REQUEST", message: "Invalid request" } },
        400,
      );
    }
  }),
  (c) => {
    const adminKey = process.env.ADMIN_KEY;

    if (!adminKey) {
      return c.json(
        {
          error: {
            code: "ADMIN_UNAVAILABLE",
            message: "Admin API is not configured",
          },
        },
        503,
      );
    }

    if (c.req.valid("json").adminKey !== adminKey) {
      return c.json(
        { error: { code: "UNAUTHORIZED", message: "Invalid admin key" } },
        401,
      );
    }

    return c.json({ deletedCount: roomManager.removeAll() });
  },
);

export default adminRoute;
