const DAO_ICON_ENTRIES: Array<[string, string]> = [
  ['marinade', '/icons/daos/marinade.svg'],
  ['jupiter', '/icons/daos/jupiter.svg'],
  ['jito', '/icons/daos/jito.webp'],
  ['drift', '/icons/daos/drift.png'],
  ['raydium', '/icons/daos/raydium.svg'],
  ['orca', '/icons/daos/orca.webp'],
  ['kamino', '/icons/daos/kamino.webp'],
  ['meteora', '/icons/daos/meteora.webp'],
  ['sanctum', '/icons/daos/sanctum.webp'],
  ['bonk', '/icons/daos/bonk.webp'],
  ['helium', '/icons/daos/helium.svg'],
  ['pyth', '/icons/daos/pyth.svg'],
];

const TOKEN_ICON_MAP: Record<string, string> = {
  SOL: '/icons/tokens/sol.svg',
  WSOL: '/icons/tokens/sol.svg',
  USDC: '/icons/tokens/usdc.svg',
  MSOL: '/icons/tokens/msol.svg',
  JUP: '/icons/tokens/jup.svg',
  JTO: '/icons/tokens/jto.webp',
  TSLAX: '/icons/tokens/tslax.webp',
  SPYX: '/icons/tokens/spyx.webp',
  MNDE: '/icons/daos/marinade.svg',
  RAY: '/icons/daos/raydium.svg',
  ORCA: '/icons/daos/orca.webp',
  DRIFT: '/icons/daos/drift.png',
  KMNO: '/icons/daos/kamino.webp',
  BONK: '/icons/daos/bonk.webp',
  HNT: '/icons/daos/helium.svg',
  PYTH: '/icons/daos/pyth.svg',
};

export function getDaoIconPath(label: string): string | null {
  const lower = label.toLowerCase();
  for (const [key, path] of DAO_ICON_ENTRIES) {
    if (lower.includes(key)) return path;
  }
  return null;
}

export function getTokenIconPath(symbol: string): string | null {
  const upper = symbol.trim().toUpperCase();
  return TOKEN_ICON_MAP[upper] ?? null;
}
