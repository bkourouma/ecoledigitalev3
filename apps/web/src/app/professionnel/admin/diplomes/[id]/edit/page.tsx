"use client";

import { tx } from "@/platform/i18n/tx";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, Button, Input, Label, Textarea } from "@ecoledigitale/ui";
import { ArrowLeft, GraduationCap, Loader2, Save } from "lucide-react";
import { useDiploma, useUpdateDiploma } from "@/lib/hooks/use-professional-diplomas";
import { AntSelect } from "@/platform/ui/FormField";

export default function EditDiplomaPage() {
  const router = useRouter();
  const params = useParams();
  const id = (params?.id as string) ?? "";
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ libelle: "", description: "", statut: "actif" });

  const diplomaQuery = useDiploma(id);
  const updateMut = useUpdateDiploma();
  const diploma: any = diplomaQuery.data;

  useEffect(() => {
    if (diploma) {
      setForm({
        libelle: diploma.libelle ?? "",
        description: diploma.description ?? "",
        statut: diploma.statut ?? "actif",
      });
    }
  }, [diploma]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await updateMut.mutateAsync({
        id,
        data: {
          libelle: form.libelle.trim(),
          description: form.description.trim() || null,
          statut: form.statut as "actif" | "inactif",
        },
      });
      router.push(`/professionnel/admin/diplomes/${id}`);
    } catch (err: any) {
      setError(err?.message ?? tx("screens.professionnel.admin.diplomes.pId.edit.page.erreurLorsDeLaMiseA"));
    }
  }

  if (diplomaQuery.isLoading) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <Card className="shadow-lg">
          <CardContent className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Button variant="outline" size="sm" onClick={() => router.push(`/professionnel/admin/diplomes/${id}`)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <h1 className="whitespace-nowrap font-bold flex items-center gap-2 text-2xl leading-tight md:text-3xl">
          <GraduationCap className="h-6 w-6 text-emerald-600" />
          {tx("screens.professionnel.admin.diplomes.pId.edit.page.modifierLeDiplome")}
        </h1>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="font-mono text-base text-muted-foreground">{diploma?.code}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label>{tx("screens.common.libelle2")}</Label>
              <Input
                value={form.libelle}
                onChange={(e) => setForm({ ...form, libelle: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{tx("screens.common.uvRequises")}</Label>
                <Input value={tx("screens.professionnel.admin.diplomes.pId.edit.page.calculeesAutomatiquement", { uvRequired: diploma?.uv_required ?? "—" })} disabled />
                <p className="text-xs text-muted-foreground">
                  {tx("screens.professionnel.admin.diplomes.pId.edit.page.recalculeesAChaqueOuvertureDuDiplome")}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>{tx("screens.common.statut")}</Label>
                <AntSelect
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.statut}
                  onChange={(e) => setForm({ ...form, statut: e.target.value })}
                >
                  <option value="actif">{tx("screens.common.actif")}</option>
                  <option value="inactif">{tx("screens.common.inactif")}</option>
                </AntSelect>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{tx("screens.common.description")}</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={updateMut.isPending}>
                {updateMut.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {tx("screens.common.enregistrer")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
