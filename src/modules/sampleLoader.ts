// Loads the ten bundled synthetic sample photos (R3.1, R3.2, R3.3, R3.5)
import type { Photo } from '../types';
import sample01 from '../assets/samples/sample_01.jpg';
import sample02 from '../assets/samples/sample_02.jpg';
import sample03 from '../assets/samples/sample_03.jpg';
import sample04 from '../assets/samples/sample_04.jpg';
import sample05 from '../assets/samples/sample_05.jpg';
import sample06 from '../assets/samples/sample_06.jpg';
import sample07 from '../assets/samples/sample_07.jpg';
import sample08 from '../assets/samples/sample_08.jpg';
import sample09 from '../assets/samples/sample_09.jpg';
import sample10 from '../assets/samples/sample_10.jpg';

const SAMPLE_ASSETS: ReadonlyArray<{ fileName: string; url: string }> = [
  { fileName: 'sample_01.jpg', url: sample01 },
  { fileName: 'sample_02.jpg', url: sample02 },
  { fileName: 'sample_03.jpg', url: sample03 },
  { fileName: 'sample_04.jpg', url: sample04 },
  { fileName: 'sample_05.jpg', url: sample05 },
  { fileName: 'sample_06.jpg', url: sample06 },
  { fileName: 'sample_07.jpg', url: sample07 },
  { fileName: 'sample_08.jpg', url: sample08 },
  { fileName: 'sample_09.jpg', url: sample09 },
  { fileName: 'sample_10.jpg', url: sample10 },
];

async function loadOne(fileName: string, url: string): Promise<Photo> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load sample photo ${fileName} (status ${response.status}).`);
  }
  const blob = await response.blob();
  const file = new File([blob], fileName, { type: 'image/jpeg' });
  return {
    id: crypto.randomUUID(),
    file,
    objectUrl: URL.createObjectURL(file),
    source: 'sample',
    metadata: null,
    cleanStatus: 'idle',
  };
}

/** Fetches the bundled same-origin sample JPEGs. Rejects if any one fails to load. */
export async function loadSamplePhotos(): Promise<Photo[]> {
  return Promise.all(SAMPLE_ASSETS.map((a) => loadOne(a.fileName, a.url)));
}
