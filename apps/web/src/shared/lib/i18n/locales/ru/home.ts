import type { Dictionary } from '../../types';
import type en from '../en/home';

export default {
  greeting: 'Здравствуйте, {{name}}!',
  tagline: 'Потеряли или нашли вещь? Поможем ей вернуться домой.',
  categories: 'Категории',
  recentLost: 'Недавно потеряли',
  recentFound: 'Недавно нашли',
  nearYou: 'Рядом с вами: {{region}}',
  safetyTitle: 'Будьте осторожны',
  safetyText: 'Встречайтесь в людных местах, проверяйте владельца перед передачей вещи и никогда не переводите деньги заранее.',
  safetyMore: 'Советы по безопасности',
} satisfies Dictionary<typeof en>;
