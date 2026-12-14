import type { Dictionary } from '../../types';
import type en from '../en/search';

export default {
  placeholder: 'Поиск: телефон, паспорт, ключи…',
  clear: 'Очистить поиск',
  filters: 'Фильтры',
  reset: 'Сбросить',
  apply: 'Показать результаты',
  type: 'Тип',
  status: 'Статус',
  anyCategory: 'Любая категория',
  allIn: 'Все в «{{name}}»',
  dateFrom: 'С',
  dateTo: 'По',
  withReward: 'Только с вознаграждением',
  sort: 'Сортировка',
  sorts: { relevance: 'По релевантности', newest: 'Сначала новые', eventDate: 'По дате события' },
  resultsCount_one: '{{count}} результат',
  resultsCount_few: '{{count}} результата',
  resultsCount_many: '{{count}} результатов',
  resultsCount_other: '{{count}} результата',
  noResults: 'Ничего не найдено',
  noResultsHint: 'Попробуйте другие слова или уберите часть фильтров.',
} satisfies Dictionary<typeof en>;
