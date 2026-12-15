/* eslint-disable no-console */
/**
 * Idempotent seed: regions, categories, base policies and (optionally) the first super admin.
 * Run: pnpm db:seed   (set SEED_SUPER_ADMIN_TELEGRAM_ID in .env to create/promote the owner)
 */
import { PolicyApprovalStatus, PrismaClient, RegionType, UserRole } from '@prisma/client';
import { districtRows } from './districts';

const prisma = new PrismaClient();

type L = { 'uz-Latn': string; 'uz-Cyrl'?: string; ru?: string; en?: string };
const t = (uz: string, cyr: string, ru: string, en: string): L => ({
  'uz-Latn': uz,
  'uz-Cyrl': cyr,
  ru,
  en,
});

const REGIONS: Array<[string, RegionType, L]> = [
  [
    'toshkent-shahri',
    RegionType.CITY,
    t('Toshkent shahri', 'Тошкент шаҳри', 'г. Ташкент', 'Tashkent city'),
  ],
  [
    'toshkent-viloyati',
    RegionType.REGION,
    t('Toshkent viloyati', 'Тошкент вилояти', 'Ташкентская область', 'Tashkent region'),
  ],
  [
    'andijon',
    RegionType.REGION,
    t('Andijon viloyati', 'Андижон вилояти', 'Андижанская область', 'Andijan region'),
  ],
  [
    'buxoro',
    RegionType.REGION,
    t('Buxoro viloyati', 'Бухоро вилояти', 'Бухарская область', 'Bukhara region'),
  ],
  [
    'fargona',
    RegionType.REGION,
    t('Farg‘ona viloyati', 'Фарғона вилояти', 'Ферганская область', 'Fergana region'),
  ],
  [
    'jizzax',
    RegionType.REGION,
    t('Jizzax viloyati', 'Жиззах вилояти', 'Джизакская область', 'Jizzakh region'),
  ],
  [
    'xorazm',
    RegionType.REGION,
    t('Xorazm viloyati', 'Хоразм вилояти', 'Хорезмская область', 'Khorezm region'),
  ],
  [
    'namangan',
    RegionType.REGION,
    t('Namangan viloyati', 'Наманган вилояти', 'Наманганская область', 'Namangan region'),
  ],
  [
    'navoiy',
    RegionType.REGION,
    t('Navoiy viloyati', 'Навоий вилояти', 'Навоийская область', 'Navoi region'),
  ],
  [
    'qashqadaryo',
    RegionType.REGION,
    t('Qashqadaryo viloyati', 'Қашқадарё вилояти', 'Кашкадарьинская область', 'Kashkadarya region'),
  ],
  [
    'samarqand',
    RegionType.REGION,
    t('Samarqand viloyati', 'Самарқанд вилояти', 'Самаркандская область', 'Samarkand region'),
  ],
  [
    'sirdaryo',
    RegionType.REGION,
    t('Sirdaryo viloyati', 'Сирдарё вилояти', 'Сырдарьинская область', 'Syrdarya region'),
  ],
  [
    'surxondaryo',
    RegionType.REGION,
    t(
      'Surxondaryo viloyati',
      'Сурхондарё вилояти',
      'Сурхандарьинская область',
      'Surkhandarya region',
    ),
  ],
  [
    'qoraqalpogiston',
    RegionType.REGION,
    t(
      'Qoraqalpog‘iston Respublikasi',
      'Қорақалпоғистон Республикаси',
      'Республика Каракалпакстан',
      'Republic of Karakalpakstan',
    ),
  ],
];

const vf = (key: string, label: L) => ({ key, label });
const V = {
  color: vf('color', t('Rangi', 'Ранги', 'Цвет', 'Color')),
  brand: vf('brand', t('Brendi / modeli', 'Бренди / модели', 'Бренд / модель', 'Brand / model')),
  marks: vf(
    'marks',
    t('O‘ziga xos belgilari', 'Ўзига хос белгилари', 'Особые приметы', 'Distinctive marks'),
  ),
  contents: vf(
    'contents',
    t('Ichida nima bor edi', 'Ичида нима бор эди', 'Что было внутри', 'What was inside'),
  ),
  nameOn: vf(
    'name_on',
    t(
      'Hujjatdagi ism-familiya',
      'Ҳужжатдаги исм-фамилия',
      'ФИО в документе',
      'Name on the document',
    ),
  ),
};

const CATEGORIES: Array<{
  slug: string;
  icon: string;
  name: L;
  sensitive?: boolean;
  fields: ReturnType<typeof vf>[];
}> = [
  {
    slug: 'documents',
    icon: 'id-card',
    name: t('Hujjatlar', 'Ҳужжатлар', 'Документы', 'Documents'),
    sensitive: true,
    fields: [V.nameOn, V.marks],
  },
  {
    slug: 'phones',
    icon: 'smartphone',
    name: t('Telefonlar', 'Телефонлар', 'Телефоны', 'Phones'),
    fields: [V.brand, V.color, V.marks],
  },
  {
    slug: 'wallets',
    icon: 'wallet',
    name: t(
      'Hamyon va bank kartalari',
      'Ҳамён ва банк карталари',
      'Кошельки и банковские карты',
      'Wallets and bank cards',
    ),
    sensitive: true,
    fields: [V.color, V.contents],
  },
  {
    slug: 'keys',
    icon: 'key',
    name: t('Kalitlar', 'Калитлар', 'Ключи', 'Keys'),
    fields: [V.marks],
  },
  {
    slug: 'bags',
    icon: 'briefcase',
    name: t('Sumkalar', 'Сумкалар', 'Сумки', 'Bags'),
    fields: [V.brand, V.color, V.contents],
  },
  {
    slug: 'electronics',
    icon: 'laptop',
    name: t('Elektronika', 'Электроника', 'Электроника', 'Electronics'),
    fields: [V.brand, V.color, V.marks],
  },
  {
    slug: 'jewelry',
    icon: 'gem',
    name: t(
      'Taqinchoqlar va soatlar',
      'Тақинчоқлар ва соатлар',
      'Украшения и часы',
      'Jewelry and watches',
    ),
    fields: [V.color, V.marks],
  },
  {
    slug: 'clothing',
    icon: 'shirt',
    name: t('Kiyim-kechak', 'Кийим-кечак', 'Одежда', 'Clothing'),
    fields: [V.brand, V.color],
  },
  {
    slug: 'pets',
    icon: 'paw-print',
    name: t('Uy hayvonlari', 'Уй ҳайвонлари', 'Домашние животные', 'Pets'),
    fields: [V.color, V.marks],
  },
  {
    slug: 'vehicles',
    icon: 'car',
    name: t('Transport raqamlari', 'Транспорт рақамлари', 'Номера транспорта', 'Vehicle plates'),
    fields: [V.brand, V.marks],
  },
  {
    slug: 'other',
    icon: 'package',
    name: t('Boshqa', 'Бошқа', 'Другое', 'Other'),
    fields: [V.marks],
  },
];

const RETIRED_CATEGORY_SLUGS: string[] = [];

const POLICIES: Array<{ key: string; title: L; content: L }> = [
  {
    key: 'terms',
    title: t(
      'Foydalanish shartlari',
      'Фойдаланиш шартлари',
      'Условия использования',
      'Terms of use',
    ),
    content: t(
      'Omonat («omonat» — egasiga qaytarilishi kerak bo‘lgan narsa) — yo‘qolgan va topib olingan buyumlarni egasiga qaytarishga yordam beruvchi xizmat. E‘lonlar to‘g‘ri va halol bo‘lishi kerak. Soxta e‘lon, firibgarlik va boshqalarning shaxsiy ma‘lumotlarini oshkor qilish taqiqlanadi. Qoidabuzar e‘lonlar o‘chiriladi, foydalanuvchi bloklanishi mumkin.',
      'Omonat («омонат» — эгасига қайтарилиши керак бўлган нарса) — йўқолган ва топиб олинган буюмларни эгасига қайтаришга ёрдам берувчи хизмат. Эълонлар тўғри ва ҳалол бўлиши керак. Сохта эълон, фирибгарлик ва бошқаларнинг шахсий маълумотларини ошкор қилиш тақиқланади. Қоидабузар эълонлар ўчирилади, фойдаланувчи блокланиши мумкин.',
      'Omonat (по-узбекски «омонат» — вверенная вещь, которую нужно вернуть владельцу) — сервис, помогающий вернуть потерянные и найденные вещи владельцам. Объявления должны быть правдивыми. Запрещены фейковые объявления, мошенничество и раскрытие чужих персональных данных. Нарушающие объявления удаляются, пользователь может быть заблокирован.',
      'Omonat (Uzbek for “something entrusted that must be returned to its owner”) helps return lost and found items to their owners. Listings must be truthful. Fake listings, fraud and disclosing other people’s personal data are prohibited. Violating listings are removed and the user may be blocked.',
    ),
  },
  {
    key: 'privacy',
    title: t(
      'Maxfiylik siyosati',
      'Махфийлик сиёсати',
      'Политика конфиденциальности',
      'Privacy policy',
    ),
    content: t(
      'Biz faqat Telegram bergan ma‘lumotlarni (ism, username, til) va siz o‘zingiz kiritgan e‘lon ma‘lumotlarini saqlaymiz. Telefon raqamingiz faqat siz ruxsat berganingizda saqlanadi. Ma‘lumotlar uchinchi shaxslarga sotilmaydi.',
      'Биз фақат Telegram берган маълумотларни (исм, username, тил) ва сиз ўзингиз киритган эълон маълумотларини сақлаймиз. Телефон рақамингиз фақат сиз рухсат берганингизда сақланади. Маълумотлар учинчи шахсларга сотилмайди.',
      'Мы храним только данные, переданные Telegram (имя, username, язык), и данные объявлений, которые вы ввели сами. Номер телефона сохраняется только с вашего согласия. Данные не продаются третьим лицам.',
      'We store only the data Telegram provides (name, username, language) and the listing data you enter. Your phone number is stored only with your consent. Data is never sold to third parties.',
    ),
  },
];

async function main() {
  const regionIds = new Map<string, string>();
  for (const [i, [slug, type, name]] of REGIONS.entries()) {
    const r = await prisma.region.upsert({
      where: { slug },
      update: { name, type, sortOrder: i },
      create: { slug, type, name, sortOrder: i },
    });
    regionIds.set(slug, r.id);
  }

  // Districts and cities under each region; cities first (sortOrder 0), then districts, each alphabetical.
  const districts = districtRows();
  for (const row of districts) {
    const parentId = regionIds.get(row.regionSlug)!;
    const data = {
      name: row.name,
      type: row.kind === 'city' ? RegionType.CITY : RegionType.DISTRICT,
      parentId,
      sortOrder: row.kind === 'city' ? 0 : 1,
    };
    await prisma.region.upsert({
      where: { slug: row.slug },
      update: data,
      create: { slug: row.slug, ...data },
    });
  }

  for (const [i, c] of CATEGORIES.entries()) {
    const data = {
      name: c.name,
      icon: c.icon,
      isSensitive: c.sensitive ?? false,
      sortOrder: i,
      verificationFields: c.fields,
    };
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: data,
      create: { slug: c.slug, ...data },
    });
  }
  // Retired categories are hidden, not deleted: old listings may still reference them.
  await prisma.category.updateMany({
    where: { slug: { in: RETIRED_CATEGORY_SLUGS } },
    data: { isActive: false },
  });

  for (const p of POLICIES) {
    const exists = await prisma.policy.findFirst({ where: { key: p.key } });
    if (exists) continue; // later versions are managed from the admin panel
    await prisma.policy.create({
      data: {
        key: p.key,
        version: 1,
        title: p.title,
        content: p.content,
        isReligious: false,
        approvalStatus: PolicyApprovalStatus.PRODUCT_APPROVED,
        approvedBy: 'seed',
        approvedAt: new Date(),
        effectiveAt: new Date(),
      },
    });
  }

  const adminId = process.env.SEED_SUPER_ADMIN_TELEGRAM_ID?.trim();
  if (adminId) {
    const telegramId = BigInt(adminId);
    await prisma.user.upsert({
      where: { telegramId },
      update: { role: UserRole.SUPER_ADMIN },
      create: { telegramId, firstName: 'Admin', role: UserRole.SUPER_ADMIN },
    });
    console.log(`Super admin: telegramId ${adminId}`);
  }

  console.log(
    `Seeded ${REGIONS.length} regions, ${districts.length} districts/cities, ${CATEGORIES.length} categories, ${POLICIES.length} policies.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
