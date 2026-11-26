// Intègre le XML au PDF d'origine et ajoute les éléments PDF/A-3 requis par Factur-X.
// Limite : un PDF d'origine non conforme sur d'autres points (transparence, scripts…)
// n'est pas réparé ; seul un validateur externe le détecte.
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { AFRelationship, PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFString } from 'pdf-lib';
import type { Invoice } from '@passerelio/core';
import { compareWithText, extractText } from './read.ts';
import { buildXml } from './xml.ts';

export { amountsIn, compareWithText, extractText } from './read.ts';
export { frenchAmount, renderPdf } from './render.ts';

export { buildXml, GUIDELINE } from './xml.ts';

export class PdfRefused extends Error {}

const name = (value: string) => PDFName.of(value);

/** Noms des polices référencées mais non incorporées : PDF/A les interdit. */
function missingFonts(doc: PDFDocument): string[] {
  const missing = new Set<string>();
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFDict) || object.get(name('Type')) !== name('Font')) continue;
    const subtype = object.get(name('Subtype'));
    // Type0 délègue à ses polices descendantes, examinées à leur tour ; Type3 est dessinée dans le PDF.
    if (subtype === name('Type0') || subtype === name('Type3')) continue;
    const descriptor = object.lookupMaybe(name('FontDescriptor'), PDFDict);
    const embedded = ['FontFile', 'FontFile2', 'FontFile3'].some((key) => descriptor?.has(name(key)));
    if (!embedded) missing.add(String(object.get(name('BaseFont')) ?? '/inconnue').slice(1));
  }
  return [...missing];
}

const xmlText = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function xmp(title: string, date: string): string {
  const property = (n: string, description: string) =>
    `<rdf:li rdf:parseType="Resource"><pdfaProperty:name>${n}</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>${description}</pdfaProperty:description></rdf:li>`;
  return `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#">
<pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance>
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlText(title)}</rdf:li></rdf:Alt></dc:title>
<pdf:Producer>Passerelio</pdf:Producer>
<xmp:CreateDate>${date}</xmp:CreateDate><xmp:ModifyDate>${date}</xmp:ModifyDate>
<fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>factur-x.xml</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel>
</rdf:Description>
<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
<pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource">
<pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema>
<pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI>
<pdfaSchema:prefix>fx</pdfaSchema:prefix>
<pdfaSchema:property><rdf:Seq>${property('DocumentFileName', 'Name of the embedded XML file')}${property('DocumentType', 'INVOICE')}${property('Version', 'Version of the Factur-X XML schema')}${property('ConformanceLevel', 'Conformance level of the XML data')}</rdf:Seq></pdfaSchema:property>
</rdf:li></rdf:Bag></pdfaExtension:schemas>
</rdf:Description>
</rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

async function openPdf(sourcePdf: Uint8Array): Promise<{ doc: PDFDocument; content: string }> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(sourcePdf, { updateMetadata: false });
  } catch {
    throw new PdfRefused('PDF illisible ou protégé par un mot de passe. Exportez-le de nouveau, sans protection.');
  }
  const fonts = missingFonts(doc);
  if (fonts.length)
    throw new PdfRefused(`Polices non incorporées (${fonts.join(', ')}). Réexportez la facture au format PDF/A. `
      + 'Word : Enregistrer sous > PDF > Options > « Compatible PDF/A ». LibreOffice : Exporter au format PDF > « Archive PDF/A ». '
      + 'Autre logiciel : demandez à son éditeur.');
  if (doc.catalog.has(name('AF')))
    throw new PdfRefused('Ce PDF contient déjà un fichier joint de facture. Déposez la version sans pièce jointe.');

  const content = await extractText(sourcePdf);
  if (!content.trim())
    throw new PdfRefused("Ce PDF ne contient pas de texte (scan ou photo). Déposez le PDF produit directement par votre logiciel.");
  return { doc, content };
}

/** Vérifie qu'un PDF peut être converti et rend son texte. Lève PdfRefused sinon. */
export async function inspectPdf(sourcePdf: Uint8Array): Promise<string> {
  return (await openPdf(sourcePdf)).content;
}

export async function buildFacturX(sourcePdf: Uint8Array, invoice: Invoice, now = new Date()): Promise<Uint8Array> {
  const { doc, content } = await openPdf(sourcePdf);
  const problems = compareWithText(content, invoice);
  if (problems.length)
    throw new PdfRefused(`Le PDF ne correspond pas aux données : ${problems.join(' ; ')}. Corrigez la saisie ou déposez le bon fichier.`);

  const stamp = new Date(Math.floor(now.getTime() / 1000) * 1000);
  await doc.attach(Buffer.from(buildXml(invoice), 'utf8'), 'factur-x.xml', {
    mimeType: 'text/xml',
    description: 'Factur-X',
    creationDate: stamp,
    modificationDate: stamp,
    afRelationship: AFRelationship.Alternative,
  });

  const { context } = doc;
  const title = `Facture ${invoice.number}`;

  // Les informations du document doivent concorder avec les métadonnées XMP.
  const info = context.obj({});
  context.trailerInfo.Info = context.register(info);
  doc.setTitle(title);
  doc.setProducer('Passerelio');
  doc.setCreationDate(stamp);
  doc.setModificationDate(stamp);

  const metadata = context.stream(Buffer.from(xmp(title, stamp.toISOString().replace('.000Z', 'Z')), 'utf8'), {
    Type: 'Metadata', Subtype: 'XML',
  });
  doc.catalog.set(name('Metadata'), context.register(metadata));

  const icc = await readFile(new URL('../assets/sRGB.icc', import.meta.url));
  const intent = context.obj({
    Type: 'OutputIntent',
    S: 'GTS_PDFA1',
    OutputConditionIdentifier: PDFString.of('sRGB'),
    DestOutputProfile: context.register(context.stream(icc, { N: 3 })),
  });
  const intents = context.obj([]) as PDFArray;
  intents.push(context.register(intent));
  doc.catalog.set(name('OutputIntents'), intents);

  const id = PDFHexString.of(randomBytes(16).toString('hex'));
  context.trailerInfo.ID = context.obj([id, id]);

  return doc.save({ useObjectStreams: false });
}
