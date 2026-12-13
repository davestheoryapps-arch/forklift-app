import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { resources } from './resources';

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    lng: 'en', // always start in English; ContentContext restores a saved choice afterwards
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

export default i18n;
