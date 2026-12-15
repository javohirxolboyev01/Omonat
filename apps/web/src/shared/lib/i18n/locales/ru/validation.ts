import type { Dictionary } from '../../types';
import type en from '../en/validation';

export default {
  required: 'Обязательное поле',
  invalid: 'Неверное значение',
  tooShort: 'Слишком коротко',
  tooLong: 'Слишком длинно',
  invalidId: 'Выберите значение',
  invalidDate: 'Введите корректную дату',
  dateInFuture: 'Дата не может быть в будущем',
  dateTooOld: 'Дата слишком давняя',
  dateRange: 'Дата окончания должна быть позже даты начала',
  coordinatesPair: 'Местоположение указано не полностью',
  rewardOnlyForLost: 'Вознаграждение можно предложить только за потерянные вещи',
  rewardAmountWithoutReward: 'Включите вознаграждение, чтобы указать сумму',
  emptyUpdate: 'Нечего сохранять',
  reportTarget: 'Выберите, на что вы жалуетесь',
  reasonRequired: 'Укажите причину (не менее 3 символов)',
  weightsSum: 'Сумма весов должна быть равна 1',
  approverRequired: 'Укажите, кто утвердил',
  cardLast4: 'Введите ровно 4 цифры',
  phoneUz: 'Введите 9 цифр после +998',
} satisfies Dictionary<typeof en>;
