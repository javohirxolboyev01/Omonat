import { parseDeepLink, type DeepLink } from '@topdim/constants';

/** Maps a validated deep link to an in-app route. */
export function deepLinkToPath(link: DeepLink | null | undefined): string | null {
  if (!link) return null;
  switch (link.kind) {
    case 'home':
      return null;
    case 'lost':
      return '/create/lost';
    case 'found':
      return '/create/found';
    case 'search':
      return '/search';
    case 'listing':
      return `/listings/${link.listingId}`;
    case 'conversation':
      return `/conversations/${link.conversationId}`;
  }
}

/**
 * The backend-validated deep link (from signed initData.start_param) wins.
 * Otherwise accept a `?startapp=` URL parameter (used by inline web_app buttons), parsed locally;
 * the target screen still enforces authorization through the API.
 */
export function resolveStartPath(serverLink: DeepLink | null | undefined, search: string): string | null {
  const fromServer = deepLinkToPath(serverLink);
  if (fromServer) return fromServer;
  const param = new URLSearchParams(search).get('startapp');
  return param ? deepLinkToPath(parseDeepLink(param)) : null;
}
