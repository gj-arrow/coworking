import { NextResponse } from "next/server.js";
import type { NextRequest } from "next/server.js";
import { type ZodType } from "zod";

// ApiError carries the HTTP status and a stable machine-readable code; routes
// only throw it and delegate rendering to jsonErr. `fields` optionally lists
// offending body fields (used by readJson for 400 responses).
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: string[];

  constructor(status: number, code: string, fields?: string[]) {
    super(code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function jsonOk(data: unknown) {
  return NextResponse.json(data);
}

export function jsonErr(e: unknown) {
  if (e instanceof ApiError) {
    return NextResponse.json(
      e.fields?.length ? { error: e.code, fields: e.fields } : { error: e.code },
      { status: e.status },
    );
  }
  console.error(e);
  return NextResponse.json({ error: "internal_error" }, { status: 500 });
}

// Parses the JSON body and validates it against a zod schema; throws
// ApiError(400, "bad_request") with the list of offending fields.
export async function readJson<T>(req: NextRequest, schema: ZodType<T>) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "bad_request");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => i.path.map(String).join(".") || "body"))];
    throw new ApiError(400, "bad_request", fields);
  }
  return parsed.data;
}
