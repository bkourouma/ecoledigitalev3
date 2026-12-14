"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, Button } from "@ecoledigitale/ui";
import {
  ArrowLeft,
  Loader2,
  Eye,
  Edit,
  Layers,
  CalendarRange,
  GraduationCap,
} from "lucide-react";
import { useProfessionalSemestre } from "@/lib/hooks/use-professional-semestres";
import { useProfessionalUeSessionsList } from "@/lib/hooks/use-professional-catalog-admin";

/**
 * Détail des sessions d'un SEMESTRE — Module Professionnel.
 * Affiche, pour un semestre donné, ses sessions regroupées par lot (période),
 * chaque lot listant ses UE avec leurs actions.
 */

const LIST_URL = "/professionnel/admin/sessions";

const STATUT_LABEL: Record<string, string> = {
  get brouillon() { return tx("screens.common.brouillon"); },
  get ouvert() { return tx("screens.common.ouvert"); },
  get complet() { return tx("screens.common.complet"); },
  get en_cours() { return tx("screens.common.enCours"); },
  get termine() { return tx("screens.common.termine"); },
  get annule() { return tx("screens.common.annule"); },
};

const STATUT_CHIP: Record<string, string> = {
  brouillon: "bg-slate-100 text-slate-700",
  ouvert: "bg-green-100 text-green-700",
  complet: "bg-amber-100 text-amber-700",
  en_cours: "bg-blue-100 text-blue-700",
  termine: "bg-gray-200 text-gray-700",
  annule: "bg-red-100 text-red-700",
};

/**
 * Session portée par l'UE de « conduite » (ex. « Conduite (S1) ») : note de
 * semestre transversale. La ligne reste visible pour mémoire, mais sans
 * inscrits (personne ne s'y inscrit) ni actions (rien à affecter ni modifier).
 */
function isConduiteSession(s: any): boolean {
  return String(s?.ue_libelle ?? "").trim().toLowerCase().startsWith("conduite");
}

function fmtDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return isNaN(d.getTime()) ? String(value) : d.toLocaleDateString(formatLocale());
}

function StatCard({
  label,
  value,
  icon: Icon,
  gradient,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ElementType;
  gradient: string;
}) {
  return (
    <div className={`bg-gradient-to-br ${gradient} p-5 rounded-xl text-white shadow-lg`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-white/80 text-xs font-medium">{label}</p>
          <p className="text-2xl font-bold mt-1">{value}</p>
        </div>
        <div className="bg-white/20 p-2.5 rounded-lg">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

export default function SemestreSessionsDetailPage() {
  const router = useRouter();
  const params = useParams();
  const semestreId = String(params?.id ?? "");

  const semestreQuery = useProfessionalSemestre(semestreId || null);
  const sessionsQuery = useProfessionalUeSessionsList(
    semestreId ? { semestre_id: semestreId, pageSize: 500 } : {}
  );

  const semestre: any = semestreQuery.data ?? null;
  const sessions: any[] = sessionsQuery.data?.items ?? [];

  // Regroupe par lot (période + libellé) — un semestre peut avoir plusieurs lots.
  const batches = useMemo(() => {
    const map = new Map<string, any>();
    for (const s of sessions) {
      const suffix = s.ue_code ? ` — ${s.ue_code}` : "";
      const prefix =
        suffix && s.libelle?.endsWith(suffix) ? s.libelle.slice(0, -suffix.length) : s.libelle;
      const key = `${prefix}|${s.date_debut}|${s.date_fin}`;
      let g = map.get(key);
      if (!g) {
        g = { key, title: prefix, date_debut: s.date_debut, date_fin: s.date_fin, statut: s.statut, items: [] as any[] };
        map.set(key, g);
      }
      g.items.push(s);
    }
    return Array.from(map.values());
  }, [sessions]);

  const loading = semestreQuery.isLoading || sessionsQuery.isLoading;
  const totalUv = sessions.reduce((a, s) => a + (s.ue_nb_uv ?? 0), 0);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <Card className="shadow-lg">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-green-600" />
            <p className="text-gray-600 mt-3">{tx("screens.common.chargement")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Button variant="outline" size="sm" onClick={() => router.push(LIST_URL)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            {tx("screens.common.retour")}
          </Button>
          <div>
            <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent leading-tight text-2xl md:text-3xl">
              {txn("screens.professionnel.admin.sessions.semestre.pId.page.classes", { value: semestre?.libelle ?? tx("screens.common.semestre") })}
            </h1>
            <p className="whitespace-nowrap text-muted-foreground flex items-center gap-1.5 text-sm md:text-base">
              <Layers className="h-4 w-4" />
              {semestre?.filiere_nom ?? "—"}
              {semestre?.filiere_code ? (
                <span className="font-mono text-xs">({semestre.filiere_code})</span>
              ) : null}
            </p>
          </div>
        </div>
        <Button
          onClick={() => router.push(`${LIST_URL}/new`)}
          className="bg-gradient-to-r from-green-500 to-blue-600 hover:from-green-600 hover:to-blue-700 text-white"
        >
          {tx("screens.common.ouvrirUneClasse")}
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label={tx("screens.professionnel.admin.sessions.semestre.pId.page.classesUe")} value={sessions.length} icon={CalendarRange} gradient="from-green-500 to-emerald-600" />
        <StatCard label={tx("screens.professionnel.admin.sessions.semestre.pId.page.lots")} value={batches.length} icon={Layers} gradient="from-indigo-500 to-purple-600" />
        <StatCard label={tx("screens.common.credits2")} value={totalUv} icon={GraduationCap} gradient="from-purple-500 to-pink-600" />
      </div>

      {/* Lots de classes */}
      {sessions.length === 0 ? (
        <Card className="shadow-lg">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center space-y-4">
            <div className="bg-gradient-to-br from-green-100 to-blue-100 rounded-full w-16 h-16 flex items-center justify-center">
              <CalendarRange className="h-8 w-8 text-green-600" />
            </div>
            <p className="text-gray-600">{tx("screens.professionnel.admin.sessions.semestre.pId.page.aucuneClasseOuvertePourCeSemestre")}</p>
            <Button
              onClick={() => router.push(`${LIST_URL}/new`)}
              className="bg-gradient-to-r from-green-500 to-blue-600 text-white"
            >
              {tx("screens.professionnel.admin.sessions.semestre.pId.page.creerDesClasses")}
            </Button>
          </CardContent>
        </Card>
      ) : (
        batches.map((b) => (
          <Card key={b.key} className="shadow-lg">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{b.title}</CardTitle>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span>
                    {fmtDate(b.date_debut)} → {fmtDate(b.date_fin)}
                  </span>
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                      STATUT_CHIP[b.statut] ?? "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {STATUT_LABEL[b.statut] ?? b.statut}
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase text-muted-foreground border-b">
                    <tr>
                      <th className="py-2 pr-3">{tx("screens.common.code")}</th>
                      <th className="py-2 pr-3">UE</th>
                      <th className="py-2 pr-3">{tx("screens.common.credits2")}</th>
                      <th className="py-2 pr-3">{tx("screens.common.inscrits")}</th>
                      <th className="py-2 pr-3 text-right">{tx("screens.common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {b.items.map((s: any) => {
                      const conduite = isConduiteSession(s);
                      return (
                        <tr key={s.id} className="border-b last:border-0 hover:bg-muted/50">
                          <td className="py-2 pr-3 font-mono text-xs">{s.ue_code}</td>
                          <td className="py-2 pr-3">{s.ue_libelle}</td>
                          <td className="py-2 pr-3">{s.ue_nb_uv ?? 0}</td>
                          <td className="py-2 pr-3">
                            {conduite ? "" : (s.nb_inscriptions_actives ?? 0)}
                          </td>
                          <td className="py-2 pr-3">
                            {conduite ? null : (
                              <div className="flex gap-1 justify-end">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="p-2"
                                  onClick={() => router.push(`${LIST_URL}/${s.id}`)}
                                  title={tx("screens.professionnel.admin.sessions.semestre.pId.page.voirAffecterLesEnseignants")}
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="p-2"
                                  onClick={() => router.push(`${LIST_URL}/${s.id}/edit`)}
                                  title={tx("screens.common.modifier")}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
