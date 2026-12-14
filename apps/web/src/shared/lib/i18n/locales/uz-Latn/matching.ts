import type { Dictionary } from '../../types';
import type en from '../en/matching';

export default {
  title: 'Ehtimoliy mosliklar',
  score: '{{percent}}% mos',
  breakdown: 'Nega mos keladi',
  components: { category: 'Turkum', text: 'Tavsif', location: 'Joy', date: 'Sana' },
  reasons: {
    sameCategory: 'Bir xil turkum',
    sameParentCategory: 'Oʻxshash turkum',
    similarText: 'Oʻxshash tavsif ({{percent}}%)',
    sameDistrict: 'Bir xil tuman',
    sameRegion: 'Bir xil viloyat',
    nearby: 'Taxminan {{km}} km masofada',
    sameDay: 'Bir xil kun',
    dateClose: '{{days}} kun farq',
    generic: 'Oʻxshash belgilar',
  },
  disclaimer: 'Bu faqat taklif. Buyumni qaytarishdan oldin egasi ekanini albatta tekshiring.',
  dismiss: 'Bu emas',
  none: 'Hozircha mosliklar yoʻq',
  noneHint: 'Oʻxshash eʼlon paydo boʻlsa, Telegram orqali xabar beramiz.',
} satisfies Dictionary<typeof en>;
