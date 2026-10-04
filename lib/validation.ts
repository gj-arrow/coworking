// Body schemas for the auth routes (zod), shared with later tasks.
import { z } from "zod";

// Role admin cannot be created via API; only via the demo seed.
export const registerSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
  name: z.string().min(1),
  role: z.enum(["guest", "partner"]).default("guest"),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string(),
});

// Body of POST /api/subscriptions (Task 5).
export const subscribeSchema = z.object({
  planCode: z.enum(["daypass", "nomad", "unlimited"]),
});

// Body of POST /api/venues/:id/checkin (Task 7): 6-digit printed code.
export const checkinSchema = z.object({
  code: z.string().length(6),
});
