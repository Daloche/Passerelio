import { readRequest, respond } from '../../../lib/http.ts';
import { analyse } from '../../../lib/service.ts';

export const POST = (request: Request) =>
  respond(async () => {
    await analyse((await readRequest(request)).pdf);
    return { ok: true };
  });
