import type { Media } from '@prisma/client';
import type { MediaItem } from '@topdim/shared-types';
import type { MediaUrlSigner } from './media-url.signer';

export function toMediaItem(m: Pick<Media, 'id' | 'width' | 'height' | 'sortOrder'>, signer: MediaUrlSigner): MediaItem {
  return {
    id: m.id,
    width: m.width,
    height: m.height,
    sortOrder: m.sortOrder,
    thumbUrl: signer.url(m.id, 'thumb'),
    url: signer.url(m.id, 'full'),
  };
}
