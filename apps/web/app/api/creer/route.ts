import { readRequest, respond } from '../../../lib/http.ts';
import { create } from '../../../lib/service.ts';

export const POST = (request: Request) =>
  respond(async () => {
    const { form } = await readRequest(request, false);
    const result = await create(form);
    return { ...result, pdf: result.pdf && Buffer.from(result.pdf).toString('base64') };
  });
