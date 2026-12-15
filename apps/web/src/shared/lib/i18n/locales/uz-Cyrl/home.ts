import type { Dictionary } from '../../types';
import type en from '../en/home';

export default {
  greeting: 'Ассалому алайкум, {{name}}!',
  tagline: 'Бирор нарса йўқотдингизми ёки топиб олдингизми? Уни эгасига қайтарамиз.',
  categories: 'Туркумлар',
  recentLost: 'Яқинда йўқолганлар',
  recentFound: 'Яқинда топиб олинганлар',
  nearYou: 'Сизга яқин: {{region}}',
  safetyTitle: 'Хавфсизлик',
  safetyText: 'Гавжум жойларда учрашинг, буюмни топширишдан олдин эгаси эканини текширинг ва ҳеч қачон олдиндан пул юборманг.',
  safetyMore: 'Хавфсизлик маслаҳатлари',
} satisfies Dictionary<typeof en>;
