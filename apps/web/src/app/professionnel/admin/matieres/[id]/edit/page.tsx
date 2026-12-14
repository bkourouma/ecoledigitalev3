"use client";

import { tx } from "@/platform/i18n/tx";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Button,
  Input,
} from "@ecoledigitale/ui";
import { ArrowLeft, Loader2 } from "lucide-react";
import { SubjectMaterialsPanel } from "@/components/professional/SubjectMaterialsPanel";
import {
  useProfessionalEcue,
  useUpdateProfessionalEcue,
} from "@/lib/hooks/use-professional-catalog-admin";

/**
 * Édition d'une ECUE — Module Professionnel (feature 030).
 * Mêmes champs que la création : code, libellé, crédits.
 */

interface EcueFormState {
  code: string;
  libelle: string;
  credits: string;
}

const LIST_URL = "/professionnel/admin/matieres";

export default function EditProfessionalEcuePage() {
  const router = useRouter();
  const params = useParams();
  const ecueId = String(params?.id ?? "");

  const [form, setForm] = useState<EcueFormState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ecueQuery = useProfessionalEcue(ecueId || null);
  const updateMut = useUpdateProfessionalEcue();

  const ecue: any = ecueQuery.data;
  const linkedUe: any[] = ecue?.ue ?? [];

  useEffect(() => {
    if (ecue && !form) {
      setForm({
        code: ecue.code,
        libelle: ecue.libelle,
        credits:
          ecue.credits === null || ecue.credits === undefined ? "" : String(ecue.credits),
      });
    }
  }, [ecue, form]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setError(null);
    try {
      await updateMut.mutateAsync({
        id: ecueId,
        data: {
          code: form.code,
          libelle: form.libelle,
          credits: form.credits.trim() === "" ? null : Number(form.credits),
        },
      });
      router.push(LIST_URL);
    } catch (err: any) {
      setError(err?.message ?? tx("screens.common.erreurLorsDeLEnregistrement2"));
    }
  }

  if (ecueQuery.isLoading || !form) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <Card className="shadow-lg">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-green-600" />
            <p className="text-gray-600 mt-3">{tx("screens.common.chargementDeLEcue")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (ecueQuery.isError) {
    return (
      <div className="max-w-7xl mx-auto p-6 space-y-4">
        <Button variant="outline" size="sm" onClick={() => router.push(LIST_URL)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {(ecueQuery.error as Error)?.message ?? tx("screens.common.ecueIntrouvable")}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto p-6">
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Button variant="outline" size="sm" onClick={() => router.push(LIST_URL)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div>
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.professionnel.admin.matieres.pId.edit.page.modifierLEcue")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {ecue?.code} — {ecue?.libelle}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="max-w-4xl mx-auto w-full space-y-6">
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>{tx("screens.common.informationsDeLEcue")}</CardTitle>
            <CardDescription>
              {linkedUe.length > 0
                ? tx("screens.professionnel.admin.matieres.pId.edit.page.mutualiseeDansUe", { linkedUeLength: linkedUe.length, map: linkedUe
                    .map((u: any) => u.code)
                    .join(", ") })
                : tx("screens.professionnel.admin.matieres.pId.edit.page.cetteEcueNEstEncoreRattachee")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{tx("screens.common.code")}</label>
                  <Input
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder={tx("screens.common.exEcueCompta1")}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{tx("screens.common.libelle2")}</label>
                  <Input
                    value={form.libelle}
                    onChange={(e) => setForm({ ...form, libelle: e.target.value })}
                    placeholder={tx("screens.common.exComptabiliteGenerale")}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{tx("screens.common.credits2")}</label>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    value={form.credits}
                    onChange={(e) => setForm({ ...form, credits: e.target.value })}
                    placeholder={tx("screens.common.ex4")}
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push(LIST_URL)}
                  disabled={updateMut.isPending}
                >
                  {tx("screens.common.annuler")}
                </Button>
                <Button type="submit" disabled={updateMut.isPending}>
                  {updateMut.isPending ? (
                    <span className="flex items-center">
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {tx("screens.common.enregistrement2")}
                    </span>
                  ) : (
                    tx("screens.common.enregistrer")
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Supports de cours (rattachés à l'ECUE) */}
        <div id="supports" className="scroll-mt-24">
          <SubjectMaterialsPanel subjectId={ecueId} canManage canViewStats />
        </div>
      </div>
    </div>
  );
}
