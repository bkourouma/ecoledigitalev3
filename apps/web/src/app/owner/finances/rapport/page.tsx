"use client";

import { tx } from "@/platform/i18n/tx";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSession } from "next-auth/react";
import { createApiHeaders } from "@/lib/api-utils";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import type { OwnerFinancesPeriod } from "@ecoledigitale/contracts";

const PERIOD_OPTIONS: { value: OwnerFinancesPeriod; label: string }[] = [
  { value: "month", get label() { return tx("screens.common.moisEnCours"); } },
  { value: "quarter", get label() { return tx("screens.owner.finances.rapport.page.trimestreEnCours"); } },
  { value: "year", get label() { return tx("screens.owner.finances.rapport.page.anneeCivileEnCours"); } },
  { value: "academic_year", get label() { return tx("screens.common.anneeScolaire"); } },
];

function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    s.trim()
  );
}

function buildReportQuery(
  format: "pdf" | "csv",
  period: OwnerFinancesPeriod,
  academicYearId?: string,
  cycleId?: string
): string {
  const sp = new URLSearchParams();
  sp.set("format", format);
  sp.set("period", period);
  if (academicYearId) sp.set("academicYearId", academicYearId);
  if (cycleId) sp.set("cycleId", cycleId);
  return sp.toString();
}

export default function OwnerFinancialReportPage() {
  const { data: session } = useSession();
  const [period, setPeriod] = useState<OwnerFinancesPeriod>("month");
  const [academicYearIdInput, setAcademicYearIdInput] = useState("");
  const [cycleIdInput, setCycleIdInput] = useState("");
  const [busy, setBusy] = useState<"pdf" | "csv" | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const { academicYearId, cycleId } = useMemo(() => {
    const ay =
      period === "academic_year" && isUuid(academicYearIdInput)
        ? academicYearIdInput.trim()
        : undefined;
    const c = isUuid(cycleIdInput) ? cycleIdInput.trim() : undefined;
    return { academicYearId: ay, cycleId: c };
  }, [period, academicYearIdInput, cycleIdInput]);

  async function download(format: "pdf" | "csv") {
    setErr(null);
    setBusy(format);
    try {
      const headers = createApiHeaders(session);
      const qs = buildReportQuery(format, period, academicYearId, cycleId);
      const res = await fetch(`/api/v1/owner/reports/financial?${qs}`, { headers });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          (body as { message?: string }).message || tx("screens.owner.finances.rapport.page.erreurLorsDuTelechargement", { status: res.status })
        );
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = format === "csv" ? `rapport-financier-${period}.csv` : `rapport-financier-${period}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : tx("screens.owner.finances.rapport.page.echecDuTelechargement"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-8">
      {/*
        Seul écran de l'espace sans bouton d'export dans son en-tête : il EST le
        générateur. Ses propres boutons vivent plus bas, avec les paramètres qui
        les commandent.
      */}
      <OwnerPageHeader
        title={tx("screens.common.rapports")}
        question={tx("screens.owner.finances.rapport.page.sortirUnDossierFinancierPourLa")}
        precision={tx("screens.owner.finances.rapport.page.exportCsvDonneesTabulairesOuPdf")}
      />

      <div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/owner/finances">{tx("screens.owner.finances.rapport.page.retourAuxEncaissements")}</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.owner.finances.rapport.page.parametresDExport")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label>{tx("screens.common.periode")}</Label>
            <Select
              value={period}
              onValueChange={(v) => setPeriod(v as OwnerFinancesPeriod)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {period === "academic_year" ? (
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="ay-r">{tx("screens.owner.finances.rapport.page.anneeScolaireUuid")}</Label>
              <Input
                id="ay-r"
                placeholder={tx("screens.owner.finances.rapport.page.uuidDeLAnneeScolaire")}
                value={academicYearIdInput}
                onChange={(e) => setAcademicYearIdInput(e.target.value)}
              />
            </div>
          ) : null}
          <div className="space-y-2 md:col-span-3">
            <Label htmlFor="cycle-r">{tx("screens.owner.finances.rapport.page.cycleUuidOptionnel")}</Label>
            <Input
              id="cycle-r"
              value={cycleIdInput}
              onChange={(e) => setCycleIdInput(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2 md:col-span-3">
            <Button
              type="button"
              onClick={() => download("csv")}
              disabled={!!busy || !session}
            >
              {busy === "csv" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  CSV…
                </>
              ) : (
                tx("screens.owner.finances.rapport.page.telechargerCsv")
              )}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => download("pdf")}
              disabled={!!busy || !session}
            >
              {busy === "pdf" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  PDF…
                </>
              ) : (
                tx("screens.common.telechargerPdf")
              )}
            </Button>
          </div>
          {err ? <p className="text-sm text-red-600 md:col-span-3">{err}</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}
