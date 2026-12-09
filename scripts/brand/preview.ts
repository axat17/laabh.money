import { writeFileSync } from 'node:fs';
import { DARK, LIGHT, markElements } from '../../src/components/logoMark';
const svg = (bg: string, c: typeof LIGHT) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect width="512" height="512" fill="${bg}"/>${markElements(c)}</svg>`;
writeFileSync(process.argv[2] + '/light.svg', svg('#F9F5E8', LIGHT));
writeFileSync(process.argv[2] + '/dark.svg', svg('#0B1B3B', DARK));
