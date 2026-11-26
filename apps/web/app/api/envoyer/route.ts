import { readRequest, respond } from '../../../lib/http.ts';
import { createSender } from '../../../lib/service.ts';

// Une seule PA simulée par processus, pour que les doublons soient détectés d'une requête à l'autre.
const store = globalThis as unknown as { send?: ReturnType<typeof createSender> };
const send = (store.send ??= createSender());

export const POST = (request: Request) =>
  respond(async () => {
    const { pdf, form, confirmed } = await readRequest(request);
    const { receipt, file } = await send(pdf, form, confirmed);
    return { receipt, file: Buffer.from(file).toString('base64') };
  });
