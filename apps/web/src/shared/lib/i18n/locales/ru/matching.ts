import type { Dictionary } from '../../types';
import type en from '../en/matching';

export default {
  title: 'Возможные совпадения',
  score: 'Совпадение {{percent}}%',
  breakdown: 'Почему совпадает',
  components: { category: 'Категория', text: 'Описание', location: 'Место', date: 'Дата' },
  reasons: {
    sameCategory: 'Та же категория',
    sameParentCategory: 'Похожая категория',
    similarText: 'Похожее описание ({{percent}}%)',
    sameDistrict: 'Тот же район',
    sameRegion: 'Тот же регион',
    nearby: 'Около {{km}} км друг от друга',
    sameDay: 'В тот же день',
    dateClose: 'Разница {{days}} дн.',
    generic: 'Похожие детали',
  },
  disclaimer: 'Это лишь подсказка. Всегда проверяйте владельца, прежде чем отдавать вещь.',
  dismiss: 'Не то',
  none: 'Совпадений пока нет',
  noneHint: 'Мы сообщим в Telegram, когда появится похожее объявление.',
} satisfies Dictionary<typeof en>;
