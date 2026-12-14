import type { Dictionary } from '../../types';
import type en from '../en/profile';

export default {
  title: 'Профил',
  settings: 'Созламалар',
  language: 'Тил',
  roles: { USER: 'Фойдаланувчи', MODERATOR: 'Модератор', ADMIN: 'Администратор', SUPER_ADMIN: 'Бош администратор' },
  phoneTitle: 'Телефон рақами',
  phoneExplain: 'Рақамингиз ҳеч қачон очиқ кўрсатилмайди. Ҳар бир суҳбатда уни улашиш-улашмасликни ўзингиз ҳал қиласиз.',
  sharePhone: 'Рақамни Telegram орқали улашиш',
  phoneSaved: 'Телефон рақами сақланди. Суҳбатда улашмагунингизча у ёпиқ қолади.',
  phoneUnsupported: 'Рақамни улашиш учун Telegram’ни янгиланг.',
  telegramNotifications: 'Telegram билдиришномалари',
  telegramNotificationsHint: 'TOPDIM ботидан мосликлар, хабарлар ва эълон янгиликлари.',
  dataNote: 'Биз фақат TOPDIM ишлаши учун зарур маълумотларни сақлаймиз. Батафсил — махфийлик сиёсатида.',
} satisfies Dictionary<typeof en>;
