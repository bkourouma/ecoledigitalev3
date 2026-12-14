"use client";

import { tx } from "@/platform/i18n/tx";
import { useState } from "react";
import { getSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { saveToken } from "@/lib/jwt-storage";
import { activeRoleOf, routeForRole } from "@/lib/role-landing";
import { AuthShell, FormAlert } from "./AuthShell";
import { TextField } from "./fields";
import { explainIamCode } from "./iam-api";
import { useIamSession } from "./useIamSession";

/**
 * Sélecteur d'établissement pour une identité multi-établissements (parent d'élèves dans plusieurs écoles, enseignant
 * vacataire…). Le changement ouvre une NOUVELLE session dans l'établissement choisi et révoque l'ancienne ; la
 * vérification en deux étapes est réévaluée (étape `mfa_required` -> code demandé ici).
 */
export function TenantPage() {
  const router = useRouter();
  const { session, status, update } = useIamSession();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");

  const tenants = session?.tenants ?? [];
  const pending = session?.iamPending;

  const land = async () => {
    const fresh = await getSession();
    const s = fresh as unknown as { jwtToken?: string; requiresRoleSelection?: boolean } | null;
    if (s?.jwtToken) saveToken(s.jwtToken);
    router.replace(s?.requiresRoleSelection ? "/select-role" : routeForRole(activeRoleOf(fresh)));
    router.refresh();
  };

  const choose = async (tenantId: string) => {
    setBusy(tenantId);
    setError("");
    try {
      const updated = (await update({ action: "switch-tenant", tenantId })) as unknown as { iamError?: { code: string; retryAfterSec?: number | null }; iamPending?: unknown; tenantId?: string } | null | undefined;
      if (updated?.iamError) {
        const failure = explainIamCode(updated.iamError.code, updated.iamError.retryAfterSec);
        await update({ action: "clear-error" });
        setError(failure);
        return;
      }
      if (updated?.iamPending) return; // le code MFA est demandé ci-dessous
      await land();
    } finally {
      setBusy(null);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    setBusy("mfa");
    setError("");
    try {
      if (pending.kind === "mfa_enrollment_required") {
        setError(tx("screens.platform.auth.ui.tenantPage.ceRoleExigeLaVerificationEn"));
        return;
      }
      const result = await signIn("iam-mfa", { challengeToken: pending.token, code: code.replace(/\s+/g, ""), redirect: false });
      setCode("");
      if (result?.error) setError(tx("screens.common.codeInvalideVerifiezLHeureDe"));
      else await land();
    } finally {
      setBusy(null);
    }
  };

  if (status !== "authenticated") return <AuthShell title={tx("screens.platform.auth.ui.tenantPage.mesEtablissements")}>{null}</AuthShell>;

  return (
    <AuthShell title={tx("screens.platform.auth.ui.tenantPage.mesEtablissements")} description={tx("screens.platform.auth.ui.tenantPage.choisissezLEtablissementDansLequelTravailler")} wide>
      {error ? <FormAlert>{error}</FormAlert> : null}
      {pending && pending.kind === "mfa_required" ? (
        <form onSubmit={verify} className="space-y-3 rounded-lg border p-4" noValidate>
          <p className="text-sm">{tx("screens.platform.auth.ui.tenantPage.ceChangementDemandeVotreCodeDe")}</p>
          <TextField label={tx("screens.common.codeA6Chiffres")} inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} required />
          <Button type="submit" className="h-11" disabled={busy !== null || code.replace(/\s+/g, "").length !== 6}>
            {tx("screens.common.valider")}
          </Button>
        </form>
      ) : null}
      <ul className="space-y-2" aria-label={tx("screens.platform.auth.ui.tenantPage.etablissements")}>
        {tenants.map((t) => {
          const current = t.id === session?.tenantId;
          return (
            <li key={t.id}>
              <Button type="button" variant={current ? "default" : "outline"} className="h-12 w-full justify-between" disabled={current || busy !== null} onClick={() => void choose(t.id)} aria-current={current ? "true" : undefined}>
                <span className="truncate">{t.name || t.slug}</span>
                <span className="text-xs">{current ? tx("screens.common.actuel") : busy === t.id ? "…" : tx("screens.common.choisir")}</span>
              </Button>
            </li>
          );
        })}
      </ul>
      {tenants.length <= 1 ? <p className="text-sm text-muted-foreground">{tx("screens.platform.auth.ui.tenantPage.votreCompteNAAccesQu")}</p> : null}
    </AuthShell>
  );
}
