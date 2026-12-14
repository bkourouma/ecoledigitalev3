"use client";

import { tx } from "@/platform/i18n/tx";
import { useMemo, useState } from "react";
import { Plus, Trash2, Wallet, Building2, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { StatCard } from "@/components/owner/charts/StatCard";
import { formatFcfa } from "@/components/owner/charts/palette";
import { useOwnerFilters } from "@/components/owner/filters/owner-filters-context";
import {
  useOwnerCharges,
  useOwnerChargeCategories,
  useCreateOwnerCharge,
  useUpdateOwnerCharge,
  useDeleteOwnerCharge,
  useOwnerChargeCohortes,
} from "@/lib/hooks/use-owner-charges";
import { SearchableSelect } from "@/components/SearchableSelect";
import type { OwnerCharge } from "@ecoledigitale/contracts";

/**
 * Saisie des charges — le seul écran de l'espace propriétaire où l'on écrit.
 *
 * POURQUOI IL EST ICI, ET PAS AILLEURS
 *
 * La charge se saisit là où elle se lit. La mettre sur une route à part
 * obligerait à quitter la Rentabilité pour corriger le chiffre qu'on vient d'y
 * lire, puis à y revenir pour vérifier — deux navigations pour une correction.
 *
 * LES TROIS NIVEAUX, NOMMÉS À L'ÉCRAN
 *
 * Une charge pèse sur une cohorte, sur une classe entière, ou sur
 * l'établissement. Le troisième niveau n'est JAMAIS réparti entre les classes :
 * il est totalisé à part et affiché en pied. Une marge par filière qui absorbe
 * une quote-part de loyer inventée n'est pas une marge, c'est une opinion — et
 * l'écran doit dire laquelle des deux il montre.
 */

const NIVEAU_LABEL: Record<OwnerCharge["niveau"], string> = {
  get cohorte() { return tx("screens.common.cohorte"); },
  get classe() { return tx("screens.common.classe"); },
  get etablissement() { return tx("screens.common.etablissement"); },
};

const NIVEAU_AIDE: Record<OwnerCharge["niveau"], string> = {
  get cohorte() { return tx("screens.owner.economie.saisieCharges.imputeeACettePromotionSeule"); },
  get classe() { return tx("screens.owner.economie.saisieCharges.imputeeAToutesLesPromotionsDe"); },
  get etablissement() { return tx("screens.owner.economie.saisieCharges.jamaisRepartieEntreLesClasses"); },
};

/**
 * Niveau de rattachement choisi dans le formulaire.
 *
 * « Établissement » est le défaut, et c'est un choix : c'est le cas le plus
 * fréquent (loyer, énergie, salaires administratifs), et c'est le seul qui
 * n'engage aucune imputation. Proposer « Cohorte » d'emblée inviterait à
 * rattacher par réflexe une charge qui ne l'est pas.
 */
type Rattachement = "etablissement" | "classe" | "cohorte";

/** Formulaire vide : la date du jour, parce que c'est le cas courant. */
function vide() {
  return {
    libelle: "",
    montant: "",
    engageLe: new Date().toISOString().slice(0, 10),
    payeLe: "",
    categorieId: "",
    fournisseur: "",
    rattachement: "etablissement" as Rattachement,
    programmeId: "",
    classeNomId: "",
    anneeCharge: "",
  };
}

export function SaisieCharges() {
  const { anneeScolaire, filiereIds, nomClasse, options } = useOwnerFilters();
  const [paye, setPaye] = useState<"tous" | "paye" | "engage">("tous");
  const [form, setForm] = useState(vide());
  const [editId, setEditId] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const filtres = useMemo(
    () => ({
      anneeScolaire,
      filiereIds: filiereIds.length > 0 ? filiereIds : undefined,
      nomClasse,
      paye,
      pageSize: 100,
    }),
    [anneeScolaire, filiereIds, nomClasse, paye]
  );

  const { data, isLoading, error } = useOwnerCharges(filtres);
  const { data: cats } = useOwnerChargeCategories();
  /*
     Les cohortes ne se chargent qu'une fois la classe choisie : sans elle, il
     n'y a rien à demander. La liste peut revenir vide — c'est même le cas
     courant, professional_classe_noms étant déclarative — et le formulaire
     l'explique au lieu de laisser un champ inerte.
  */
  const { data: cohortesData, isLoading: cohortesLoading } = useOwnerChargeCohortes(
    form.rattachement === "cohorte" && form.programmeId ? form.programmeId : null
  );
  const cohortes = cohortesData?.cohortes ?? [];
  const creer = useCreateOwnerCharge();
  const modifier = useUpdateOwnerCharge();
  const supprimer = useDeleteOwnerCharge();

  const enCours = creer.isPending || modifier.isPending;

  function reinitialiser() {
    setForm(vide());
    setEditId(null);
    setErreur(null);
  }

  async function soumettre() {
    setErreur(null);
    const montant = Number(form.montant);
    /*
       Le serveur refuse déjà ces deux cas avec un message rédigé. On les arrête
       ici pour éviter un aller-retour réseau sur une faute de frappe, sans
       dupliquer le RESTE des règles : la cohérence cohorte/classe et l'ordre
       des dates restent arbitrés par l'API, qui seule connaît la base.
    */
    if (!form.libelle.trim()) return setErreur(tx("screens.owner.economie.saisieCharges.leLibelleEstObligatoire"));
    if (!Number.isFinite(montant) || montant <= 0)
      return setErreur(tx("screens.owner.economie.saisieCharges.leMontantDoitEtreSuperieurA"));

    /*
       LE RATTACHEMENT EST EXCLUSIF, et le corps le reflète.

       « Établissement » envoie explicitement null sur les trois champs : sans
       cela, changer un rattachement en modification laisserait l'ancienne
       classe en base, et la charge resterait imputée à une filière qu'on vient
       justement de lui retirer.

       L'exercice n'accompagne QUE la cohorte. Sur les deux autres niveaux, la
       colonne reste nulle et le serveur déduit l'exercice de la date
       d'engagement par pivot septembre — la règle générale, qu'il ne faut pas
       court-circuiter par une valeur d'écran.
    */
    const cohorte = form.rattachement === "cohorte";
    const classe = cohorte || form.rattachement === "classe";
    if (classe && !form.programmeId) return setErreur(tx("screens.owner.economie.saisieCharges.choisissezUneClasse"));
    if (cohorte && !form.classeNomId) return setErreur(tx("screens.owner.economie.saisieCharges.choisissezUneCohorte"));
    if (cohorte && !form.anneeCharge)
      return setErreur(tx("screens.owner.economie.saisieCharges.choisissezLExerciceDeLaCohorte"));

    const body = {
      libelle: form.libelle.trim(),
      montant,
      engageLe: form.engageLe,
      payeLe: form.payeLe || null,
      categorieId: form.categorieId || null,
      fournisseur: form.fournisseur.trim() || null,
      programmeId: classe ? form.programmeId : null,
      classeNomId: cohorte ? form.classeNomId : null,
      anneeScolaire: cohorte ? form.anneeCharge : null,
    };

    try {
      if (editId) await modifier.mutateAsync({ id: editId, body });
      else await creer.mutateAsync(body);
      reinitialiser();
    } catch (e) {
      // Le message vient du serveur et s'adresse au comptable, pas au
      // développeur : on l'affiche tel quel.
      setErreur(e instanceof Error ? e.message : tx("screens.common.enregistrementImpossible2"));
    }
  }

  function editer(c: OwnerCharge) {
    setEditId(c.id);
    setErreur(null);
    setForm({
      libelle: c.libelle,
      montant: String(c.montant),
      engageLe: c.engageLe,
      payeLe: c.payeLe ?? "",
      categorieId: c.categorieId ?? "",
      fournisseur: c.fournisseur ?? "",
      // Le niveau vient du serveur, qui le déduit des colonnes renseignées :
      // le recalculer ici ferait deux sources pour une même règle.
      rattachement: c.niveau,
      programmeId: c.programmeId ?? "",
      classeNomId: c.classeNomId ?? "",
      anneeCharge: c.anneeScolaire ?? "",
    });
  }

  const t = data?.totaux;

  return (
    <div className="space-y-8">
      <OwnerPageHeader
        title={tx("screens.common.charges")}
        question={tx("screens.owner.economie.saisieCharges.quEstCeQueLEcole")}
        precision={tx("screens.owner.economie.saisieCharges.uneChargePorteDeuxDatesCelle")}
      />

      {/* ---- Ce que l'exercice coûte, en engagement et en caisse ---------- */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={tx("screens.owner.economie.saisieCharges.totalDesCharges")}
          value={t ? formatFcfa(t.montant) : "—"}
          hint={t ? tx("screens.owner.economie.saisieCharges.ligneSurLePerimetre", { nombre: t.nombre, value: t.nombre > 1 ? "s" : "" }) : undefined}
          icon={Wallet}
        />
        <StatCard
          label={tx("screens.owner.economie.saisieCharges.dejaDecaisse")}
          value={t ? formatFcfa(t.montantPaye) : "—"}
          hint={tx("screens.owner.economie.saisieCharges.sortiDeLaCaisse")}
        />
        <StatCard
          label={tx("screens.owner.economie.saisieCharges.engageNonPaye")}
          value={t ? formatFcfa(t.montantEngage) : "—"}
          hint={tx("screens.owner.economie.saisieCharges.detteFournisseurACeJour")}
        />
        <StatCard
          label={tx("screens.owner.economie.saisieCharges.chargesDEtablissement")}
          value={t ? formatFcfa(t.montantEtablissement) : "—"}
          hint={tx("screens.owner.economie.saisieCharges.jamaisRepartiesEntreLesClasses")}
          icon={Building2}
        />
      </div>

      {/* ---- Saisie ------------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {editId ? tx("screens.owner.economie.saisieCharges.modifierLaCharge") : tx("screens.owner.economie.saisieCharges.enregistrerUneCharge")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="ch-libelle">{tx("screens.common.libelle2")}</Label>
              <Input
                id="ch-libelle"
                value={form.libelle}
                onChange={(e) => setForm({ ...form, libelle: e.target.value })}
                placeholder={tx("screens.owner.economie.saisieCharges.loyerDeSeptembreCarDeSortie")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ch-montant">{tx("screens.common.montantFcfa")}</Label>
              <Input
                id="ch-montant"
                type="number"
                min={1}
                value={form.montant}
                onChange={(e) => setForm({ ...form, montant: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ch-categorie">{tx("screens.common.categorie")}</Label>
              <Select
                value={form.categorieId || "aucune"}
                onValueChange={(v) => setForm({ ...form, categorieId: v === "aucune" ? "" : v })}
              >
                <SelectTrigger id="ch-categorie">
                  <SelectValue placeholder={tx("screens.owner.economie.saisieCharges.sansCategorie")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="aucune">{tx("screens.owner.economie.saisieCharges.sansCategorie")}</SelectItem>
                  {(cats?.categories ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.libelle}
                      {c.estFixe ? (" " + tx("screens.owner.economie.saisieCharges.fixe")) : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ch-engage">{tx("screens.owner.economie.saisieCharges.engageeLe")}</Label>
              <Input
                id="ch-engage"
                type="date"
                value={form.engageLe}
                onChange={(e) => setForm({ ...form, engageLe: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ch-paye">{tx("screens.owner.economie.saisieCharges.decaisseeLe")}</Label>
              <Input
                id="ch-paye"
                type="date"
                value={form.payeLe}
                onChange={(e) => setForm({ ...form, payeLe: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                {tx("screens.owner.economie.saisieCharges.laisserVideTantQuElleN")}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ch-fournisseur">{tx("screens.owner.economie.saisieCharges.fournisseur")}</Label>
              <Input
                id="ch-fournisseur"
                value={form.fournisseur}
                onChange={(e) => setForm({ ...form, fournisseur: e.target.value })}
              />
            </div>
          </div>

          {erreur && (
            <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {erreur}
            </p>
          )}

          <div className="flex items-center gap-2">
            <Button onClick={soumettre} disabled={enCours}>
              {editId ? <Pencil className="mr-1.5 h-4 w-4" /> : <Plus className="mr-1.5 h-4 w-4" />}
              {enCours ? tx("screens.common.enregistrement2") : editId ? tx("screens.common.mettreAJour") : tx("screens.common.enregistrer")}
            </Button>
            {editId && (
              <Button variant="ghost" onClick={reinitialiser} disabled={enCours}>
                <X className="mr-1.5 h-4 w-4" />
                {tx("screens.common.annuler")}
              </Button>
            )}
          </div>

          {/* ---- Rattachement, en cascade ------------------------------- */}
          <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="ch-niveau">{tx("screens.owner.economie.saisieCharges.cetteChargePeseSur")}</Label>
                <Select
                  value={form.rattachement}
                  onValueChange={(v) =>
                    /*
                       Changer de niveau efface ce que le niveau précédent avait
                       rempli. Garder une classe choisie puis abandonnée la
                       renverrait au serveur, et la charge resterait imputée à
                       une filière que l'utilisateur croit avoir retirée.
                    */
                    setForm({
                      ...form,
                      rattachement: v as Rattachement,
                      programmeId: v === "etablissement" ? "" : form.programmeId,
                      classeNomId: "",
                      anneeCharge: v === "cohorte" ? form.anneeCharge : "",
                    })
                  }
                >
                  <SelectTrigger id="ch-niveau">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="etablissement">
                      {tx("screens.owner.economie.saisieCharges.lEtablissementJamaisRepartie")}
                    </SelectItem>
                    <SelectItem value="classe">{tx("screens.owner.economie.saisieCharges.uneClasseEntiere")}</SelectItem>
                    <SelectItem value="cohorte">{tx("screens.owner.economie.saisieCharges.uneCohortePrecise")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {form.rattachement !== "etablissement" && (
                <div className="space-y-1.5 lg:col-span-2">
                  <Label>{tx("screens.common.classe")}</Label>
                  {/*
                     Recherchable : l'établissement compte quarante et une
                     classes, on ne les parcourt pas à la souris.
                  */}
                  <SearchableSelect
                    value={form.programmeId || "aucune"}
                    onChange={(v) =>
                      setForm({
                        ...form,
                        programmeId: v === "aucune" ? "" : v,
                        // La cohorte dépend de la classe : elle ne survit pas
                        // à son changement.
                        classeNomId: "",
                      })
                    }
                    placeholder={tx("screens.owner.economie.saisieCharges.choisirUneClasse")}
                    searchPlaceholder={tx("screens.common.rechercherUneClasse2")}
                    options={[
                      { value: "aucune", label: tx("screens.owner.economie.saisieCharges.choisirUneClasse") },
                      ...(options?.filieres ?? []).map((f) => ({
                        value: f.id,
                        label: f.name,
                      })),
                    ]}
                  />
                </div>
              )}

              {form.rattachement === "cohorte" && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="ch-cohorte">{tx("screens.common.cohorte")}</Label>
                    <Select
                      value={form.classeNomId || "aucune"}
                      onValueChange={(v) =>
                        setForm({ ...form, classeNomId: v === "aucune" ? "" : v })
                      }
                      disabled={!form.programmeId || cohortesLoading || cohortes.length === 0}
                    >
                      <SelectTrigger id="ch-cohorte">
                        <SelectValue placeholder={tx("screens.owner.economie.saisieCharges.choisirUneCohorte")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="aucune">{tx("screens.owner.economie.saisieCharges.choisirUneCohorte")}</SelectItem>
                        {cohortes.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.nom}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ch-exercice">{tx("screens.owner.economie.saisieCharges.exerciceDeLaCohorte")}</Label>
                    <Select
                      value={form.anneeCharge || "aucun"}
                      onValueChange={(v) =>
                        setForm({ ...form, anneeCharge: v === "aucun" ? "" : v })
                      }
                    >
                      <SelectTrigger id="ch-exercice">
                        <SelectValue placeholder={tx("screens.owner.economie.saisieCharges.choisirUnExercice")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="aucun">{tx("screens.owner.economie.saisieCharges.choisirUnExercice")}</SelectItem>
                        {(options?.anneesScolaires ?? []).map((a) => (
                          <SelectItem key={a} value={a}>
                            {a}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
            </div>

            {/*
               Le cas courant, et il faut le dire : professional_classe_noms est
               déclarative, et la plupart des classes n'y ont aucune ligne. Un
               champ vide sans explication se lit comme une panne.
            */}
            {form.rattachement === "cohorte" &&
              form.programmeId &&
              !cohortesLoading &&
              cohortes.length === 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-500">
                  {tx("screens.owner.economie.saisieCharges.aucuneCohorteNEstDeclareePour")}
                </p>
              )}

            <p className="text-xs text-muted-foreground">
              {form.rattachement === "etablissement"
                ? tx("screens.owner.economie.saisieCharges.uneChargeDEtablissementNEst")
                : form.rattachement === "classe"
                  ? tx("screens.owner.economie.saisieCharges.laChargePeseraSurToutesLes")
                  : tx("screens.owner.economie.saisieCharges.laChargeNePeseraQueSur")}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* ---- Ce qui est déjà saisi --------------------------------------- */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">{tx("screens.owner.economie.saisieCharges.chargesEnregistrees")}</CardTitle>
          <Select value={paye} onValueChange={(v) => setPaye(v as typeof paye)}>
            <SelectTrigger className="w-[210px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="tous">{tx("screens.common.toutes")}</SelectItem>
              <SelectItem value="engage">{tx("screens.owner.economie.saisieCharges.engageesNonPayees")}</SelectItem>
              <SelectItem value="paye">{tx("screens.owner.economie.saisieCharges.dejaDecaissees")}</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          {error ? (
            <p className="py-8 text-center text-sm text-destructive">
              {error instanceof Error ? error.message : tx("screens.common.chargementImpossible2")}
            </p>
          ) : isLoading && !data ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{tx("screens.common.chargement")}</p>
          ) : !data || data.rows.length === 0 ? (
            /*
               Un vide VÉRIDIQUE, et qui le dit. Tant qu'aucune charge n'est
               saisie, la Rentabilité affiche un chiffre d'affaires et refuse le
               mot « marge » : ce message explique le lien entre les deux écrans.
            */
            <div className="py-8 text-center">
              <p className="text-sm text-muted-foreground">
                {tx("screens.owner.economie.saisieCharges.aucuneChargeEnregistreeSurCePerimetre")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {tx("screens.owner.economie.saisieCharges.tantQuAucuneChargeNEst")}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("screens.common.libelle2")}</TableHead>
                  <TableHead>{tx("screens.common.categorie")}</TableHead>
                  <TableHead>{tx("screens.common.niveau")}</TableHead>
                  <TableHead>{tx("screens.owner.economie.saisieCharges.exercice")}</TableHead>
                  <TableHead>{tx("screens.owner.economie.saisieCharges.engagee")}</TableHead>
                  <TableHead>{tx("screens.owner.economie.saisieCharges.decaissee")}</TableHead>
                  <TableHead className="text-right">{tx("screens.common.montant")}</TableHead>
                  <TableHead className="w-[90px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">
                      {c.libelle}
                      {c.fournisseur && (
                        <span className="block text-xs text-muted-foreground">
                          {c.fournisseur}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.categorieLibelle ?? "—"}
                    </TableCell>
                    <TableCell>
                      <span title={NIVEAU_AIDE[c.niveau]}>{NIVEAU_LABEL[c.niveau]}</span>
                      {c.classeNom && (
                        <span className="block text-xs text-muted-foreground">{c.classeNom}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.anneeScolaire ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{c.engageLe}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.payeLe ?? (
                        // Pas un tiret : l'absence de date est une information
                        // comptable, pas une donnée manquante.
                        <span className="text-amber-600 dark:text-amber-500">{tx("screens.owner.economie.saisieCharges.nonPayee")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatFcfa(c.montant)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={tx("screens.owner.economie.saisieCharges.modifier", { libelle: c.libelle })}
                          onClick={() => editer(c)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={tx("screens.owner.economie.saisieCharges.supprimer", { libelle: c.libelle })}
                          disabled={supprimer.isPending}
                          onClick={() => {
                            if (editId === c.id) reinitialiser();
                            supprimer.mutate(c.id);
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {t && t.nombre > 0 && (
            /*
               Les totaux portent sur TOUT le périmètre, pas sur les lignes
               affichées : c'est ce que renvoie l'API, et c'est la seule lecture
               qui ait un sens comptable.
            */
            <div className="mt-4 flex flex-wrap justify-end gap-x-8 gap-y-1 border-t pt-3 text-sm">
              <span className="text-muted-foreground">
                {tx("screens.owner.economie.saisieCharges.cohortes")} <strong className="text-foreground">{formatFcfa(t.montantCohorte)}</strong>
              </span>
              <span className="text-muted-foreground">
                {tx("screens.common.classes")} <strong className="text-foreground">{formatFcfa(t.montantClasse)}</strong>
              </span>
              <span className="text-muted-foreground">
                {tx("screens.common.etablissement")}{" "}
                <strong className="text-foreground">{formatFcfa(t.montantEtablissement)}</strong>
              </span>
              <span className="text-muted-foreground">
                {tx("screens.common.total")} <strong className="text-foreground">{formatFcfa(t.montant)}</strong>
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
