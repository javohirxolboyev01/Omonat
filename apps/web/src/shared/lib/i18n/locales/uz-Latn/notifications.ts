import type { Dictionary } from '../../types';
import type en from '../en/notifications';

export default {
  title: 'Bildirishnomalar',
  readAll: 'Hammasini oʻqilgan deb belgilash',
  empty: 'Hozircha bildirishnomalar yoʻq',
  unread: 'Oʻqilmagan',
  unreadLabel_one: '{{count}} ta oʻqilmagan bildirishnoma',
  unreadLabel_other: '{{count}} ta oʻqilmagan bildirishnoma',
} satisfies Dictionary<typeof en>;
