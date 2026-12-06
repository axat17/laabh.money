import { CardsFile, CategoriesFile, CurrenciesFile, MerchantsFile, Meta } from '../../lib/schema';
import cards from './cards.json';
import categories from './categories.json';
import currencies from './currencies.json';
import merchants from './merchants.json';
import meta from './meta.json';

export const fx = {
  cards: CardsFile.parse(cards), categories: CategoriesFile.parse(categories),
  currencies: CurrenciesFile.parse(currencies), merchants: MerchantsFile.parse(merchants), meta: Meta.parse(meta),
};
