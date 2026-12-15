import type { Dictionary } from '../../types';
import type en from '../en/home';

export default {
  greeting: 'Assalomu alaykum, {{name}}!',
  tagline: 'Biror narsa yoʻqotdingizmi yoki topib oldingizmi? Uni egasiga qaytaramiz.',
  categories: 'Turkumlar',
  recentLost: 'Yaqinda yoʻqolganlar',
  recentFound: 'Yaqinda topib olinganlar',
  nearYou: 'Sizga yaqin: {{region}}',
  safetyTitle: 'Xavfsizlik',
  safetyText: 'Gavjum joylarda uchrashing, buyumni topshirishdan oldin egasi ekanini tekshiring va hech qachon oldindan pul yubormang.',
  safetyMore: 'Xavfsizlik maslahatlari',
} satisfies Dictionary<typeof en>;
