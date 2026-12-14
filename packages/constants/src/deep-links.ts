/**
 * Telegram deep-link parameters (`/start <param>` in the bot, `startapp=<param>` in the Mini App).
 * Telegram allows A-Z, a-z, 0-9, _ and - only, max 64 characters.
 */
export type DeepLink =
  | { kind: 'home' }
  | { kind: 'lost' }
  | { kind: 'found' }
  | { kind: 'search' }
  | { kind: 'listing'; listingId: string }
  | { kind: 'conversation'; conversationId: string };

const UUID_HEX = /^[0-9a-f]{32}$/i;
const SAFE = /^[A-Za-z0-9_-]{1,64}$/;

/** UUIDs contain '-', which is fine, but we compact them to fit comfortably and stay unambiguous. */
export function compactUuid(uuid: string): string {
  return uuid.replace(/-/g, '');
}

export function expandUuid(hex: string): string | null {
  if (!UUID_HEX.test(hex)) return null;
  const h = hex.toLowerCase();
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function parseDeepLink(param: string | null | undefined): DeepLink | null {
  if (!param) return { kind: 'home' };
  if (!SAFE.test(param)) return null;
  if (param === 'lost') return { kind: 'lost' };
  if (param === 'found') return { kind: 'found' };
  if (param === 'search') return { kind: 'search' };
  const listing = /^listing_([0-9a-fA-F]{32})$/.exec(param);
  if (listing?.[1]) {
    const id = expandUuid(listing[1]);
    return id ? { kind: 'listing', listingId: id } : null;
  }
  const conv = /^conv_([0-9a-fA-F]{32})$/.exec(param);
  if (conv?.[1]) {
    const id = expandUuid(conv[1]);
    return id ? { kind: 'conversation', conversationId: id } : null;
  }
  return null;
}

export function buildDeepLinkParam(link: DeepLink): string | undefined {
  switch (link.kind) {
    case 'home':
      return undefined;
    case 'lost':
    case 'found':
    case 'search':
      return link.kind;
    case 'listing':
      return `listing_${compactUuid(link.listingId)}`;
    case 'conversation':
      return `conv_${compactUuid(link.conversationId)}`;
  }
}
