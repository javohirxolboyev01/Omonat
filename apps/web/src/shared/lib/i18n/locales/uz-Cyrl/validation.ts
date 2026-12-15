import type { Dictionary } from '../../types';
import type en from '../en/validation';

export default {
  required: 'Бу майдон тўлдирилиши шарт',
  invalid: 'Нотўғри қиймат',
  tooShort: 'Жуда қисқа',
  tooLong: 'Жуда узун',
  invalidId: 'Қийматни танланг',
  invalidDate: 'Тўғри санани киритинг',
  dateInFuture: 'Сана келажакда бўлиши мумкин эмас',
  dateTooOld: 'Сана жуда эски',
  dateRange: 'Тугаш санаси бошланиш санасидан кейин бўлиши керак',
  coordinatesPair: 'Жойлашув тўлиқ эмас',
  rewardOnlyForLost: 'Мукофот фақат йўқолган буюмлар учун таклиф қилинади',
  rewardAmountWithoutReward: 'Миқдор киритиш учун мукофотни ёқинг',
  emptyUpdate: 'Сақлаш учун ўзгариш йўқ',
  reportTarget: 'Нимадан шикоят қилаётганингизни танланг',
  reasonRequired: 'Сабабини ёзинг (камида 3 та белги)',
  weightsSum: 'Вазнлар йиғиндиси 1 га тенг бўлиши керак',
  approverRequired: 'Ким тасдиқлаганини киритинг',
  cardLast4: 'Айнан 4 та рақам киритинг',
  phoneUz: '+998 дан кейин 9 та рақам киритинг',
} satisfies Dictionary<typeof en>;
