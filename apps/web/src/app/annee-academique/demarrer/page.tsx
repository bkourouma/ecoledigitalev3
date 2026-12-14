"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Calendar, Users, BookOpen, CheckCircle, AlertCircle, Layers, Pencil, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Label,
  Badge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ecoledigitale/ui";
import {
  useAcademicYears,
  useActiveAcademicYear,
  useCreateAcademicYear,
  useSetActiveAcademicYear,
  useUpdateAcademicYear,
  useDeleteAcademicYear,
} from "@/lib/hooks/use-academic-years";
import {
  useAcademicYearPeriods,
  useCreateAcademicYearPeriod,
  useUpdateAcademicYearPeriod,
  useDeleteAcademicYearPeriod,
  type AcademicYearPeriod,
} from "@/lib/hooks/use-academic-year-periods";
import DatePickerFr from "@/components/DatePickerFr";

const academicYearFormSchema = z.object({
  name: z.string().min(1, tx("screens.common.leNomEstRequis")).max(255, tx("screens.common.leNomEstTropLong")),
});

type AcademicYearFormData = z.infer<typeof academicYearFormSchema>;

const periodFormSchema = z
  .object({
    name: z.string().min(1, tx("screens.common.leNomEstRequis")).max(255, tx("screens.common.leNomEstTropLong")),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, tx("screens.common.formatDeDateInvalideYyyyMm")),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, tx("screens.common.formatDeDateInvalideYyyyMm")),
  })
  .refine((data) => new Date(data.endDate) > new Date(data.startDate), {
    message: tx("screens.common.laDateDeFinDoitEtre"),
    path: ["endDate"],
  });

type PeriodFormData = z.infer<typeof periodFormSchema>;

export default function DemarrerAnneeAcademiquePage() {
  const [showForm, setShowForm] = useState(false);

  const { data: academicYearsData, isLoading: isLoadingYears } = useAcademicYears({ includeStats: true });
  const { data: activeYearData } = useActiveAcademicYear();
  const createAcademicYear = useCreateAcademicYear();
  const setActiveAcademicYear = useSetActiveAcademicYear();
  const updateAcademicYear = useUpdateAcademicYear();
  const deleteAcademicYear = useDeleteAcademicYear();

  const [selectedYearIdForPeriods, setSelectedYearIdForPeriods] = useState<string>("");
  const [periodDialogOpen, setPeriodDialogOpen] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<AcademicYearPeriod | null>(null);
  const [periodForm, setPeriodForm] = useState<PeriodFormData>({
    name: "",
    startDate: "",
    endDate: "",
  });
  const [periodFormError, setPeriodFormError] = useState<string | null>(null);

  const { data: periodsData, isLoading: periodsLoading } = useAcademicYearPeriods(
    selectedYearIdForPeriods || undefined
  );
  const createPeriod = useCreateAcademicYearPeriod();
  const updatePeriod = useUpdateAcademicYearPeriod();
  const deletePeriod = useDeleteAcademicYearPeriod();

  // Edition / Suppression
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<{ id: string; name: string; startDate: string; endDate: string }>({
    id: "",
    name: "",
    startDate: "",
    endDate: "",
  });

  const openEdit = (year: any) => {
    setEditForm({
      id: year.id,
      name: year.name,
      startDate: (year.startDate || "").slice(0, 10),
      endDate: (year.endDate || "").slice(0, 10),
    });
    setEditOpen(true);
  };

  const handleUpdate = async () => {
    try {
      await updateAcademicYear.mutateAsync({
        id: editForm.id,
        data: { name: editForm.name },
      });
      setEditOpen(false);
    } catch (error) {
      console.error("Error updating academic year:", error);
    }
  };

  const handleDelete = async (year: any) => {
    if (year.isActive) return;
    if (!confirm(tx("screens.anneeAcademique.demarrer.page.etesVousSurDeVouloirSupprimer"))) return;
    try {
      await deleteAcademicYear.mutateAsync(year.id);
    } catch (error) {
      console.error("Error deleting academic year:", error);
    }
  };

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<AcademicYearFormData>({
    resolver: zodResolver(academicYearFormSchema),
    defaultValues: {}
  });

  const onSubmit = async (data: AcademicYearFormData) => {
    try {
      await createAcademicYear.mutateAsync({ name: data.name });
      setShowForm(false);
      reset();
    } catch (error) {
      console.error("Error creating academic year:", error);
    }
  };

  const handleSetActive = async (academicYearId: string) => {
    try {
      await setActiveAcademicYear.mutateAsync(academicYearId);
    } catch (error) {
      console.error("Error setting active academic year:", error);
    }
  };

  const academicYears = academicYearsData?.data || [];
  const activeYear = activeYearData?.data;

  useEffect(() => {
    if (academicYears.length === 0) {
      setSelectedYearIdForPeriods("");
      return;
    }
    const stillValid = selectedYearIdForPeriods && academicYears.some((y) => y.id === selectedYearIdForPeriods);
    if (!stillValid) {
      setSelectedYearIdForPeriods(activeYear?.id ?? academicYears[0].id);
    }
  }, [academicYears, activeYear, selectedYearIdForPeriods]);

  const openPeriodDialogCreate = () => {
    setEditingPeriod(null);
    setPeriodForm({ name: "", startDate: "", endDate: "" });
    setPeriodFormError(null);
    setPeriodDialogOpen(true);
  };

  const openPeriodDialogEdit = (p: AcademicYearPeriod) => {
    setEditingPeriod(p);
    setPeriodForm({
      name: p.name,
      startDate: (p.startDate || "").slice(0, 10),
      endDate: (p.endDate || "").slice(0, 10),
    });
    setPeriodFormError(null);
    setPeriodDialogOpen(true);
  };

  const submitPeriod = async () => {
    setPeriodFormError(null);
    const parsed = periodFormSchema.safeParse(periodForm);
    if (!parsed.success) {
      setPeriodFormError(parsed.error.errors[0]?.message ?? tx("screens.anneeAcademique.demarrer.page.donneesInvalides"));
      return;
    }
    if (!selectedYearIdForPeriods) return;
    try {
      if (editingPeriod) {
        await updatePeriod.mutateAsync({
          academicYearId: selectedYearIdForPeriods,
          periodId: editingPeriod.id,
          data: parsed.data,
        });
      } else {
        await createPeriod.mutateAsync({
          academicYearId: selectedYearIdForPeriods,
          data: parsed.data,
        });
      }
      setPeriodDialogOpen(false);
    } catch (e: unknown) {
      setPeriodFormError(e instanceof Error ? e.message : tx("screens.common.uneErreurEstSurvenue"));
    }
  };

  const handleDeletePeriod = async (p: AcademicYearPeriod) => {
    if (!selectedYearIdForPeriods) return;
    if (!confirm(tx("screens.anneeAcademique.demarrer.page.supprimerLaPeriode", { pName: p.name }))) return;
    try {
      await deletePeriod.mutateAsync({ academicYearId: selectedYearIdForPeriods, periodId: p.id });
    } catch (e) {
      console.error(e);
    }
  };

  const periods = periodsData?.data ?? [];

  return (<>
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="font-bold text-foreground mb-2 whitespace-nowrap text-2xl leading-tight md:text-3xl">
          {tx("screens.anneeAcademique.demarrer.page.demarrerAnneeAcademique")}
        </h1>
        <p className="text-gray-600 whitespace-nowrap text-sm md:text-base">
          {tx("screens.anneeAcademique.demarrer.page.gerezLesAnneesAcademiquesEtDefinissez")}
        </p>
      </div>

      {/* Active Academic Year Card */}
      {activeYear ? (
        <Card className="mb-8 border-green-200 bg-green-50">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <CardTitle className="text-green-800">{tx("screens.anneeAcademique.demarrer.page.anneeAcademiqueActive")}</CardTitle>
              </div>
              <Badge variant="default" className="bg-green-600">
                {tx("screens.common.active")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
              <div>
                <p className="text-sm font-medium text-green-700">{tx("screens.common.nom2")}</p>
                <p className="text-lg font-semibold text-green-900">{activeYear.name}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="mb-8 border-orange-200 bg-orange-50">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <AlertCircle className="h-5 w-5 text-orange-600" />
              <CardTitle className="text-orange-800">{tx("screens.common.aucuneAnneeAcademiqueActive2")}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-orange-700">
              {tx("screens.anneeAcademique.demarrer.page.aucuneAnneeAcademiqueNEstActuellement")}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Create New Academic Year */}
      <Card className="mb-8">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{tx("screens.anneeAcademique.demarrer.page.nouvelleAnneeAcademique")}</CardTitle>
              <CardDescription>
                {tx("screens.anneeAcademique.demarrer.page.creezUneNouvelleAnneeAcademiqueLes")}
              </CardDescription>
            </div>
            <Button
              onClick={() => setShowForm(!showForm)}
              className="flex items-center space-x-2"
            >
              <Plus className="h-4 w-4" />
              <span>{tx("screens.anneeAcademique.demarrer.page.nouvelleAnnee")}</span>
            </Button>
          </div>
        </CardHeader>

        {showForm && (
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="name">{tx("screens.anneeAcademique.demarrer.page.nomDeLAnneeAcademique")}</Label>
                  <Input
                    id="name"
                    placeholder="ex: 2024-2025"
                    {...register("name")}
                    className={errors.name ? "border-red-500" : ""}
                  />
                  {errors.name && (
                    <p className="text-sm text-red-600 mt-1">{errors.name.message}</p>
                  )}
                </div>
              </div>

              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowForm(false);
                    reset();
                  }}
                >
                  {tx("screens.common.annuler")}
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? tx("screens.common.creation") : tx("screens.common.creer")}
                </Button>
              </div>
            </form>
          </CardContent>
        )}
      </Card>

      {/* Semestres / Trimestres */}
      <Card className="mb-8">
        <CardHeader>
          <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
            <div className="flex items-start gap-3">
              <Layers className="h-6 w-6 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <CardTitle>{tx("screens.anneeAcademique.demarrer.page.semestreTrimestre")}</CardTitle>
                <CardDescription>
                  {tx("screens.anneeAcademique.demarrer.page.definissezLesPeriodesSemestresOuTrimestres")}
                </CardDescription>
              </div>
            </div>
            <Button
              type="button"
              className="shrink-0"
              onClick={openPeriodDialogCreate}
              disabled={!selectedYearIdForPeriods}
            >
              <Plus className="h-4 w-4 mr-2" />
              {tx("screens.common.ajouter")}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {academicYears.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tx("screens.anneeAcademique.demarrer.page.creezDAbordUneAnneeAcademique")}</p>
          ) : (
            <>
              <div className="max-w-md">
                <Label htmlFor="period-year">{tx("screens.common.anneeAcademique2")}</Label>
                <Select value={selectedYearIdForPeriods} onValueChange={setSelectedYearIdForPeriods}>
                  <SelectTrigger id="period-year" className="mt-1.5">
                    <SelectValue placeholder={tx("screens.common.choisirUneAnnee")} />
                  </SelectTrigger>
                  <SelectContent>
                    {academicYears.map((y) => (
                      <SelectItem key={y.id} value={y.id}>
                        {y.name}
                        {y.isActive ? (" " + tx("screens.anneeAcademique.demarrer.page.active")) : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {periodsLoading ? (
                <p className="text-sm text-muted-foreground py-4">{tx("screens.anneeAcademique.demarrer.page.chargementDesPeriodes")}</p>
              ) : periods.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">
                  {tx("screens.anneeAcademique.demarrer.page.aucunePeriodePourCetteAnneeUtilisez")}
                </p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {periods.map((p) => (
                    <li key={p.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-medium text-foreground">{p.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {txn("screens.anneeAcademique.demarrer.page.duAu", { value: new Date(p.startDate).toLocaleDateString(formatLocale()), value2: new Date(p.endDate).toLocaleDateString(formatLocale()) })}
                        </p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <Button type="button" variant="outline" size="sm" onClick={() => openPeriodDialogEdit(p)}>
                          <Pencil className="h-4 w-4 mr-1" />
                          {tx("screens.common.modifier")}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDeletePeriod(p)}
                          disabled={deletePeriod.isPending}
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          {tx("screens.common.supprimer")}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={periodDialogOpen} onOpenChange={setPeriodDialogOpen}>
        <DialogContent
          className="top-6 translate-y-0"
          onInteractOutside={(event) => {
            const target = event.target as HTMLElement | null;
            if (target?.closest('[data-datepicker-popover="true"]')) {
              event.preventDefault();
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>{editingPeriod ? tx("screens.common.modifierLaPeriode") : tx("screens.common.nouvellePeriode")}</DialogTitle>
            <DialogDescription>
              {tx("screens.anneeAcademique.demarrer.page.exemple1erSemestreTrimestre1Indiquez")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="period-name">{tx("screens.common.nom2")}</Label>
              <Input
                id="period-name"
                placeholder={tx("screens.anneeAcademique.demarrer.page.ex1erSemestre")}
                value={periodForm.name}
                onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })}
                className="mt-1.5"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="period-start">{tx("screens.common.dateDeDebut2")}</Label>
                <DatePickerFr
                  id="period-start"
                  value={periodForm.startDate}
                  onChange={(iso) => setPeriodForm({ ...periodForm, startDate: iso })}
                  usePortal={false}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="period-end">{tx("screens.common.dateDeFin")}</Label>
                <DatePickerFr
                  id="period-end"
                  value={periodForm.endDate}
                  onChange={(iso) => setPeriodForm({ ...periodForm, endDate: iso })}
                  usePortal={false}
                  className="mt-1.5"
                />
              </div>
            </div>
            {periodFormError && <p className="text-sm text-destructive">{periodFormError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPeriodDialogOpen(false)}>
                {tx("screens.common.annuler")}
              </Button>
              <Button
                type="button"
                onClick={submitPeriod}
                disabled={createPeriod.isPending || updatePeriod.isPending}
              >
                {editingPeriod ? tx("screens.common.enregistrer") : tx("screens.common.creer")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Existing Academic Years */}
      <Card>
        <CardHeader>
          <CardTitle>{tx("screens.anneeAcademique.demarrer.page.anneesAcademiquesExistantes")}</CardTitle>
          <CardDescription>
            {tx("screens.anneeAcademique.demarrer.page.listeDeToutesLesAnneesAcademiques")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingYears ? (
            <div className="text-center py-8">
              <p className="text-gray-500">{tx("screens.common.chargement2")}</p>
            </div>
          ) : academicYears.length === 0 ? (
            <div className="text-center py-8">
              <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">{tx("screens.anneeAcademique.demarrer.page.aucuneAnneeAcademiqueTrouvee")}</p>
              <p className="text-sm text-gray-400">{tx("screens.anneeAcademique.demarrer.page.creezVotrePremiereAnneeAcademiquePour")}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {academicYears.map((year) => (
                <div
                  key={year.id}
                  className={`p-4 border rounded-lg ${
                    year.isActive ? 'border-green-200 bg-green-50' : 'border-border bg-card'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">


                        <h3 className={`font-semibold ${year.isActive ? 'text-gray-900 dark:text-gray-100' : 'text-foreground'}`}>
                          {year.name}
                        </h3>
                        {year.isActive && (
                          <Badge variant="default" className="bg-green-600">
                            {tx("screens.common.active")}
                          </Badge>
                        )}
                      </div>
                      <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center space-x-1">
                          <BookOpen className="h-4 w-4" />
                          <span>{txn("screens.anneeAcademique.demarrer.page.classes", { value: year.classCount || 0 })}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Users className="h-4 w-4" />
                          <span>{txn("screens.common.etudiants2", { value: year.studentCount || 0 })}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!year.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSetActive(year.id)}
                          disabled={setActiveAcademicYear.isPending}
                        >
                          {tx("screens.common.activer")}
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => openEdit(year)}>{tx("screens.common.modifier")}</Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDelete(year)}
                        disabled={year.isActive || deleteAcademicYear.isPending}
                        title={year.isActive ? tx("screens.anneeAcademique.demarrer.page.impossibleDeSupprimerLAnneeActive") : undefined}
                      >
                        {tx("screens.common.supprimer")}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>

	      {/* Dialog d'édition */}
	      <Dialog
	        open={editOpen}
	        onOpenChange={(v) => {
	          if (!v) {
	            setEditOpen(false)
	            // évite le warning Chrome sur aria-hidden avec focus retenu
	            setTimeout(() => {
	              const el = document.activeElement as HTMLElement | null
	              el?.blur?.()
	            }, 0)
	          } else {
	            setEditOpen(true)
	          }
	        }}
	      >
	        <DialogContent>
	          <DialogHeader>
	            <DialogTitle>{tx("screens.anneeAcademique.demarrer.page.modifierLAnneeAcademique")}</DialogTitle>
	            <DialogDescription>{tx("screens.anneeAcademique.demarrer.page.mettreAJourLeNom")}</DialogDescription>
	          </DialogHeader>
	          <div className="space-y-4">
	            <div>
	              <Label htmlFor="edit-name">{tx("screens.common.nom2")}</Label>
	              <Input id="edit-name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
	            </div>
	            <div className="flex justify-end gap-2">
	              <Button variant="outline" onClick={() => setEditOpen(false)}>{tx("screens.common.annuler")}</Button>
	              <Button onClick={handleUpdate} disabled={updateAcademicYear.isPending}>{tx("screens.common.mettreAJour")}</Button>
	            </div>
	          </div>
	        </DialogContent>
	      </Dialog>
    </>
  );
}
