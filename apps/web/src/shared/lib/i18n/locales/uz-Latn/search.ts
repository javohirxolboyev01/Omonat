import type { Dictionary } from '../../types';
import type en from '../en/search';

export default {
  placeholder: 'Qidirish: telefon, pasport, kalit…',
  clear: 'Qidiruvni tozalash',
  filters: 'Filtrlar',
  reset: 'Tozalash',
  apply: 'Natijalarni koʻrsatish',
  type: 'Turi',
  status: 'Holati',
  anyCategory: 'Istalgan turkum',
  allIn: '“{{name}}” turkumida barchasi',
  dateFrom: 'Dan',
  dateTo: 'Gacha',
  withReward: 'Faqat mukofotlilari',
  sort: 'Saralash',
  sorts: { relevance: 'Mosligi', newest: 'Eng yangilari', eventDate: 'Hodisa sanasi' },
  resultsCount_one: '{{count}} ta natija',
  resultsCount_other: '{{count}} ta natija',
  noResults: 'Hech narsa topilmadi',
  noResultsHint: 'Boshqa soʻzlar bilan qidiring yoki baʼzi filtrlarni olib tashlang.',
} satisfies Dictionary<typeof en>;
