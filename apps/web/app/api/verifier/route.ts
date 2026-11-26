import { readRequest, respond } from '../../../lib/http.ts';
import { verify } from '../../../lib/service.ts';

export const POST = (request: Request) =>
  respond(async () => {
    const { pdf, form } = await readRequest(request);
    return verify(pdf, form);
  });
