import { readRequest, respond } from '../../../lib/http.ts';
import { generate } from '../../../lib/service.ts';

export const POST = (request: Request) =>
  respond(async () => {
    const { pdf, form, confirmed } = await readRequest(request);
    return { file: Buffer.from(await generate(pdf, form, confirmed)).toString('base64') };
  });
