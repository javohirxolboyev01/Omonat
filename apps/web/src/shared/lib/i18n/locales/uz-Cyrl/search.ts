import type { Dictionary } from '../../types';
import type en from '../en/search';

export default {
  placeholder: 'Қидириш: телефон, паспорт, калит…',
  clear: 'Қидирувни тозалаш',
  filters: 'Филтрлар',
  reset: 'Тозалаш',
  apply: 'Натижаларни кўрсатиш',
  type: 'Тури',
  status: 'Ҳолати',
  anyCategory: 'Исталган туркум',
  allIn: '“{{name}}” туркумида барчаси',
  dateFrom: 'Дан',
  dateTo: 'Гача',
  withReward: 'Фақат мукофотлилари',
  sort: 'Саралаш',
  sorts: { relevance: 'Мослиги', newest: 'Энг янгилари', eventDate: 'Ҳодиса санаси' },
  resultsCount_one: '{{count}} та натижа',
  resultsCount_other: '{{count}} та натижа',
  noResults: 'Ҳеч нарса топилмади',
  noResultsHint: 'Бошқа сўзлар билан қидиринг ёки баъзи филтрларни олиб ташланг.',
} satisfies Dictionary<typeof en>;
