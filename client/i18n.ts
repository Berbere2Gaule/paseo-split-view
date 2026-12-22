import { defineTranslations, useTranslation } from "@getpaseo/plugin/client";
import { en } from "./locales/en";
import { es } from "./locales/es";
import { fr } from "./locales/fr";
import { ja } from "./locales/ja";
import { ko } from "./locales/ko";
import { ptBR } from "./locales/pt-BR";
import { ru } from "./locales/ru";
import { zhCN } from "./locales/zh-CN";

export const localeResources = {
  en,
  fr,
  es,
  "pt-BR": ptBR,
  "zh-CN": zhCN,
  ja,
  ko,
  ru,
} as const;

export const messages = defineTranslations({
  resources: localeResources,
});

export function useSplitTranslation() {
  return useTranslation(messages);
}

export type Translate = ReturnType<typeof useSplitTranslation>["t"];
