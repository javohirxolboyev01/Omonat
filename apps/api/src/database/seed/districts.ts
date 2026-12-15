/**
 * Districts (tumanlar) and region-subordinate cities, keyed by the parent region's slug.
 * Each entry: [Uzbek Latin base name, Russian base name, kind]. Full names in all four languages are
 * built in districtRows(): "Chilonzor tumani" / "Чилонзор тумани" / "Чиланзарский район" / "Chilonzor district".
 */
type Kind = 'district' | 'city';
type Entry = [uz: string, ru: string, kind: Kind];

const d = (uz: string, ru: string): Entry => [uz, ru, 'district'];
const c = (uz: string, ru: string): Entry => [uz, ru, 'city'];

export const DISTRICTS: Record<string, Entry[]> = {
  'toshkent-shahri': [
    d('Bektemir', 'Бектемирский'),
    d('Chilonzor', 'Чиланзарский'),
    d('Mirobod', 'Мирабадский'),
    d('Mirzo Ulug‘bek', 'Мирзо-Улугбекский'),
    d('Olmazor', 'Алмазарский'),
    d('Sergeli', 'Сергелийский'),
    d('Shayxontohur', 'Шайхантахурский'),
    d('Uchtepa', 'Учтепинский'),
    d('Yakkasaroy', 'Яккасарайский'),
    d('Yangihayot', 'Янгихаётский'),
    d('Yangi Toshkent', 'Янгиташкентский'), // 13th district, formed 2024 from Tashkent region land
    d('Yashnobod', 'Яшнабадский'),
    d('Yunusobod', 'Юнусабадский'),
  ],
  'toshkent-viloyati': [
    c('Nurafshon', 'Нурафшан'),
    c('Olmaliq', 'Алмалык'),
    c('Angren', 'Ангрен'),
    c('Bekobod', 'Бекабад'),
    c('Chirchiq', 'Чирчик'),
    c('Ohangaron', 'Ахангаран'),
    c('Yangiyo‘l', 'Янгиюль'),
    d('Bekobod', 'Бекабадский'),
    d('Bo‘stonliq', 'Бостанлыкский'),
    d('Bo‘ka', 'Букинский'),
    d('Chinoz', 'Чиназский'),
    d('Qibray', 'Кибрайский'),
    d('Ohangaron', 'Ахангаранский'),
    d('Oqqo‘rg‘on', 'Аккурганский'),
    d('Parkent', 'Паркентский'),
    d('Piskent', 'Пскентский'),
    d('Quyichirchiq', 'Куйичирчикский'),
    d('O‘rtachirchiq', 'Уртачирчикский'),
    d('Yuqorichirchiq', 'Юкоричирчикский'),
    d('Toshkent', 'Ташкентский'),
    d('Yangiyo‘l', 'Янгиюльский'),
    d('Zangiota', 'Зангиатинский'),
  ],
  andijon: [
    c('Andijon', 'Андижан'),
    c('Xonobod', 'Ханабад'),
    d('Andijon', 'Андижанский'),
    d('Asaka', 'Асакинский'),
    d('Baliqchi', 'Балыкчинский'),
    d('Bo‘ston', 'Бустанский'),
    d('Buloqboshi', 'Булакбашинский'),
    d('Izboskan', 'Избасканский'),
    d('Jalaquduq', 'Джалакудукский'),
    d('Xo‘jaobod', 'Ходжаабадский'),
    d('Qo‘rg‘ontepa', 'Кургантепинский'),
    d('Marhamat', 'Мархаматский'),
    d('Oltinko‘l', 'Алтынкульский'),
    d('Paxtaobod', 'Пахтаабадский'),
    d('Shahrixon', 'Шахриханский'),
    d('Ulug‘nor', 'Улугнорский'),
  ],
  buxoro: [
    c('Buxoro', 'Бухара'),
    c('Kogon', 'Каган'),
    d('Buxoro', 'Бухарский'),
    d('G‘ijduvon', 'Гиждуванский'),
    d('Jondor', 'Жондорский'),
    d('Kogon', 'Каганский'),
    d('Olot', 'Алатский'),
    d('Peshku', 'Пешкунский'),
    d('Qorako‘l', 'Каракульский'),
    d('Qorovulbozor', 'Караулбазарский'),
    d('Romitan', 'Ромитанский'),
    d('Shofirkon', 'Шафирканский'),
    d('Vobkent', 'Вабкентский'),
  ],
  fargona: [
    c('Farg‘ona', 'Фергана'),
    c('Marg‘ilon', 'Маргилан'),
    c('Qo‘qon', 'Коканд'),
    c('Quvasoy', 'Кувасай'),
    d('Beshariq', 'Бешарыкский'),
    d('Bog‘dod', 'Багдадский'),
    d('Buvayda', 'Бувайдинский'),
    d('Dang‘ara', 'Дангаринский'),
    d('Farg‘ona', 'Ферганский'),
    d('Furqat', 'Фуркатский'),
    d('Oltiariq', 'Алтыарыкский'),
    d('Qo‘shtepa', 'Куштепинский'),
    d('Quva', 'Кувинский'),
    d('Rishton', 'Риштанский'),
    d('So‘x', 'Сохский'),
    d('Toshloq', 'Ташлакский'),
    d('Uchko‘prik', 'Учкуприкский'),
    d('O‘zbekiston', 'Узбекистанский'),
    d('Yozyovon', 'Язъяванский'),
  ],
  jizzax: [
    c('Jizzax', 'Джизак'),
    d('Arnasoy', 'Арнасайский'),
    d('Baxmal', 'Бахмальский'),
    d('Do‘stlik', 'Дустликский'),
    d('Forish', 'Фаришский'),
    d('G‘allaorol', 'Галляаральский'),
    d('Sharof Rashidov', 'Шараф-Рашидовский'),
    d('Mirzacho‘l', 'Мирзачульский'),
    d('Paxtakor', 'Пахтакорский'),
    d('Yangiobod', 'Янгиабадский'),
    d('Zomin', 'Зааминский'),
    d('Zafarobod', 'Зафарабадский'),
    d('Zarbdor', 'Зарбдарский'),
  ],
  xorazm: [
    c('Urganch', 'Ургенч'),
    c('Xiva', 'Хива'),
    d('Bog‘ot', 'Багатский'),
    d('Gurlan', 'Гурленский'),
    d('Xonqa', 'Ханкинский'),
    d('Hazorasp', 'Хазараспский'),
    d('Xiva', 'Хивинский'),
    d('Qo‘shko‘pir', 'Кошкупырский'),
    d('Shovot', 'Шаватский'),
    d('Urganch', 'Ургенчский'),
    d('Yangiariq', 'Янгиарыкский'),
    d('Yangibozor', 'Янгибазарский'),
    d('Tuproqqal’a', 'Тупроккалинский'),
  ],
  namangan: [
    c('Namangan', 'Наманган'),
    d('Chortoq', 'Чартакский'),
    d('Davlatobod', 'Давлатабадский'), // inside Namangan city, re-formed 2020
    d('Yangi Namangan', 'Янгинаманганский'), // inside Namangan city
    d('Chust', 'Чустский'),
    d('Kosonsoy', 'Касансайский'),
    d('Mingbuloq', 'Мингбулакский'),
    d('Namangan', 'Наманганский'),
    d('Norin', 'Нарынский'),
    d('Pop', 'Папский'),
    d('To‘raqo‘rg‘on', 'Туракурганский'),
    d('Uchqo‘rg‘on', 'Учкурганский'),
    d('Uychi', 'Уйчинский'),
    d('Yangiqo‘rg‘on', 'Янгикурганский'),
  ],
  navoiy: [
    c('Navoiy', 'Навои'),
    c('Zarafshon', 'Зарафшан'),
    c('G‘ozg‘on', 'Газган'),
    d('Karmana', 'Карманинский'),
    d('Konimex', 'Канимехский'),
    d('Navbahor', 'Навбахорский'),
    d('Nurota', 'Нуратинский'),
    d('Qiziltepa', 'Кызылтепинский'),
    d('Tomdi', 'Тамдынский'),
    d('Uchquduq', 'Учкудукский'),
    d('Xatirchi', 'Хатырчинский'),
  ],
  qashqadaryo: [
    c('Qarshi', 'Карши'),
    c('Shahrisabz', 'Шахрисабз'),
    d('Chiroqchi', 'Чиракчинский'),
    d('Dehqonobod', 'Дехканабадский'),
    d('G‘uzor', 'Гузарский'),
    d('Kasbi', 'Касбийский'),
    d('Kitob', 'Китабский'),
    d('Koson', 'Касанский'),
    d('Ko‘kdala', 'Кукдалинский'),
    d('Mirishkor', 'Миришкорский'),
    d('Muborak', 'Мубарекский'),
    d('Nishon', 'Нишанский'),
    d('Qamashi', 'Камашинский'),
    d('Qarshi', 'Каршинский'),
    d('Shahrisabz', 'Шахрисабзский'),
    d('Yakkabog‘', 'Яккабагский'),
  ],
  samarqand: [
    c('Samarqand', 'Самарканд'),
    c('Kattaqo‘rg‘on', 'Каттакурган'),
    d('Bulung‘ur', 'Булунгурский'),
    d('Ishtixon', 'Иштыханский'),
    d('Jomboy', 'Джамбайский'),
    d('Kattaqo‘rg‘on', 'Каттакурганский'),
    d('Qo‘shrabot', 'Кошрабадский'),
    d('Narpay', 'Нарпайский'),
    d('Nurobod', 'Нурабадский'),
    d('Oqdaryo', 'Акдарьинский'),
    d('Paxtachi', 'Пахтачийский'),
    d('Payariq', 'Пайарыкский'),
    d('Pastdarg‘om', 'Пастдаргомский'),
    d('Samarqand', 'Самаркандский'),
    d('Toyloq', 'Тайлакский'),
    d('Urgut', 'Ургутский'),
  ],
  sirdaryo: [
    c('Guliston', 'Гулистан'),
    c('Yangiyer', 'Янгиер'),
    c('Shirin', 'Ширин'),
    d('Boyovut', 'Баяутский'),
    d('Guliston', 'Гулистанский'),
    d('Mirzaobod', 'Мирзаабадский'),
    d('Oqoltin', 'Акалтынский'),
    d('Sardoba', 'Сардобинский'),
    d('Sayxunobod', 'Сайхунабадский'),
    d('Sirdaryo', 'Сырдарьинский'),
    d('Xovos', 'Хавастский'),
  ],
  surxondaryo: [
    c('Termiz', 'Термез'),
    d('Angor', 'Ангорский'),
    d('Bandixon', 'Бандиханский'),
    d('Boysun', 'Байсунский'),
    d('Denov', 'Денауский'),
    d('Jarqo‘rg‘on', 'Джаркурганский'),
    d('Muzrabot', 'Музрабадский'),
    d('Oltinsoy', 'Алтынсайский'),
    d('Qiziriq', 'Кизирикский'),
    d('Qumqo‘rg‘on', 'Кумкурганский'),
    d('Sariosiyo', 'Сариасийский'),
    d('Sherobod', 'Шерабадский'),
    d('Sho‘rchi', 'Шурчинский'),
    d('Termiz', 'Термезский'),
    d('Uzun', 'Узунский'),
  ],
  qoraqalpogiston: [
    c('Nukus', 'Нукус'),
    d('Amudaryo', 'Амударьинский'),
    d('Beruniy', 'Берунийский'),
    d('Bo‘zatov', 'Бозатауский'),
    d('Chimboy', 'Чимбайский'),
    d('Ellikqal’a', 'Элликкалинский'),
    d('Kegeyli', 'Кегейлийский'),
    d('Mo‘ynoq', 'Муйнакский'),
    d('Nukus', 'Нукусский'),
    d('Qanliko‘l', 'Канлыкульский'),
    d('Qo‘ng‘irot', 'Кунградский'),
    d('Qorao‘zak', 'Караузякский'),
    d('Shumanay', 'Шуманайский'),
    d('Taxtako‘pir', 'Тахтакупырский'),
    d('To‘rtko‘l', 'Турткульский'),
    d('Xo‘jayli', 'Ходжейлийский'),
    d('Taxiatosh', 'Тахиаташский'),
  ],
};

/** Uzbek Latin → Cyrillic for place names. ‘ marks o‘/g‘, ’ is the tutuq belgisi (ъ). */
export function latnToCyrl(s: string): string {
  const pairs: Array<[RegExp, string]> = [
    [/O[‘'ʻ]/g, 'Ў'],
    [/o[‘'ʻ]/g, 'ў'],
    [/G[‘'ʻ]/g, 'Ғ'],
    [/g[‘'ʻ]/g, 'ғ'],
    [/[’ʼ]/g, 'ъ'],
    [/Sh/g, 'Ш'],
    [/sh/g, 'ш'],
    [/Ch/g, 'Ч'],
    [/ch/g, 'ч'],
    [/Yo/g, 'Ё'],
    [/yo/g, 'ё'],
    [/Yu/g, 'Ю'],
    [/yu/g, 'ю'],
    [/Ya/g, 'Я'],
    [/ya/g, 'я'],
    [/Ye/g, 'Е'],
    [/ye/g, 'е'],
    [/(^|[\s-])E/g, '$1Э'],
    [/(^|[\s-])e/g, '$1э'],
  ];
  let out = s;
  for (const [re, to] of pairs) out = out.replace(re, to);
  const single: Record<string, string> = {
    a: 'а',
    b: 'б',
    d: 'д',
    e: 'е',
    f: 'ф',
    g: 'г',
    h: 'ҳ',
    i: 'и',
    j: 'ж',
    k: 'к',
    l: 'л',
    m: 'м',
    n: 'н',
    o: 'о',
    p: 'п',
    q: 'қ',
    r: 'р',
    s: 'с',
    t: 'т',
    u: 'у',
    v: 'в',
    x: 'х',
    y: 'й',
    z: 'з',
  };
  return [...out]
    .map((ch) => {
      const lower = ch.toLowerCase();
      const mapped = single[lower];
      if (!mapped) return ch;
      return ch === lower ? mapped : mapped.toUpperCase();
    })
    .join('');
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’'ʻʼ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export interface DistrictRow {
  regionSlug: string;
  slug: string;
  kind: Kind;
  name: { 'uz-Latn': string; 'uz-Cyrl': string; ru: string; en: string };
}

export function districtRows(): DistrictRow[] {
  return Object.entries(DISTRICTS).flatMap(([regionSlug, entries]) =>
    entries.map(([uz, ru, kind]) => ({
      regionSlug,
      kind,
      slug: `${regionSlug}--${slugify(uz)}-${kind === 'city' ? 'shahri' : 'tumani'}`,
      name:
        kind === 'city'
          ? {
              'uz-Latn': `${uz} shahri`,
              'uz-Cyrl': `${latnToCyrl(uz)} шаҳри`,
              ru: `г. ${ru}`,
              en: `${uz.replace(/[‘’]/g, "'")} city`,
            }
          : {
              'uz-Latn': `${uz} tumani`,
              'uz-Cyrl': `${latnToCyrl(uz)} тумани`,
              ru: `${ru} район`,
              en: `${uz.replace(/[‘’]/g, "'")} district`,
            },
    })),
  );
}
