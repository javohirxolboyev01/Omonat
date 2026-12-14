import type { Dictionary } from '../../types';
import type en from '../en/profile';

export default {
  title: 'Профиль',
  settings: 'Настройки',
  language: 'Язык',
  roles: { USER: 'Пользователь', MODERATOR: 'Модератор', ADMIN: 'Администратор', SUPER_ADMIN: 'Главный администратор' },
  phoneTitle: 'Номер телефона',
  phoneExplain:
    'Ваш номер никогда не показывается публично. В каждом диалоге вы сами решаете, делиться ли им с собеседником.',
  sharePhone: 'Поделиться номером через Telegram',
  phoneSaved: 'Номер сохранён. Он остаётся скрытым, пока вы не поделитесь им в диалоге.',
  phoneUnsupported: 'Обновите Telegram, чтобы поделиться номером.',
  telegramNotifications: 'Уведомления в Telegram',
  telegramNotificationsHint: 'Совпадения, сообщения и новости по объявлениям от бота TOPDIM.',
  dataNote: 'Мы храним только данные, необходимые для работы TOPDIM. Подробнее — в политике конфиденциальности.',
} satisfies Dictionary<typeof en>;
