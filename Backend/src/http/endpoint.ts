import { NextFunction, Request, RequestHandler, Response } from 'express';
import { AnyZodObject, z } from 'zod';

type Handler<TInput> = (input: TInput, req: Request, res: Response) => unknown | Promise<unknown>;

/**
 * Wraps a controller action: validates `{ params, query, body }` against a zod
 * schema, hands the typed result to the handler, serialises the return value as
 * JSON and forwards any error to the central error handler.
 */
export function endpoint<TSchema extends AnyZodObject>(schema: TSchema, handler: Handler<z.output<TSchema>>): RequestHandler;
export function endpoint(handler: Handler<undefined>): RequestHandler;
export function endpoint(schemaOrHandler: AnyZodObject | Handler<undefined>, maybeHandler?: Handler<unknown>): RequestHandler {
  const schema = typeof schemaOrHandler === 'function' ? undefined : schemaOrHandler;
  const handler = (typeof schemaOrHandler === 'function' ? schemaOrHandler : maybeHandler) as Handler<unknown>;

  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve()
      .then(() => (schema ? schema.parse({ params: req.params, query: req.query, body: req.body }) : undefined))
      .then((input) => handler(input, req, res))
      .then((result) => {
        if (!res.headersSent && result !== undefined) res.json(result);
      })
      .catch(next);
  };
}
