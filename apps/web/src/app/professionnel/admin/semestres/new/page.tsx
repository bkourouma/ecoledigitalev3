"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
} from "@ecoledigitale/ui";
import { ArrowLeft, Loader2, Layers, AlertCircle, Plus, Trash2 } from "lucide-react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { useProgrammes } from "@/lib/hooks/use-programmes";
import { useScrollIntoViewOn } from "@/lib/hooks/use-scroll-into-view-on";
import {
  useEligibleUeForSemestre,
  useCreateProfessionalSemestresBatch,
} from "@/lib/hooks/use-professional-semestres";

/**
 * Création de semestres — Module Professionnel.
 * Flux : choisir une filière → la liste de ses UE s'affiche → pour chaque
 * semestre on saisit un libellé et on coche les UE à y rattacher. On peut
 * créer plusieurs semestres d'un coup (une filière a 3 semestres par défaut).
 */

const LIST_URL = "/professionnel/admin/semestres";

interface SemestreBlock {
  libelle: string;
  selected: Record<string, boolean>;
}

const newBlock = (n: number): SemestreBlock => ({
  libelle: tx("screens.professionnel.admin.semestres.new.page.semestre", { n }),
  selected: {},
});

export default function NewProfessionalSemestrePage() {
  const router = useRouter();
  const [filiereId, setFiliereId] = useState<string>("");
  const [blocks, setBlocks] = useState<SemestreBlock[]>([newBlock(1)]);
  const [error, setError] = useState<string | null>(null);
  // Le bouton est en bas de page, ce message en haut : sans cela,
  // l'erreur s'affiche hors écran et le clic semble sans effet.
  const feedbackRef = useScrollIntoViewOn(error);

  const programmesQuery = useProgrammes();
  const ueQuery = useEligibleUeForSemestre(filiereId || null);
  const createMut = useCreateProfessionalSemestresBatch();

  const filieres: any[] = programmesQuery.data?.data ?? [];
  const ues: any[] = (ueQuery.data as any[]) ?? [];

  function selectFiliere(id: string) {
    setFiliereId(id);
    setBlocks([newBlock(1)]); // changer de filière réinitialise les sélections
  }

  function updateBlock(index: number, patch: Partial<SemestreBlock>) {
    setBlocks((prev) => prev.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  }

  function toggleUe(index: number, ueId: string) {
    setBlocks((prev) =>
      prev.map((b, i) =>
        i === index ? { ...b, selected: { ...b.selected, [ueId]: !b.selected[ueId] } } : b
      )
    );
  }

  function toggleAll(index: number) {
    setBlocks((prev) =>
      prev.map((b, i) => {
        if (i !== index) return b;
        const all = ues.length > 0 && ues.every((u) => b.selected[u.id]);
        const next: Record<string, boolean> = {};
        if (!all) for (const u of ues) next[u.id] = true;
        return { ...b, selected: next };
      })
    );
  }

  function addBlock() {
    setBlocks((prev) => [...prev, newBlock(prev.length + 1)]);
  }

  function removeBlock(index: number) {
    setBlocks((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }

  const selectedIdsOf = (b: SemestreBlock) =>
    Object.entries(b.selected).filter(([, v]) => v).map(([id]) => id);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!filiereId) return setError(tx("screens.common.veuillezSelectionnerUneClasse"));

    const payloadSemestres = blocks
      .map((b) => ({ libelle: b.libelle.trim(), ue_ids: selectedIdsOf(b) }))
      .filter((s) => s.libelle.length > 0 && s.ue_ids.length > 0);

    if (payloadSemestres.length === 0) {
      return setError(
        tx("screens.professionnel.admin.semestres.new.page.chaqueSemestreDoitAvoirUnLibelle")
      );
    }
    if (payloadSemestres.length < blocks.length) {
      return setError(
        tx("screens.professionnel.admin.semestres.new.page.unOuPlusieursSemestresSontIncomplets")
      );
    }
    // Doublons de libellé dans le lot.
    const labels = payloadSemestres.map((s) => s.libelle.toLowerCase());
    if (new Set(labels).size !== labels.length) {
      return setError(tx("screens.professionnel.admin.semestres.new.page.deuxSemestresPortentLeMemeLibelle"));
    }

    try {
      await createMut.mutateAsync({ filiere_id: filiereId, semestres: payloadSemestres });
      router.push(LIST_URL);
    } catch (err: any) {
      setError(err?.message ?? tx("screens.professionnel.admin.semestres.new.page.erreurLorsDeLaCreationDes"));
    }
  }

  const saving = createMut.isPending;

  return (
    <div className="space-y-8 max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Button variant="outline" size="sm" onClick={() => router.push(LIST_URL)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div>
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.professionnel.admin.semestres.new.page.nouveauxSemestres")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {tx("screens.professionnel.admin.semestres.new.page.choisissezUneClassePuisComposezChaque")}
          </p>
        </div>
      </div>

      <div ref={feedbackRef} className="scroll-mt-24" />

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl mx-auto w-full">
        {/* Filière */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>{tx("screens.common.classe")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{tx("screens.common.classe")}</label>
              <SearchableSelect
                value={filiereId}
                onChange={selectFiliere}
                icon={<Layers className="h-4 w-4 text-gray-400" />}
                placeholder={
                  programmesQuery.isLoading ? tx("screens.common.chargement") : tx("screens.common.selectionnerUneClasse")
                }
                options={filieres.map((f) => ({
                  value: f.id,
                  label: `${f.name}${f.code ? ` (${f.code})` : ""}`,
                }))}
              />
            </div>
          </CardContent>
        </Card>

        {/* UE de la filière + blocs semestres */}
        {filiereId && (
          <>
            {ueQuery.isLoading ? (
              <Card className="shadow-lg">
                <CardContent className="flex items-center gap-2 text-sm text-muted-foreground py-6">
                  <Loader2 className="h-4 w-4 animate-spin" /> {tx("screens.common.chargementDesUe")}
                </CardContent>
              </Card>
            ) : ueQuery.isError ? (
              <Card className="shadow-lg">
                <CardContent className="flex items-center gap-2 text-sm text-red-600 py-6">
                  <AlertCircle className="h-4 w-4" />
                  {(ueQuery.error as Error)?.message ?? tx("screens.common.impossibleDeChargerLesUe")}
                </CardContent>
              </Card>
            ) : ues.length === 0 ? (
              <Card className="shadow-lg">
                <CardContent className="text-sm text-muted-foreground py-6">
                  {tx("screens.professionnel.admin.semestres.new.page.aucuneUePourCetteClasseCreez")}
                </CardContent>
              </Card>
            ) : (
              blocks.map((block, index) => {
                const selectedIds = selectedIdsOf(block);
                const allChecked = ues.length > 0 && selectedIds.length === ues.length;
                const totalUv = ues
                  .filter((u) => block.selected[u.id])
                  .reduce((a, u) => a + (u.nb_uv ?? 0), 0);
                return (
                  <Card key={index} className="shadow-lg">
                    <CardHeader>
                      <div className="flex items-center justify-between gap-3">
                        <CardTitle className="text-base">{txn("screens.professionnel.admin.semestres.new.page.semestre2", { value: index + 1 })}</CardTitle>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">
                            {txn("screens.professionnel.admin.semestres.new.page.ueCredit", { selectedIdsLength: selectedIds.length, totalUv, value: totalUv > 1 ? "s" : "" })}
                          </span>
                          {blocks.length > 1 && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => removeBlock(index)}
                              disabled={saving}
                            >
                              <Trash2 className="h-4 w-4 mr-1" /> {tx("screens.common.retirer")}
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-1.5 md:max-w-sm">
                        <label className="text-sm font-medium">{tx("screens.common.libelle2")}</label>
                        <Input
                          value={block.libelle}
                          onChange={(e) => updateBlock(index, { libelle: e.target.value })}
                          placeholder={tx("screens.common.exSemestre1")}
                        />
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-left text-xs uppercase text-muted-foreground border-b">
                            <tr>
                              <th className="py-2 pr-3 w-10">
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 accent-indigo-600 cursor-pointer"
                                  checked={allChecked}
                                  onChange={() => toggleAll(index)}
                                  aria-label={tx("screens.common.toutSelectionner")}
                                />
                              </th>
                              <th className="py-2 pr-3">{tx("screens.common.code")}</th>
                              <th className="py-2 pr-3">UE</th>
                              <th className="py-2 pr-3">{tx("screens.common.credits2")}</th>
                              <th className="py-2 pr-3">ECUE</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ues.map((u) => (
                              <tr
                                key={u.id}
                                className="border-b last:border-0 hover:bg-muted/50 cursor-pointer"
                                onClick={() => toggleUe(index, u.id)}
                              >
                                <td className="py-2 pr-3">
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4 accent-indigo-600 cursor-pointer"
                                    checked={!!block.selected[u.id]}
                                    onChange={() => toggleUe(index, u.id)}
                                    onClick={(e) => e.stopPropagation()}
                                    aria-label={tx("screens.common.selectionner2", { libelle: u.libelle })}
                                  />
                                </td>
                                <td className="py-2 pr-3 font-mono text-xs">{u.code}</td>
                                <td className="py-2 pr-3 font-medium">{u.libelle}</td>
                                <td className="py-2 pr-3">{u.nb_uv ?? 0}</td>
                                <td className="py-2 pr-3">{u.nb_ecue ?? 0}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}

            {ues.length > 0 && (
              <div>
                <Button type="button" variant="outline" onClick={addBlock} disabled={saving}>
                  <Plus className="h-4 w-4 mr-2" /> {tx("screens.professionnel.admin.semestres.new.page.ajouterUnSemestre")}
                </Button>
              </div>
            )}
          </>
        )}

        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(LIST_URL)}
            disabled={saving}
          >
            {tx("screens.common.annuler")}
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? (
              <span className="flex items-center">
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {tx("screens.common.enregistrement2")}
              </span>
            ) : blocks.length > 1 ? (
              tx("screens.professionnel.admin.semestres.new.page.creerLesSemestres", { blocksLength: blocks.length })
            ) : (
              tx("screens.professionnel.admin.semestres.new.page.creerLeSemestre")
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
