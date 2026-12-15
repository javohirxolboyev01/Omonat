import type { Language, NotificationType } from '@omonat/constants';

export interface TemplateParams {
  listingTitle?: string;
  reason?: string;
  scorePercent?: number;
  days?: number;
  /** Whole UZS; formatted in the recipient's language. */
  amount?: number;
  senderName?: string;
}

type Template = { title: string; message: string; button: string };
type Dictionary = Record<NotificationType, (p: TemplateParams) => Template>;

const q = (s?: string) => `«${s ?? ''}»`;

const uzLatn: Dictionary = {
  LISTING_PUBLISHED: (p) => ({ title: "E'lon joylandi", message: `${q(p.listingTitle)} e'loningiz faollashtirildi va endi hammaga ko'rinadi.`, button: "E'lonni ochish" }),
  LISTING_SUBMITTED: (p) => ({ title: "E'lon tekshiruvga yuborildi", message: `${q(p.listingTitle)} e'loningiz moderatorlar tomonidan tekshirilmoqda. Natija haqida xabar beramiz.`, button: "E'lonni ochish" }),
  PAYMENT_CONFIRMED: (p) => ({ title: "To'lov qabul qilindi", message: `${q(p.listingTitle)} e'loni uchun ${p.amount != null ? formatUzs(p.amount, 'uz-Latn') : ''} to'lov tasdiqlandi.`, button: "E'lonni ochish" }),
  MATCH_FOUND: (p) => ({ title: "Mos e'lon topildi", message: `${q(p.listingTitle)} e'loningizga o'xshash e'lon topildi (moslik: ${p.scorePercent ?? 0}%). Tekshirib ko'ring — bu aynan sizning buyumingiz ekani hali aniq emas.`, button: "Mosliklarni ko'rish" }),
  LISTING_EXPIRING: (p) => ({ title: "E'lon muddati tugamoqda", message: `${q(p.listingTitle)} e'loningiz muddati ${p.days ?? 0} kundan keyin tugaydi. Kerak bo'lsa, uni bepul uzaytirishingiz mumkin.`, button: "E'lonni ochish" }),
  LISTING_EXPIRED: (p) => ({ title: "E'lon muddati tugadi", message: `${q(p.listingTitle)} e'loningiz muddati tugadi. Uni bepul qayta faollashtirishingiz mumkin.`, button: "Uzaytirish" }),
  LISTING_STATUS_CHANGED: (p) => ({ title: "E'lon holati o'zgardi", message: `${q(p.listingTitle)} e'loningiz holati yangilandi.`, button: "E'lonni ochish" }),
  MODERATION_APPROVED: (p) => ({ title: "E'lon tasdiqlandi", message: `${q(p.listingTitle)} e'loningiz tekshiruvdan o'tdi va joylandi.`, button: "E'lonni ochish" }),
  MODERATION_REJECTED: (p) => ({ title: "E'lon rad etildi", message: `${q(p.listingTitle)} e'loningiz rad etildi.\nSabab: ${p.reason ?? '—'}`, button: "Batafsil" }),
  MODERATION_CHANGES_REQUESTED: (p) => ({ title: "E'lonni tuzatish kerak", message: `Moderator ${q(p.listingTitle)} e'loningizga o'zgartirish kiritishni so'radi.\nIzoh: ${p.reason ?? '—'}`, button: "Tahrirlash" }),
  PAYMENT_REJECTED: (p) => ({ title: "To'lov tasdiqlanmadi", message: `${q(p.listingTitle)} e'loni uchun to'lov tasdiqlanmadi.\nSabab: ${p.reason ?? '—'}\nQayta to'lov qilishingiz yoki qo'llab-quvvatlash xizmatiga yozishingiz mumkin.`, button: "To'lov sahifasi" }),
  CLAIM_RECEIVED: (p) => ({ title: "Egalik da'vosi keldi", message: `Kimdir ${q(p.listingTitle)} buyumi o'ziniki ekanini aytmoqda. Javoblarini tekshirib, qaror qabul qiling.`, button: "Ko'rib chiqish" }),
  CLAIM_APPROVED: (p) => ({ title: "Da'vongiz tasdiqlandi", message: `${q(p.listingTitle)} bo'yicha da'vongiz tasdiqlandi. Endi topuvchi bilan yozishib, qaytarishni kelishib olishingiz mumkin.`, button: "Suhbatni ochish" }),
  CLAIM_REJECTED: (p) => ({ title: "Da'vo rad etildi", message: `${q(p.listingTitle)} bo'yicha da'vongiz rad etildi.${p.reason ? `\nIzoh: ${p.reason}` : ''}`, button: "E'lonni ochish" }),
  CONTACT_REQUEST: (p) => ({ title: "Yangi murojaat", message: `${p.senderName ?? 'Foydalanuvchi'} ${q(p.listingTitle)} e'loningiz bo'yicha siz bilan bog'lanmoqchi.`, button: "Murojaatni ochish" }),
  CONTACT_ACCEPTED: (p) => ({ title: "Murojaat qabul qilindi", message: `${q(p.listingTitle)} bo'yicha murojaatingiz qabul qilindi. Endi yozishishingiz mumkin.`, button: "Suhbatni ochish" }),
  NEW_MESSAGE: (p) => ({ title: "Yangi xabar", message: `${p.senderName ?? 'Foydalanuvchi'} ${q(p.listingTitle)} bo'yicha sizga xabar yubordi.`, button: "Suhbatni ochish" }),
  ACCOUNT_SUSPENDED: (p) => ({ title: "Hisob to'xtatildi", message: `Hisobingiz vaqtincha to'xtatildi.${p.reason ? `\nSabab: ${p.reason}` : ''}\nSavollar bo'lsa, qo'llab-quvvatlash xizmatiga yozing.`, button: "Omonat" }),
  SYSTEM: (p) => ({ title: 'Omonat', message: p.reason ?? '', button: 'Omonat' }),
};

const uzCyrl: Dictionary = {
  LISTING_PUBLISHED: (p) => ({ title: 'Эълон жойланди', message: `${q(p.listingTitle)} эълонингиз фаоллаштирилди ва энди ҳаммага кўринади.`, button: 'Эълонни очиш' }),
  LISTING_SUBMITTED: (p) => ({ title: 'Эълон текширувга юборилди', message: `${q(p.listingTitle)} эълонингиз модераторлар томонидан текширилмоқда. Натижа ҳақида хабар берамиз.`, button: 'Эълонни очиш' }),
  PAYMENT_CONFIRMED: (p) => ({ title: 'Тўлов қабул қилинди', message: `${q(p.listingTitle)} эълони учун ${p.amount != null ? formatUzs(p.amount, 'uz-Cyrl') : ''} тўлов тасдиқланди.`, button: 'Эълонни очиш' }),
  MATCH_FOUND: (p) => ({ title: 'Мос эълон топилди', message: `${q(p.listingTitle)} эълонингизга ўхшаш эълон топилди (мослик: ${p.scorePercent ?? 0}%). Текшириб кўринг — бу айнан сизнинг буюмингиз экани ҳали аниқ эмас.`, button: 'Мосликларни кўриш' }),
  LISTING_EXPIRING: (p) => ({ title: 'Эълон муддати тугамоқда', message: `${q(p.listingTitle)} эълонингиз муддати ${p.days ?? 0} кундан кейин тугайди. Керак бўлса, уни бепул узайтиришингиз мумкин.`, button: 'Эълонни очиш' }),
  LISTING_EXPIRED: (p) => ({ title: 'Эълон муддати тугади', message: `${q(p.listingTitle)} эълонингиз муддати тугади. Уни бепул қайта фаоллаштиришингиз мумкин.`, button: 'Узайтириш' }),
  LISTING_STATUS_CHANGED: (p) => ({ title: 'Эълон ҳолати ўзгарди', message: `${q(p.listingTitle)} эълонингиз ҳолати янгиланди.`, button: 'Эълонни очиш' }),
  MODERATION_APPROVED: (p) => ({ title: 'Эълон тасдиқланди', message: `${q(p.listingTitle)} эълонингиз текширувдан ўтди ва жойланди.`, button: 'Эълонни очиш' }),
  MODERATION_REJECTED: (p) => ({ title: 'Эълон рад этилди', message: `${q(p.listingTitle)} эълонингиз рад этилди.\nСабаб: ${p.reason ?? '—'}`, button: 'Батафсил' }),
  MODERATION_CHANGES_REQUESTED: (p) => ({ title: 'Эълонни тузатиш керак', message: `Модератор ${q(p.listingTitle)} эълонингизга ўзгартириш киритишни сўради.\nИзоҳ: ${p.reason ?? '—'}`, button: 'Таҳрирлаш' }),
  PAYMENT_REJECTED: (p) => ({ title: 'Тўлов тасдиқланмади', message: `${q(p.listingTitle)} эълони учун тўлов тасдиқланмади.\nСабаб: ${p.reason ?? '—'}\nҚайта тўлов қилишингиз ёки қўллаб-қувватлаш хизматига ёзишингиз мумкин.`, button: 'Тўлов саҳифаси' }),
  CLAIM_RECEIVED: (p) => ({ title: 'Эгалик даъвоси келди', message: `Кимдир ${q(p.listingTitle)} буюми ўзиники эканини айтмоқда. Жавобларини текшириб, қарор қабул қилинг.`, button: 'Кўриб чиқиш' }),
  CLAIM_APPROVED: (p) => ({ title: 'Даъвонгиз тасдиқланди', message: `${q(p.listingTitle)} бўйича даъвонгиз тасдиқланди. Энди топувчи билан ёзишиб, қайтаришни келишиб олишингиз мумкин.`, button: 'Суҳбатни очиш' }),
  CLAIM_REJECTED: (p) => ({ title: 'Даъво рад этилди', message: `${q(p.listingTitle)} бўйича даъвонгиз рад этилди.${p.reason ? `\nИзоҳ: ${p.reason}` : ''}`, button: 'Эълонни очиш' }),
  CONTACT_REQUEST: (p) => ({ title: 'Янги мурожаат', message: `${p.senderName ?? 'Фойдаланувчи'} ${q(p.listingTitle)} эълонингиз бўйича сиз билан боғланмоқчи.`, button: 'Мурожаатни очиш' }),
  CONTACT_ACCEPTED: (p) => ({ title: 'Мурожаат қабул қилинди', message: `${q(p.listingTitle)} бўйича мурожаатингиз қабул қилинди. Энди ёзишишингиз мумкин.`, button: 'Суҳбатни очиш' }),
  NEW_MESSAGE: (p) => ({ title: 'Янги хабар', message: `${p.senderName ?? 'Фойдаланувчи'} ${q(p.listingTitle)} бўйича сизга хабар юборди.`, button: 'Суҳбатни очиш' }),
  ACCOUNT_SUSPENDED: (p) => ({ title: 'Ҳисоб тўхтатилди', message: `Ҳисобингиз вақтинча тўхтатилди.${p.reason ? `\nСабаб: ${p.reason}` : ''}\nСаволлар бўлса, қўллаб-қувватлаш хизматига ёзинг.`, button: 'Omonat' }),
  SYSTEM: (p) => ({ title: 'Omonat', message: p.reason ?? '', button: 'Omonat' }),
};

const ru: Dictionary = {
  LISTING_PUBLISHED: (p) => ({ title: 'Объявление опубликовано', message: `Ваше объявление ${q(p.listingTitle)} активно и теперь видно всем.`, button: 'Открыть объявление' }),
  LISTING_SUBMITTED: (p) => ({ title: 'Объявление на проверке', message: `Ваше объявление ${q(p.listingTitle)} проверяют модераторы. Мы сообщим о результате.`, button: 'Открыть объявление' }),
  PAYMENT_CONFIRMED: (p) => ({ title: 'Оплата получена', message: `Оплата ${p.amount != null ? formatUzs(p.amount, 'ru') : ''} за объявление ${q(p.listingTitle)} подтверждена.`, button: 'Открыть объявление' }),
  MATCH_FOUND: (p) => ({ title: 'Найдено похожее объявление', message: `Найдено объявление, похожее на ваше ${q(p.listingTitle)} (совпадение: ${p.scorePercent ?? 0}%). Проверьте — пока неизвестно, та ли это вещь.`, button: 'Смотреть совпадения' }),
  LISTING_EXPIRING: (p) => ({ title: 'Срок объявления истекает', message: `Срок объявления ${q(p.listingTitle)} истекает через ${p.days ?? 0} дн. При необходимости продлите его бесплатно.`, button: 'Открыть объявление' }),
  LISTING_EXPIRED: (p) => ({ title: 'Срок объявления истёк', message: `Срок объявления ${q(p.listingTitle)} истёк. Его можно бесплатно активировать снова.`, button: 'Продлить' }),
  LISTING_STATUS_CHANGED: (p) => ({ title: 'Статус объявления изменён', message: `Статус объявления ${q(p.listingTitle)} обновлён.`, button: 'Открыть объявление' }),
  MODERATION_APPROVED: (p) => ({ title: 'Объявление одобрено', message: `Объявление ${q(p.listingTitle)} прошло проверку и опубликовано.`, button: 'Открыть объявление' }),
  MODERATION_REJECTED: (p) => ({ title: 'Объявление отклонено', message: `Объявление ${q(p.listingTitle)} отклонено.\nПричина: ${p.reason ?? '—'}`, button: 'Подробнее' }),
  MODERATION_CHANGES_REQUESTED: (p) => ({ title: 'Нужно исправить объявление', message: `Модератор просит внести изменения в объявление ${q(p.listingTitle)}.\nКомментарий: ${p.reason ?? '—'}`, button: 'Редактировать' }),
  PAYMENT_REJECTED: (p) => ({ title: 'Оплата не подтверждена', message: `Оплата за объявление ${q(p.listingTitle)} не подтверждена.\nПричина: ${p.reason ?? '—'}\nВы можете оплатить повторно или написать в поддержку.`, button: 'Страница оплаты' }),
  CLAIM_RECEIVED: (p) => ({ title: 'Заявка на владение', message: `Кто-то утверждает, что ${q(p.listingTitle)} принадлежит ему. Проверьте ответы и примите решение.`, button: 'Рассмотреть' }),
  CLAIM_APPROVED: (p) => ({ title: 'Заявка одобрена', message: `Ваша заявка по ${q(p.listingTitle)} одобрена. Теперь вы можете написать нашедшему и договориться о возврате.`, button: 'Открыть чат' }),
  CLAIM_REJECTED: (p) => ({ title: 'Заявка отклонена', message: `Ваша заявка по ${q(p.listingTitle)} отклонена.${p.reason ? `\nКомментарий: ${p.reason}` : ''}`, button: 'Открыть объявление' }),
  CONTACT_REQUEST: (p) => ({ title: 'Новое обращение', message: `${p.senderName ?? 'Пользователь'} хочет связаться с вами по объявлению ${q(p.listingTitle)}.`, button: 'Открыть обращение' }),
  CONTACT_ACCEPTED: (p) => ({ title: 'Обращение принято', message: `Ваше обращение по ${q(p.listingTitle)} принято. Теперь можно переписываться.`, button: 'Открыть чат' }),
  NEW_MESSAGE: (p) => ({ title: 'Новое сообщение', message: `${p.senderName ?? 'Пользователь'} написал(а) вам по ${q(p.listingTitle)}.`, button: 'Открыть чат' }),
  ACCOUNT_SUSPENDED: (p) => ({ title: 'Аккаунт приостановлен', message: `Ваш аккаунт временно приостановлен.${p.reason ? `\nПричина: ${p.reason}` : ''}\nЕсли есть вопросы, напишите в поддержку.`, button: 'Omonat' }),
  SYSTEM: (p) => ({ title: 'Omonat', message: p.reason ?? '', button: 'Omonat' }),
};

const en: Dictionary = {
  LISTING_PUBLISHED: (p) => ({ title: 'Listing published', message: `Your listing ${q(p.listingTitle)} is now active and visible to everyone.`, button: 'Open listing' }),
  LISTING_SUBMITTED: (p) => ({ title: 'Listing under review', message: `Moderators are reviewing your listing ${q(p.listingTitle)}. We'll let you know the result.`, button: 'Open listing' }),
  PAYMENT_CONFIRMED: (p) => ({ title: 'Payment received', message: `Payment of ${p.amount != null ? formatUzs(p.amount, 'en') : ''} for ${q(p.listingTitle)} is confirmed.`, button: 'Open listing' }),
  MATCH_FOUND: (p) => ({ title: 'Possible match found', message: `We found a listing similar to ${q(p.listingTitle)} (match: ${p.scorePercent ?? 0}%). Take a look — it is not yet certain it's the same item.`, button: 'View matches' }),
  LISTING_EXPIRING: (p) => ({ title: 'Listing expiring soon', message: `Your listing ${q(p.listingTitle)} expires in ${p.days ?? 0} day(s). You can renew it for free.`, button: 'Open listing' }),
  LISTING_EXPIRED: (p) => ({ title: 'Listing expired', message: `Your listing ${q(p.listingTitle)} has expired. You can reactivate it for free.`, button: 'Renew' }),
  LISTING_STATUS_CHANGED: (p) => ({ title: 'Listing status changed', message: `The status of ${q(p.listingTitle)} was updated.`, button: 'Open listing' }),
  MODERATION_APPROVED: (p) => ({ title: 'Listing approved', message: `Your listing ${q(p.listingTitle)} passed review and is published.`, button: 'Open listing' }),
  MODERATION_REJECTED: (p) => ({ title: 'Listing rejected', message: `Your listing ${q(p.listingTitle)} was rejected.\nReason: ${p.reason ?? '—'}`, button: 'Details' }),
  MODERATION_CHANGES_REQUESTED: (p) => ({ title: 'Changes requested', message: `A moderator asked you to edit ${q(p.listingTitle)}.\nNote: ${p.reason ?? '—'}`, button: 'Edit' }),
  PAYMENT_REJECTED: (p) => ({ title: 'Payment not confirmed', message: `The payment for ${q(p.listingTitle)} could not be confirmed.\nReason: ${p.reason ?? '—'}\nYou can pay again or contact support.`, button: 'Payment page' }),
  CLAIM_RECEIVED: (p) => ({ title: 'Ownership claim received', message: `Someone says ${q(p.listingTitle)} belongs to them. Check their answers and decide.`, button: 'Review' }),
  CLAIM_APPROVED: (p) => ({ title: 'Your claim was approved', message: `Your claim for ${q(p.listingTitle)} was approved. You can now message the finder and arrange the return.`, button: 'Open chat' }),
  CLAIM_REJECTED: (p) => ({ title: 'Claim rejected', message: `Your claim for ${q(p.listingTitle)} was rejected.${p.reason ? `\nNote: ${p.reason}` : ''}`, button: 'Open listing' }),
  CONTACT_REQUEST: (p) => ({ title: 'New contact request', message: `${p.senderName ?? 'Someone'} wants to contact you about ${q(p.listingTitle)}.`, button: 'Open request' }),
  CONTACT_ACCEPTED: (p) => ({ title: 'Contact request accepted', message: `Your request about ${q(p.listingTitle)} was accepted. You can now chat.`, button: 'Open chat' }),
  NEW_MESSAGE: (p) => ({ title: 'New message', message: `${p.senderName ?? 'Someone'} sent you a message about ${q(p.listingTitle)}.`, button: 'Open chat' }),
  ACCOUNT_SUSPENDED: (p) => ({ title: 'Account suspended', message: `Your account has been temporarily suspended.${p.reason ? `\nReason: ${p.reason}` : ''}\nContact support if you have questions.`, button: 'Omonat' }),
  SYSTEM: (p) => ({ title: 'Omonat', message: p.reason ?? '', button: 'Omonat' }),
};

const DICTIONARIES: Record<Language, Dictionary> = { 'uz-Latn': uzLatn, 'uz-Cyrl': uzCyrl, ru, en };

export function renderNotification(type: NotificationType, lang: Language, params: TemplateParams): Template {
  return DICTIONARIES[lang][type](params);
}

export function formatUzs(amount: number, lang: Language): string {
  const n = new Intl.NumberFormat('ru-RU').format(amount).replace(/[\u00a0\u202f]/g, ' ');
  const unit = { 'uz-Latn': "so'm", 'uz-Cyrl': 'сўм', ru: 'сум', en: 'UZS' }[lang];
  return `${n} ${unit}`;
}
