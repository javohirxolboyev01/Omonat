import type { Dictionary } from '../../types';
import type en from '../en/matching';

export default {
  title: 'Эҳтимолий мосликлар',
  score: '{{percent}}% мос',
  breakdown: 'Нега мос келади',
  components: { category: 'Туркум', text: 'Тавсиф', location: 'Жой', date: 'Сана' },
  reasons: {
    sameCategory: 'Бир хил туркум',
    sameParentCategory: 'Ўхшаш туркум',
    similarText: 'Ўхшаш тавсиф ({{percent}}%)',
    sameDistrict: 'Бир хил туман',
    sameRegion: 'Бир хил вилоят',
    nearby: 'Тахминан {{km}} км масофада',
    sameDay: 'Бир хил кун',
    dateClose: '{{days}} кун фарқ',
    generic: 'Ўхшаш белгилар',
  },
  disclaimer: 'Бу фақат таклиф. Буюмни қайтаришдан олдин эгаси эканини албатта текширинг.',
  dismiss: 'Бу эмас',
  none: 'Ҳозирча мосликлар йўқ',
  noneHint: 'Ўхшаш эълон пайдо бўлса, Telegram орқали хабар берамиз.',
} satisfies Dictionary<typeof en>;
