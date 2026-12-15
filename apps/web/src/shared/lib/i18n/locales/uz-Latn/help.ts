import type { Dictionary } from '../../types';
import type en from '../en/help';

export default {
  title: 'Yordam',
  subtitle: 'Omonat qanday ishlaydi',
  summaryLost: 'Yoʻqolgan buyum eʼloni',
  summaryFound: 'Topib olingan buyum eʼloni',
  summaryReward: 'Mukofotdan komissiya',
  faqTitle: 'Savol va javoblar',
  faq: {
    howLost: {
      q: 'Yoʻqolgan buyum haqida qanday eʼlon beraman?',
      a: '“Men narsa yoʻqotdim” tugmasini bosing, turkumni tanlang, buyumni, joy va sanani tasvirlang, rasm va ixtiyoriy mukofot qoʻshing. {{lostFee}} toʻlov va qisqa tekshiruvdan soʻng eʼlon joylanadi.',
    },
    howFound: {
      q: 'Biror narsa topib oldim. Nima qilishim kerak?',
      a: '“Men narsa topib oldim” tugmasini bosing va buyumni umumiy tarzda tasvirlang. Tanib olish belgilarini yashirin saqlang — haqiqiy egasini aniqlashda ulardan foydalaning. Topib olingan buyum eʼloni doim bepul.',
    },
    fees: {
      q: 'Bu qancha turadi?',
      a: 'Yoʻqolgan buyum eʼloni bir marta {{lostFee}} turadi. Topib olingan buyum eʼlonlari bepul. Obuna yoki yashirin toʻlovlar yoʻq.',
    },
    reward: {
      q: 'Mukofot qanday ishlaydi?',
      a: 'Mukofot ixtiyoriy. Egasi va topgan kishi oʻzaro kelishib, bevosita hisob-kitob qiladi. Omonat mukofot puliga aralashmaydi va {{commission}}% komissiya oladi.',
    },
    verify: {
      q: 'Egalik qanday tekshiriladi?',
      a: 'Arizachi buyum haqidagi savollarga javob beradi. Topgan kishi aloqa ulashishdan oldin javoblarni yashirin maʼlumotlar bilan solishtiradi. PIN-kod, parol yoki SMS-kodlarni hech qachon bermang.',
    },
    contact: {
      q: 'Telefon raqamim koʻrinadimi?',
      a: 'Yoʻq. Suhbatlar Omonat ichida boʻladi. Har bir suhbatda raqamni ulashish-ulashmaslikni oʻzingiz hal qilasiz.',
    },
    matches: {
      q: 'Mosliklar nima?',
      a: 'Oʻxshash yoʻqolgan yoki topib olingan buyum eʼloni paydo boʻlsa, uni taklif qilamiz va Telegram orqali xabar beramiz. Moslik — faqat taklif, albatta tekshiring.',
    },
    moderation: {
      q: 'Nega eʼlonim tekshiruvda?',
      a: 'Moderatorlar firibgarlikning oldini olish va shaxsiy maʼlumotlarni himoya qilish uchun eʼlonlarni tekshiradi. Natija Telegram orqali keladi.',
    },
    privacy: {
      q: 'Qanday maʼlumotlarni saqlaysiz?',
      a: 'Faqat Omonatga zarurlarini: Telegram profilingiz, eʼlon va xabarlaringiz hamda ulashishni tanlasangiz — telefon raqamingiz.',
    },
  },
  safetyTitle: 'Xavfsizlik maslahatlari',
  safety: {
    publicPlace: 'Gavjum jamoat joylarida, imkon qadar kunduzi uchrashing.',
    verifyFirst: 'Buyumni faqat egalikni tekshirgandan keyin topshiring.',
    noPrepay: 'Buyumni “qaytarish” uchun hech qachon oldindan pul yubormang.',
    noSecrets: 'Karta PIN-kodi, parol yoki SMS-kodlarni hech kimga bermang.',
    documents: 'Rasmlarda va ochiq matnda hujjatlardagi shaxsiy maʼlumotlarni yashiring.',
    report: 'Shubhali xatti-harakat haqida shikoyat qiling — moderatorlar koʻrib chiqadi.',
  },
  valuesTitle: 'Qadriyatlarimiz',
  valuesText:
    'Omonat («omonat» — egasiga qaytarilishi kerak boʻlgan narsa) halollik, omonatdorlik va oʻzganing mulkini hurmat qilish tamoyillariga asoslangan. U hamma uchun ochiq. Topib olingan mol (luqata) haqidagi qoidalar malakali ulamolar koʻrib chiqishi uchun tayyorlanmoqda.',
  policies: 'Qoidalar va siyosatlar',
  noPolicies: 'Hozircha eʼlon qilingan hujjatlar yoʻq.',
  version: '{{version}}-versiya',
  approval: {
    DRAFT: 'Qoralama',
    PENDING_SCHOLAR_REVIEW: 'Ulamolar koʻrib chiqishini kutmoqda',
    APPROVED: 'Ulamolar tomonidan tasdiqlangan',
    CHANGES_REQUESTED: 'Qayta ishlanmoqda',
    PRODUCT_APPROVED: 'Amalda',
  },
  awaitingScholars:
    'Bu hujjat hali malakali ulamolar tomonidan tasdiqlanmagan. U jamoaning hozirgi tushunchasini aks ettiradi va oʻzgarishi mumkin.',
  approvedBy: 'Koʻrib chiqqan va tasdiqlagan: {{names}} {{date}}',
  updatedAt: '{{date}} yangilangan',
  effectiveAt: '{{date}} dan amalda',
  supportTitle: 'Qoʻllab-quvvatlash',
  supportText: 'Savol yoki muammo bormi? Bizga Telegramda yozing.',
  contactSupport: 'Qoʻllab-quvvatlashga yozish',
} satisfies Dictionary<typeof en>;
