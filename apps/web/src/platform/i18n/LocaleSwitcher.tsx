"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Languages } from "lucide-react";
import { LOCALES, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALE_NATIVE_NAMES, isLocale } from "./config";

/** Sélecteur de langue : mémorise le choix dans un cookie puis recharge les composants serveur (aucun changement d'URL). */
export function LocaleSwitcher({ className }: { className?: string }) {
  const t = useTranslations("locale");
  const current = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function change(next: string) {
    if (!isLocale(next) || next === current) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
    startTransition(() => router.refresh());
  }

  return (
    <label className={className ?? "inline-flex min-h-11 items-center gap-2 px-3 text-sm"}>
      <Languages className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="sr-only">{t("label")}</span>
      <select
        value={current}
        disabled={pending}
        onChange={(e) => change(e.target.value)}
        className="rounded-md border bg-transparent px-2 py-1 text-sm"
        aria-label={t("label")}
      >
        {LOCALES.map((code) => (
          <option key={code} value={code} lang={code === "fr-CI" ? "fr" : code} className="text-black">
            {LOCALE_NATIVE_NAMES[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
