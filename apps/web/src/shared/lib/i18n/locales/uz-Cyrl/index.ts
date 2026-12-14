import type { Resources } from '../../types';
import admin from './admin';
import common from './common';
import conversations from './conversations';
import create from './create';
import errors from './errors';
import help from './help';
import home from './home';
import listing from './listing';
import matching from './matching';
import notifications from './notifications';
import payments from './payments';
import profile from './profile';
import search from './search';
import validation from './validation';

const uzCyrl: Resources = { common, home, listing, create, search, profile, payments, conversations, notifications, matching, admin, errors, validation, help };
export default uzCyrl;
