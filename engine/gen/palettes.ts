import { KIND, type Mat } from './mesh';

const g = (c: number, e = 0.9): Mat => ({ c, r: 0.14, m: 0.02, e });

export const TERRA = {
  ivory: { c: 0xf6eedb, r: 0.75 }, cream: { c: 0xe9dcc0, r: 0.8 }, white: { c: 0xfdfaf0, r: 0.6 }, sage: { c: 0x8fb58c, r: 0.8 }, teal: { c: 0x3f8f86, r: 0.7 },
  wood: { c: 0xc58548, r: 0.75 }, dark: { c: 0x7c4a28, r: 0.8 }, plank: { c: 0xdba566, r: 0.75 }, stone: { c: 0xb8b2a2, r: 0.9 }, rock: { c: 0x8d8b82, r: 0.95 },
  clay: { c: 0xd9693a, r: 0.8 }, thatch: { c: 0xcfa14f, r: 0.95 }, ochre: { c: 0xe8a93a, r: 0.75 }, moss: { c: 0x74b13c, r: 1 }, leaf: { c: 0x4f9a3a, r: 1 }, deep: { c: 0x2f7440, r: 1 },
  glass: g(0x67bfc8), glassBlue: g(0x4aa3c9), solar: { c: 0x1d4b86, r: 0.18, m: 0.35 } as Mat, frame: { c: 0xe8ecef, r: 0.35, m: 0.3 }, metal: { c: 0xc9d2d4, r: 0.3, m: 0.7 },
  glow: { c: 0x8ff0d8, r: 0.4, e: 1, k: KIND.glow }, warm: { c: 0xffe2a0, r: 0.5, e: 1 }, gold: { c: 0xf0b63c, r: 0.3, m: 0.7 }, flower: { c: 0xff7f6b, r: 0.9 }, flower2: { c: 0xffd23f, r: 0.9 }, water: { c: 0x35c2cf, r: 0.08, m: 0.1 },
} satisfies Record<string, Mat>;

export const SAKURA = {
  plaster: { c: 0xfbf3ea, r: 0.8 }, cream: { c: 0xecdccb, r: 0.8 }, concrete: { c: 0xd6ccca, r: 0.85 }, timber: { c: 0x5a3a33, r: 0.75 }, dark: { c: 0x33262f, r: 0.7 }, plank: { c: 0xa8673f, r: 0.75 },
  tile: { c: 0x5c6b8a, r: 0.55 }, blue: { c: 0x3a7dc0, r: 0.45 }, ink: { c: 0x4b4a63, r: 0.55 }, red: { c: 0xd8392f, r: 0.6 }, deepred: { c: 0x9e2a2f, r: 0.65 }, gold: { c: 0xecb43f, r: 0.3, m: 0.65 },
  stone: { c: 0xa9a6ad, r: 0.9 }, gravel: { c: 0xe4dccf, r: 1 }, paper: { c: 0xfff0c9, r: 0.7, e: 0.95 } as Mat, glass: g(0xaad7ee), rose: { c: 0xf7a8bf, r: 0.5 }, pearl: { c: 0xfdeff2, r: 0.35, m: 0.1 },
  lantern: { c: 0xff5a3c, r: 0.6, e: 1 } as Mat, lamp: { c: 0xffd98c, r: 0.6, e: 1 } as Mat, glow: { c: 0xffb7d2, r: 0.4, e: 1, k: KIND.glow } as Mat, noren: { c: 0x2b4d8c, r: 0.9 }, moss: { c: 0x86b256, r: 1 }, pine: { c: 0x3b7350, r: 1 }, blossom: { c: 0xffa9c2, r: 1 }, water: { c: 0x5cc0ea, r: 0.08, m: 0.1 }, bamboo: { c: 0x8fb95a, r: 0.7 },
} satisfies Record<string, Mat>;
