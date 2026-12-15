import type { Dictionary } from '../../types';
import type en from '../en/validation';

export default {
  required: 'Bu maydon toʻldirilishi shart',
  invalid: 'Notoʻgʻri qiymat',
  tooShort: 'Juda qisqa',
  tooLong: 'Juda uzun',
  invalidId: 'Qiymatni tanlang',
  invalidDate: 'Toʻgʻri sanani kiriting',
  dateInFuture: 'Sana kelajakda boʻlishi mumkin emas',
  dateTooOld: 'Sana juda eski',
  dateRange: 'Tugash sanasi boshlanish sanasidan keyin boʻlishi kerak',
  coordinatesPair: 'Joylashuv toʻliq emas',
  rewardOnlyForLost: 'Mukofot faqat yoʻqolgan buyumlar uchun taklif qilinadi',
  rewardAmountWithoutReward: 'Miqdor kiritish uchun mukofotni yoqing',
  emptyUpdate: 'Saqlash uchun oʻzgarish yoʻq',
  reportTarget: 'Nimadan shikoyat qilayotganingizni tanlang',
  reasonRequired: 'Sababini yozing (kamida 3 ta belgi)',
  weightsSum: 'Vaznlar yigʻindisi 1 ga teng boʻlishi kerak',
  approverRequired: 'Kim tasdiqlaganini kiriting',
  cardLast4: 'Aynan 4 ta raqam kiriting',
  phoneUz: '+998 dan keyin 9 ta raqam kiriting',
} satisfies Dictionary<typeof en>;
