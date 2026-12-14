import type { Dictionary } from '../../types';
import type en from '../en/profile';

export default {
  title: 'Profil',
  settings: 'Sozlamalar',
  language: 'Til',
  roles: { USER: 'Foydalanuvchi', MODERATOR: 'Moderator', ADMIN: 'Administrator', SUPER_ADMIN: 'Bosh administrator' },
  phoneTitle: 'Telefon raqami',
  phoneExplain: 'Raqamingiz hech qachon ochiq koʻrsatilmaydi. Har bir suhbatda uni ulashish-ulashmaslikni oʻzingiz hal qilasiz.',
  sharePhone: 'Raqamni Telegram orqali ulashish',
  phoneSaved: 'Telefon raqami saqlandi. Suhbatda ulashmaguningizcha u yopiq qoladi.',
  phoneUnsupported: 'Raqamni ulashish uchun Telegramʼni yangilang.',
  telegramNotifications: 'Telegram bildirishnomalari',
  telegramNotificationsHint: 'TOPDIM botidan mosliklar, xabarlar va eʼlon yangiliklari.',
  dataNote: 'Biz faqat TOPDIM ishlashi uchun zarur maʼlumotlarni saqlaymiz. Batafsil — maxfiylik siyosatida.',
} satisfies Dictionary<typeof en>;
