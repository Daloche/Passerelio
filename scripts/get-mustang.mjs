// Télécharge le validateur Factur-X Mustang dans tools/ et vérifie son empreinte.
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

const version = '2.26.0';
const sha1 = '8755fc333032f802ad7dcf3930201edfe64014e2'; // publiée sur Maven Central
const url = `https://github.com/ZUGFeRD/mustangproject/releases/download/core-${version}/Mustang-CLI-${version}.jar`;

const res = await fetch(url);
if (!res.ok) throw new Error(`Téléchargement impossible : HTTP ${res.status}`);
const data = Buffer.from(await res.arrayBuffer());
if (createHash('sha1').update(data).digest('hex') !== sha1) throw new Error('Empreinte inattendue : fichier refusé.');
await mkdir('tools', { recursive: true });
await writeFile('tools/Mustang-CLI.jar', data);
console.log('tools/Mustang-CLI.jar prêt.');
