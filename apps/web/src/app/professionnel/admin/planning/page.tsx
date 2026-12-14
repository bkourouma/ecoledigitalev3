"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ecoledigitale/ui";
import Link from "next/link";
import {
  Loader2,
  Layers,
  CalendarRange,
  Plus,
  Trash2,
  FileDown,
  Info,
  CheckCircle2,
  Eye,
} from "lucide-react";
import { SearchableSelect } from "@/components/SearchableSelect";
import {
  useEmploiTemps,
  useEmploiTempsEcue,
  useCreateEmploiTempsSlot,
  useDeleteEmploiTempsSlot,
  useNomsWithOpenSessions,
  useSemestresWithOpenSessions,
} from "@/lib/hooks/use-professional-emploi-temps";
import { useClassrooms } from "@/lib/hooks/use-classrooms";
import { downloadEmploiTempsDocx } from "@/lib/emploi-temps-docx";
import { openEmploiTempsPdf } from "@/lib/emploi-temps-pdf";
import { ouvrirOngletPdf, POPUP_BLOQUEE } from "@/lib/utils/report-pdf";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

/**
 * Emploi du temps hebdomadaire — Module Professionnel.
 * On construit une LISTE de créneaux (jour + horaire + ECUE + salle) puis on
 * enregistre tout en une fois. Grille de consultation + export Word.
 */

const JOURS: Record<number, string> = {
  get 1() { return tx("screens.common.lundi"); },
  get 2() { return tx("screens.common.mardi"); },
  get 3() { return tx("screens.common.mercredi"); },
  get 4() { return tx("screens.common.jeudi"); },
  get 5() { return tx("screens.common.vendredi"); },
  get 6() { return tx("screens.common.samedi"); },
};
const DAY_KEYS = [1, 2, 3, 4, 5, 6];
// Plage horaire : 08H–09H … 19H–20H (8h → 20h max).
const HOURS = Array.from({ length: 12 }, (_, i) => i + 8);
const NONE = "__none__";
const pad = (n: number) => String(n).padStart(2, "0");

function teacherName(s: any): string {
  return `${s.first_name ?? ""} ${s.last_name ?? ""}`.trim();
}
function hourOf(t?: string | null): number | null {
  if (!t) return null;
  const h = parseInt(String(t).slice(0, 2), 10);
  return Number.isFinite(h) ? h : null;
}
function fmtDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return isNaN(d.getTime()) ? String(value) : d.toLocaleDateString(formatLocale());
}

// Couleur de fond par UE (fond clair, texte foncé) — stable par clé.
const UE_PALETTE = [
  { bg: "#E0E7FF", border: "#A5B4FC" },
  { bg: "#DCFCE7", border: "#86EFAC" },
  { bg: "#FEF9C3", border: "#FDE047" },
  { bg: "#FCE7F3", border: "#F9A8D4" },
  { bg: "#E0F2FE", border: "#7DD3FC" },
  { bg: "#F3E8FF", border: "#D8B4FE" },
  { bg: "#FFEDD5", border: "#FDBA74" },
  { bg: "#CCFBF1", border: "#5EEAD4" },
  { bg: "#FEE2E2", border: "#FCA5A5" },
  { bg: "#E2E8F0", border: "#CBD5E1" },
];
function ueColor(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return UE_PALETTE[h % UE_PALETTE.length];
}

// Une ligne-créneau en cours de construction (pas encore enregistrée).
type RowDraft = {
  rowId: string;
  ecueKey: string; // `${ue_session_id}|${ecue_id}`
  jour: string; // "1".."5"
  hDebut: string;
  hFin: string;
  salleId: string; // NONE ou id
};

export default function ProfessionalPlanningPage() {
  const [filiereId, setFiliereId] = useState("");
  // Nom de classe choisi : le planning se construit pour ce nom précis.
  const [nomClasse, setNomClasse] = useState("");
  const [semestreId, setSemestreId] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Dates de validité (communes à tous les créneaux saisis).
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  // Liste de créneaux à enregistrer.
  const [rows, setRows] = useState<RowDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const rowIdRef = useRef(0);

  const nomsQuery = useNomsWithOpenSessions();
  const semestresQuery = useSemestresWithOpenSessions(filiereId || null);
  const etQuery = useEmploiTemps(semestreId || null);
  const ecueQuery = useEmploiTempsEcue(semestreId || null);
  const classroomsQuery = useClassrooms({ limit: 100 } as any);
  const createMut = useCreateEmploiTempsSlot();
  const deleteMut = useDeleteEmploiTempsSlot();
  // Créneau enregistré dont la suppression attend confirmation.
  const [slotASupprimer, setSlotASupprimer] = useState<any | null>(null);

  const noms: any[] = (nomsQuery.data as any[]) ?? [];
  const nomKey = filiereId && nomClasse ? `${filiereId}|${nomClasse}` : "";
  const semestres: any[] = useMemo(() => {
    const list = (semestresQuery.data as any[]) ?? [];
    return filiereId
      ? [...list].sort((a, b) => String(a.libelle).localeCompare(String(b.libelle)))
      : [];
  }, [semestresQuery.data, filiereId]);
  const et: any = etQuery.data ?? null;
  const slots: any[] = et?.slots ?? [];
  // Un semestre peut porter plusieurs noms de classe : on ne garde que les
  // ECUE des sessions du nom sélectionné.
  const ecues: any[] = useMemo(() => {
    const list = (ecueQuery.data as any[]) ?? [];
    return nomClasse ? list.filter((e) => e.classe_nom === nomClasse) : list;
  }, [ecueQuery.data, nomClasse]);
  const classrooms: any[] = (classroomsQuery.data as any)?.data ?? [];

  function ecueByKey(key: string) {
    return ecues.find((e) => `${e.ue_session_id}|${e.ecue_id}` === key) ?? null;
  }

  // Pré-remplit les dates avec la période du semestre + vide la saisie en cours.
  useEffect(() => {
    setDateDebut((et?.date_debut ?? "").slice(0, 10));
    setDateFin((et?.date_fin ?? "").slice(0, 10));
    setRows([]);
  }, [et?.date_debut, et?.date_fin, semestreId]);

  // Occupation jour×heure (créneaux ENREGISTRÉS) : plusieurs ECUE par case possibles.
  const occ = useMemo(() => {
    const starts: Record<number, Record<number, any[]>> = {};
    for (let d = 1; d <= 6; d++) starts[d] = {};
    for (const s of slots) {
      const d = Number(s.jour);
      if (d < 1 || d > 6) continue;
      const start = hourOf(s.heure_debut);
      let end = hourOf(s.heure_fin);
      if (start == null || end == null) continue;
      if (end <= start) end = start + 1;
      (starts[d][start] ??= []).push({ ...s, _end: end });
    }
    const map: Record<number, Record<number, any>> = {};
    for (let d = 1; d <= 6; d++) map[d] = {};
    for (let d = 1; d <= 6; d++) {
      for (const startStr of Object.keys(starts[d])) {
        const start = Number(startStr);
        const group = starts[d][start];
        const maxEnd = Math.max(...group.map((g) => g._end));
        map[d][start] = { kind: "start", slots: group, span: Math.max(1, maxEnd - start) };
        for (let h = start + 1; h < maxEnd; h++) if (!map[d][h]) map[d][h] = { kind: "cont" };
      }
    }
    return map;
  }, [slots]);

  /** La valeur reçue est « classeId|nom » : on éclate les deux. */
  function selectNom(key: string) {
    const [classeId, ...reste] = key.split("|");
    setFiliereId(classeId ?? "");
    setNomClasse(reste.join("|"));
    setSemestreId("");
    setRows([]);
  }

  function addRow() {
    rowIdRef.current += 1;
    setRows((prev) => [
      ...prev,
      { rowId: `r-${rowIdRef.current}`, ecueKey: "", jour: "1", hDebut: "8", hFin: "10", salleId: NONE },
    ]);
  }
  function removeRow(rowId: string) {
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
  }
  function updateRow(rowId: string, field: keyof RowDraft, value: string) {
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, [field]: value } : r)));
  }

  /** Même grille que l'export Word, ouverte dans la visionneuse PDF. */
  async function exporterPdf() {
    if (!et) return;
    // L'onglet s'ouvre dans le geste de clic, sinon la popup est bloquée.
    const win = ouvrirOngletPdf();
    if (!win) {
      setError(POPUP_BLOQUEE);
      return;
    }
    try {
      await openEmploiTempsPdf(et, win);
    } catch (err: any) {
      setError(err?.message ?? tx("screens.common.erreurLorsDeLExportPdf"));
    }
  }

  // Enregistre tous les créneaux saisis en une fois.
  async function saveRows() {
    setError(null);
    if (rows.length === 0) return setError(tx("screens.professionnel.admin.planning.page.ajoutezAuMoinsUnCreneau"));
    if (!dateDebut || !dateFin) return setError(tx("screens.professionnel.admin.planning.page.renseignezLaDateDeDebutEt"));
    if (dateFin < dateDebut)
      return setError(tx("screens.professionnel.admin.planning.page.laDateDeFinDoitEtre"));
    for (const r of rows) {
      if (!r.ecueKey) return setError(tx("screens.professionnel.admin.planning.page.chaqueCreneauDoitAvoirUneEcue"));
      if (Number(r.hFin) <= Number(r.hDebut))
        return setError(tx("screens.professionnel.admin.planning.page.surChaqueCreneauLHeureDe"));
    }
    setSaving(true);
    try {
      for (const r of rows) {
        const ec = ecueByKey(r.ecueKey);
        if (!ec) continue;
        await createMut.mutateAsync({
          ue_session_id: ec.ue_session_id,
          ecue_id: ec.ecue_id,
          jour: Number(r.jour),
          heure_debut: `${pad(Number(r.hDebut))}:00`,
          heure_fin: `${pad(Number(r.hFin))}:00`,
          date_debut: dateDebut,
          date_fin: dateFin,
          enseignant_id: ec.enseignant_id ?? null,
          classroom_id: r.salleId === NONE ? null : r.salleId,
        });
      }
      setRows([]);
    } catch (err: any) {
      setError(err?.message ?? tx("screens.professionnel.admin.planning.page.erreurLorsDeLEnregistrementDes"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(s: any) {
    setError(null);
    try {
      await deleteMut.mutateAsync(s.id);
    } catch (err: any) {
      setError(err?.message ?? tx("screens.common.erreurLorsDeLaSuppression3"));
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
        <div>
          <h1 className="font-bold bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent whitespace-nowrap text-2xl leading-tight md:text-3xl">
            {tx("screens.common.emploiDuTemps")}
          </h1>
        </div>
        <div className="flex gap-2">
          <Link href="/professionnel/admin/planning/consultation">
            <Button variant="outline">
              <Eye className="h-4 w-4 mr-2" />
              {tx("screens.common.consulter")}
            </Button>
          </Link>
          <Button
            onClick={exporterPdf}
            disabled={!et || slots.length === 0}
            className="bg-gradient-to-r from-red-500 to-orange-600 hover:from-red-600 hover:to-orange-700 text-white"
          >
            <FileDown className="h-4 w-4 mr-2" />
            {tx("screens.common.exporterEnPdf")}
          </Button>
          <Button
            onClick={() => et && downloadEmploiTempsDocx(et)}
            disabled={!et || slots.length === 0}
            className="bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white"
          >
            <FileDown className="h-4 w-4 mr-2" />
            {tx("screens.common.exporterEnWord")}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Filière + semestre */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>{tx("screens.professionnel.admin.planning.page.classeEtSemestre")}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">{tx("screens.common.nomDeLaClasse")}</label>
            <SearchableSelect
              value={nomKey}
              onChange={selectNom}
              icon={<Layers className="h-4 w-4 text-gray-400" />}
              searchPlaceholder={tx("screens.common.rechercherUnNomDeClasse")}
              placeholder={
                nomsQuery.isLoading
                  ? tx("screens.common.chargement")
                  : noms.length === 0
                    ? tx("screens.professionnel.admin.planning.page.aucuneClasseAvecUneSessionEn")
                    : tx("screens.common.selectionnerUnNomDeClasse")
              }
              options={noms.map((n) => ({
                value: `${n.classe_id}|${n.nom}`,
                label: n.nom,
              }))}
            />
            {nomClasse && (
              <p className="text-xs text-muted-foreground">
                {tx("screens.common.classe4")}{" "}
                {noms.find((n) => `${n.classe_id}|${n.nom}` === nomKey)?.classe_nom ??
                  "—"}
              </p>
            )}
          </div>
          {filiereId && (
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{tx("screens.common.semestre")}</label>
              <SearchableSelect
                value={semestreId}
                onChange={(v) => {
                  setSemestreId(v);
                  setRows([]);
                }}
                icon={<CalendarRange className="h-4 w-4 text-gray-400" />}
                placeholder={
                  semestresQuery.isLoading
                    ? tx("screens.common.chargement")
                    : semestres.length === 0
                    ? tx("screens.common.aucunSemestre")
                    : tx("screens.common.selectionnerUnSemestre")
                }
                options={semestres.map((s) => ({ value: s.id, label: s.libelle }))}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {semestreId && et && (
        <>
          {/* Bandeau période */}
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Info className="h-4 w-4" />
            <span className="font-medium text-foreground">{et.filiere_nom}</span>
            <span>· {et.libelle}</span>
            <span>
              {txn("screens.common.duAu2", { date_debut: fmtDate(et.date_debut), date_fin: fmtDate(et.date_fin) })}
            </span>
          </div>

          {/* Construction des créneaux */}
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="text-base">{tx("screens.professionnel.admin.planning.page.creneauxAEnregistrer")}</CardTitle>
              <CardDescription>
                {tx("screens.professionnel.admin.planning.page.uneLigneUnCreneauLEnseignant")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Dates communes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{tx("screens.common.dateDeDebut2")}</Label>
                  <Input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{tx("screens.common.dateDeFin")}</Label>
                  <Input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} />
                </div>
              </div>

              {/* Lignes-créneaux */}
              {rows.map((r) => {
                const ec = ecueByKey(r.ecueKey);
                return (
                  <div
                    key={r.rowId}
                    className="flex flex-col gap-2 p-3 border rounded-lg bg-gray-50"
                  >
                    <div className="flex flex-col md:flex-row md:items-end gap-3">
                      <div className="min-w-0 flex-[2] space-y-1">
                        <Label className="text-xs font-medium">ECUE</Label>
                        <SearchableSelect
                          value={r.ecueKey}
                          onChange={(v) => updateRow(r.rowId, "ecueKey", v)}
                          placeholder={ecueQuery.isLoading ? tx("screens.common.chargement") : tx("screens.professionnel.admin.planning.page.selectionnerUneEcue")}
                          searchPlaceholder={tx("screens.common.rechercherUneEcue")}
                          options={ecues.map((e) => ({
                            value: `${e.ue_session_id}|${e.ecue_id}`,
                            label: `${e.ecue_code} — ${e.ecue_libelle}`,
                          }))}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <Label className="text-xs font-medium">{tx("screens.common.jour")}</Label>
                        <Select value={r.jour} onValueChange={(v) => updateRow(r.rowId, "jour", v)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(JOURS).map(([k, v]) => (
                              <SelectItem key={k} value={k}>
                                {v}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <Label className="text-xs font-medium">{tx("screens.common.debut")}</Label>
                        <Select value={r.hDebut} onValueChange={(v) => updateRow(r.rowId, "hDebut", v)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {HOURS.map((h) => (
                              <SelectItem key={h} value={String(h)}>
                                {pad(h)}H
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <Label className="text-xs font-medium">{tx("screens.common.fin2")}</Label>
                        <Select value={r.hFin} onValueChange={(v) => updateRow(r.rowId, "hFin", v)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {HOURS.map((h) => h + 1).map((h) => (
                              <SelectItem key={h} value={String(h)}>
                                {pad(h)}H
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <Label className="text-xs font-medium">{tx("screens.common.salle")}</Label>
                        <SearchableSelect
                          value={r.salleId}
                          onChange={(v) => updateRow(r.rowId, "salleId", v)}
                          placeholder="—"
                          searchPlaceholder={tx("screens.professionnel.admin.planning.page.rechercherUneSalle")}
                          options={[
                            { value: NONE, label: tx("screens.common.aucune") },
                            ...classrooms.map((c) => ({ value: c.id, label: c.name })),
                          ]}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => removeRow(r.rowId)}
                        className="shrink-0 text-red-600 hover:bg-red-50"
                        title={tx("screens.professionnel.admin.planning.page.retirerCeCreneau")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {tx("screens.professionnel.admin.planning.page.enseignant")}{" "}
                      <span className={ec && teacherName(ec) ? "text-red-600 font-medium" : ""}>
                        {ec ? teacherName(ec) || tx("screens.professionnel.admin.planning.page.nonAffecte") : "—"}
                      </span>
                    </p>
                  </div>
                );
              })}

              {/* Ajouter une ligne */}
              <Button type="button" variant="outline" className="w-full" onClick={addRow}>
                <Plus className="h-4 w-4 mr-2" />
                {tx("screens.common.ajouterUnCreneau")}
              </Button>

              {/* Enregistrer tout */}
              {rows.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3">
                  <span className="text-sm font-medium text-indigo-900">
                    {txn("screens.professionnel.admin.planning.page.creneauAEnregistrer", { rowsLength: rows.length, value: rows.length > 1 ? "x" : "" })}
                  </span>
                  <Button
                    type="button"
                    onClick={saveRows}
                    disabled={saving}
                    className="bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                    )}
                    {txn("screens.professionnel.admin.planning.page.enregistrerCreneau", { rowsLength: rows.length, value: rows.length > 1 ? "x" : "" })}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Grille emploi du temps (créneaux enregistrés) */}
          <Card className="shadow-lg overflow-hidden">
            <CardContent className="p-0 overflow-x-auto bg-white text-gray-900">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="border border-indigo-700 bg-indigo-600 text-white text-left px-3 py-2 w-32">
                      {tx("screens.common.horaires2")}
                    </th>
                    {DAY_KEYS.map((d) => (
                      <th
                        key={d}
                        className="border border-indigo-700 bg-indigo-600 text-white text-left px-3 py-2"
                      >
                        {JOURS[d].toUpperCase()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {HOURS.map((h) => (
                    <tr key={h}>
                      <td className="border border-gray-300 bg-indigo-50 text-indigo-900 px-3 py-2 font-semibold whitespace-nowrap">
                        {pad(h)}H – {pad(h + 1)}H
                      </td>
                      {DAY_KEYS.map((d) => {
                        const cell = occ[d][h];
                        if (cell?.kind === "cont") return null; // couvert par le rowSpan
                        if (cell?.kind === "start") {
                          const groupSlots: any[] = cell.slots;
                          const first = groupSlots[0];
                          const color = ueColor(first.ue_code || first.ue_libelle || first.ecue_id || "");
                          return (
                            <td
                              key={d}
                              rowSpan={cell.span}
                              className="border border-gray-300 align-top p-1.5"
                              style={{
                                backgroundColor: color.bg,
                                borderLeft: `4px solid ${color.border}`,
                              }}
                            >
                              <div className="flex flex-col gap-1.5">
                                {groupSlots.map((s, idx) => (
                                  <div
                                    key={s.id}
                                    className="flex flex-col items-center text-center gap-0.5 relative group"
                                  >
                                    {idx > 0 && <div className="w-full border-t border-gray-300 mb-1" />}
                                    <button
                                      type="button"
                                      onClick={() => setSlotASupprimer(s)}
                                      className="absolute top-0 right-0 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                      title={tx("screens.common.supprimer")}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                    <span className="font-semibold text-gray-900">{s.ecue_libelle}</span>
                                    <span
                                      className={
                                        teacherName(s)
                                          ? "text-red-700 font-medium"
                                          : "text-gray-500 font-medium"
                                      }
                                    >
                                      {teacherName(s) || tx("screens.common.nonAffecte")}
                                    </span>
                                    {(s.classroom_name || s.classroom_code) && (
                                      <span className="text-blue-700 font-medium">
                                        {s.classroom_name || s.classroom_code}
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </td>
                          );
                        }
                        return (
                          <td key={d} className="border border-gray-300 bg-white px-3 py-2"></td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
      <ConfirmationDialog
        open={slotASupprimer !== null}
        onOpenChange={(open) => {
          if (!open) setSlotASupprimer(null);
        }}
        title={tx("screens.professionnel.admin.planning.page.supprimerCeCreneau")}
        description={
          slotASupprimer
            ? tx("screens.professionnel.admin.planning.page.disparaitraDeLEmploiDuTemps", { value: slotASupprimer.ecue_libelle ?? tx("screens.professionnel.admin.planning.page.ceCours") })
            : ""
        }
        confirmText={tx("screens.common.supprimer")}
        variant="destructive"
        loading={deleteMut.isPending}
        onConfirm={() => {
          const slot = slotASupprimer;
          setSlotASupprimer(null);
          if (slot) void handleDelete(slot);
        }}
      />
    </div>
  );
}
