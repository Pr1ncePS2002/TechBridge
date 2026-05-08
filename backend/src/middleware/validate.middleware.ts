import type { RequestHandler } from 'express';
import type { ZodSchema } from 'zod';

/**
 * Run a Zod schema against the trio (body, query, params) before the
 * controller sees the request. Any failure becomes a ZodError, which the
 * central error middleware shapes into a 400 with field-level details.
 *
 * Usage:
 *   router.post('/foo', validate(fooSchema), controller.create)
 *
 * Schemas should look like:
 *   z.object({ body: z.object({...}), query: z.object({...}).optional() })
 */
export const validate =
  (schema: ZodSchema): RequestHandler =>
  (req, _res, next) => {
    const parsed = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    // overwrite with the parsed (and coerced) values so downstream sees types,
    // not raw strings — e.g. `?limit=10` becomes `limit: 10` if the schema coerces
    if ((parsed as { body?: unknown }).body) req.body = (parsed as { body: unknown }).body;
    if ((parsed as { query?: unknown }).query) {
      req.query = (parsed as { query: Record<string, unknown> }).query as never;
    }
    next();
  };
