// JSON response helpers (task T009).

export function ok(data: unknown): Response {
  return Response.json(data, { status: 200 });
}

function error(status: number, code: string, message: string): Response {
  return Response.json({ error: code, message }, { status });
}

export function badRequest(message: string, code = 'bad_request'): Response {
  return error(400, code, message);
}

export function notFound(message: string): Response {
  return error(404, 'not_found', message);
}

export function serverError(message = 'Internal server error'): Response {
  return error(500, 'internal_error', message);
}
