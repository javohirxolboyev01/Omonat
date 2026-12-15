/**
 * Uzbek (Latin) — the reference dictionary. Its keys define the Messages type;
 * every other locale must provide exactly the same keys.
 * Placeholders use {name}. Values are Telegram HTML; interpolated values are escaped by i18n.ts.
 */
const uzLatn = {
  'start.greeting': 'Assalomu alaykum, {name}! 👋',
  'start.intro':
    '<b>Omonat</b> («omonat» — egasiga qaytarilishi kerak boʻlgan narsa) — Oʻzbekiston boʻylab yoʻqolgan va topib olingan buyumlar uchun yagona platforma.\n\nBu yerda siz:\n• yoʻqotgan narsangiz haqida eʼlon bera olasiz;\n• topib olgan buyumning egasini topa olasiz;\n• mos eʼlonlarni qidirib, egasi bilan xavfsiz bogʻlana olasiz.',
  'start.principles': 'Tamoyillarimiz: halollik, ishonch va topib olingan narsani egasiga qaytarish.',
  'start.invalidLink': 'Bu havola notoʻgʻri yoki eskirgan. Quyidagi tugmalar orqali davom etishingiz mumkin.',
  'start.lostIntro': 'Nimanidir yoʻqotdingizmi? Eʼlon yaratish uchun quyidagi tugmani bosing.',
  'start.foundIntro': 'Biror narsa topib oldingizmi? Eʼlon joylash bepul — quyidagi tugmani bosing.',
  'start.searchIntro': 'Yoʻqolgan va topib olingan buyumlarni qidirish uchun quyidagi tugmani bosing.',
  'start.listingIntro': '{typeLabel}: <b>{title}</b>\n📍 {region}\n\nEʼlonni toʻliq koʻrish uchun quyidagi tugmani bosing.',
  'start.listingUnavailable': 'Bu eʼlon topilmadi yoki hozircha mavjud emas.',
  'start.conversationIntro': 'Suhbatni ochish uchun quyidagi tugmani bosing.',
  'type.LOST': 'Yoʻqolgan',
  'type.FOUND': 'Topib olingan',
  'btn.open': '📱 Omonatni ochish',
  'btn.lost': '😟 Narsamni yoʻqotdim',
  'btn.found': '🤲 Narsa topib oldim',
  'btn.search': '🔍 Qidirish',
  'btn.help': '❓ Yordam',
  'btn.about': 'ℹ️ Omonat haqida',
  'btn.support': '💬 Qoʻllab-quvvatlash',
  'btn.privacy': '🔒 Maxfiylik siyosati',
  'btn.openListing': '📄 Eʼlonni ochish',
  'btn.openConversation': '💬 Suhbatni ochish',
  'btn.settings': '⚙️ Sozlamalarni ochish',
  'btn.sharePhone': '📞 Raqamimni ulashish',
  'btn.cancel': '❌ Bekor qilish',
  'btn.back': '⬅️ Orqaga',
  'help.text':
    '<b>Omonat qanday ishlaydi?</b>\n\n1️⃣ <b>Topib olingan</b> buyum haqida eʼlon joylash — <b>bepul</b>.\n2️⃣ <b>Yoʻqolgan</b> buyum haqida eʼlon joylash — <b>{fee}</b>. Eʼlon toʻlov tasdiqlangandan keyingina eʼlon qilinadi.\n3️⃣ Tizim mos eʼlonlarni izlaydi va sizga xabar beradi.\n4️⃣ Buyum egasi oʻziga xos belgilarni aytib, egaligini tasdiqlaydi, soʻng qaytarish kelishiladi.\n\n<b>Mukofot</b> — ixtiyoriy. U egasi va topuvchi oʻrtasida bevosita kelishiladi va toʻlanadi. Omonat komissiyasi — <b>{commission}%</b>.\n\n<b>Xavfsizlik qoidalari:</b>\n• Hech kimga karta PIN-kodi, parol yoki SMS-kodni aytmang.\n• Uchrashuvni gavjum va xavfsiz joyda belgilang.\n• Buyumni berishdan oldin egasi ekanini tekshiring.\n• Shubhali eʼlonlar haqida shikoyat qiling.',
  'about.text':
    '<b>Omonat</b> («omonat» — egasiga qaytarilishi kerak boʻlgan narsa) — yoʻqolgan narsalarni egasiga qaytarishga yordam beruvchi xizmat.\n\nOmonat halollik, omonatdorlik va boshqalar mulkini hurmat qilish kabi axloqiy qadriyatlar asosida yaratilgan. Xizmat dini va kelib chiqishidan qatʼi nazar, hamma uchun ochiq.\n\n• Topib olingan buyum haqida eʼlon — bepul.\n• Yoʻqolgan buyum haqida eʼlon — {fee}.\n• Mukofotdan komissiya — {commission}%.',
  'support.text':
    'Savol, taklif yoki muammo boʻlsa, qoʻllab-quvvatlash xizmatiga yozing: @{username}\n\nImkon qadar tezroq javob beramiz.',
  'privacy.text':
    '<b>Maxfiylik — qisqacha</b>\n\n• Biz faqat Telegram profilingizdagi asosiy maʼlumotlarni (ism, username, til) saqlaymiz.\n• Telefon raqamingiz faqat oʻzingiz ulashsangiz saqlanadi va har bir suhbatda alohida ruxsatingizsiz hech kimga koʻrsatilmaydi.\n• Hujjatlar haqidagi eʼlonlarda shaxsiy maʼlumotlar yashiriladi.\n• Maʼlumotlaringizni oʻchirishni @{username} orqali soʻrashingiz mumkin.\n\nToʻliq siyosat ilova ichida.',
  'language.text':
    'Interfeys tilini ilova sozlamalarida oʻzgartirishingiz mumkin. Tanlangan til bot xabarlarida ham qoʻllanadi.',
  'phone.text':
    'Telefon raqamingizni ulashish <b>ixtiyoriy</b>.\n\nRaqamingiz faqat siz muayyan suhbatda ruxsat berganingizdagina suhbatdoshingizga koʻrsatiladi. Ulashish uchun quyidagi tugmani bosing.',
  'phone.success': '✅ Rahmat! Raqamingiz saqlandi. U faqat siz ruxsat bergan suhbatlarda koʻrsatiladi.',
  'phone.notOwn': 'Faqat oʻzingizning raqamingizni ulashishingiz mumkin. Iltimos, «{button}» tugmasidan foydalaning.',
  'phone.error': 'Raqamni saqlab boʻlmadi. Birozdan soʻng qayta urinib koʻring.',
  'phone.cancelled': 'Bekor qilindi.',
  'suspended.text':
    'Hisobingiz vaqtincha cheklangan. Batafsil maʼlumot uchun qoʻllab-quvvatlash xizmatiga murojaat qiling: @{username}',
  'error.generic': 'Nimadir xato ketdi. Iltimos, birozdan soʻng qayta urinib koʻring.',
  'error.rateLimited': 'Soʻrovlar juda koʻp. Iltimos, biroz kuting.',
  'command.start': 'Botni ishga tushirish',
  'command.help': 'Omonat qanday ishlaydi',
  'command.about': 'Omonat haqida',
  'command.support': 'Qoʻllab-quvvatlash',
  'command.privacy': 'Maxfiylik siyosati',
  'command.language': 'Tilni oʻzgartirish',
  'command.phone': 'Telefon raqamni ulashish',
  'menu.button': 'Omonat',
  'currency.uzs': 'soʻm',
} as const;

export type MessageKey = keyof typeof uzLatn;
export type Messages = Record<MessageKey, string>;

export default uzLatn satisfies Messages;
