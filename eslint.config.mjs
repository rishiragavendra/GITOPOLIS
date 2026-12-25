import next from 'eslint-config-next/core-web-vitals';
import ts from 'eslint-config-next/typescript';

const config = [
  ...next, ...ts,
  { ignores: ['.next/**', 'out/**', 'node_modules/**', '.shots/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**'] },
  // The renderer mutates three.js objects and uniforms by design; React's purity rules are for components.
  { files: ['engine/**', 'components/landing/BuildingPreview.tsx'], rules: { 'react-hooks/immutability': 'off', 'react-hooks/refs': 'off', 'react-hooks/purity': 'off', 'react-hooks/preserve-manual-memoization': 'off', '@typescript-eslint/no-unused-expressions': 'off' } },
];
// Avatars and freshly drawn cards are data URLs or small remote images that next/image cannot improve.
config.push({ files: ['components/share/ShareDialog.tsx'], rules: { '@next/next/no-img-element': 'off', '@next/next/no-location-assign-relative-destination': 'off' } });
export default config;
