// Prints exifr's real XMP output shape for a synthetic JPEG (dev aid, no network).
import exifr from 'exifr';

const xml = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/"
 xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"
 xmp:CreatorTool="Midjourney" photoshop:History="Generative Fill"
 Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia">
<dc:description><rdf:Alt><rdf:li xml:lang="x-default">Made with DALL-E</rdf:li></rdf:Alt></dc:description>
</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
const ns = Buffer.from('http://ns.adobe.com/xap/1.0/\0', 'latin1');
const body = Buffer.concat([ns, Buffer.from(xml, 'utf8')]);
const len = Buffer.alloc(2);
len.writeUInt16BE(body.length + 2);
const jpeg = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe1]), len, body, Buffer.from([0xff, 0xd9]),
]);
const opts = {
  gps: true, tiff: true, xmp: true, icc: false, iptc: false, jfif: false,
  translateKeys: true, translateValues: true, reviveValues: true, sanitize: true, mergeOutput: false,
};
console.log(JSON.stringify(await exifr.parse(jpeg, opts), null, 2));
