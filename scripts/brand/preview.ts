import { writeFileSync } from 'node:fs';
import { BLUE, BLUE_DARK, markElements } from '../../src/components/logoMark';
const svg = (bg: string, fill: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect width="512" height="512" fill="${bg}"/>${markElements(fill)}</svg>`;
writeFileSync(process.argv[2] + '/light.svg', svg('#FFFFFF', BLUE));
writeFileSync(process.argv[2] + '/dark.svg', svg('#0B0B0C', BLUE_DARK));
