import type { Dictionary } from '../../types';
import type en from '../en/notifications';

export default {
  title: 'Уведомления',
  readAll: 'Прочитать все',
  empty: 'Уведомлений пока нет',
  unread: 'Непрочитанные',
  unreadLabel_one: '{{count}} непрочитанное уведомление',
  unreadLabel_few: '{{count}} непрочитанных уведомления',
  unreadLabel_many: '{{count}} непрочитанных уведомлений',
  unreadLabel_other: '{{count}} непрочитанного уведомления',
} satisfies Dictionary<typeof en>;
