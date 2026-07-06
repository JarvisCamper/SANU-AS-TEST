import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import no from "./locales/no.json";
import en from "./locales/en.json";

export const SUPPORTED_LANGUAGES = ["no", "en"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

const getInitialLanguage = (): SupportedLanguage => {
  const storedLanguage = typeof window !== "undefined" ? window.localStorage.getItem("sanu_lang") : null;
  return SUPPORTED_LANGUAGES.includes(storedLanguage as SupportedLanguage) ? (storedLanguage as SupportedLanguage) : "no";
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      no: { translation: no },
      en: { translation: en },
    },
    lng: getInitialLanguage(),
    fallbackLng: "no",
    supportedLngs: SUPPORTED_LANGUAGES,
    detection: {
      // Only use stored choice; default to NO otherwise (no auto browser detection per user preference)
      order: ["localStorage"],
      lookupLocalStorage: "sanu_lang",
      caches: ["localStorage"],
    },
    interpolation: {
      escapeValue: false,
    },
    returnNull: false,
  });

export default i18n;
