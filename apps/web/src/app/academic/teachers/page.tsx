"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { SessionProvider } from "next-auth/react";
import { Card, CardContent, Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ecoledigitale/ui";
import { Users, Plus, Search, UserCheck, Loader2, AlertCircle, Eye, Edit, Trash2, FileText, FileType, X, Mail, Phone, Calendar, Award, ChevronLeft, ChevronRight } from "lucide-react";
import { useAllTeachers, useDeleteTeacher } from "@/lib/hooks/use-teachers";
import { Teacher, ContractType, TeacherStatus } from "@ecoledigitale/contracts";
import { openTeachersPdf, downloadTeachersDocx } from "@/lib/utils/teacher-report";
import { ouvrirOngletPdf, POPUP_BLOQUEE } from "@/lib/utils/report-pdf";

/** Tailles de page proposées ; la première est la valeur par défaut. */
const PAGE_SIZES = [10, 50, 100] as const;

function TeachersPageContent() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);

  const { data: teachersData, isLoading, error } = useAllTeachers();
  const deleteTeacherMutation = useDeleteTeacher();
  const teachers = teachersData?.data || [];

  // Filter teachers
  const filteredTeachers = useMemo(() => {
    return teachers.filter((teacher: Teacher) => {
      return searchQuery === "" ||
        `${teacher.firstName} ${teacher.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
        teacher.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        teacher.employeeNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        teacher.specialties?.some(specialty =>
          specialty.toLowerCase().includes(searchQuery.toLowerCase())
        ) ||
        teacher.qualifications?.some(qualification =>
          qualification.toLowerCase().includes(searchQuery.toLowerCase())
        );
    });
  }, [teachers, searchQuery]);

  // Une nouvelle recherche repart de la première page : rester sur la page 5
  // d'un résultat qui n'en compte que 2 afficherait une liste vide.
  useEffect(() => {
    setPage(1);
  }, [searchQuery, pageSize]);

  // Pagination côté client : `useAllTeachers()` charge déjà toutes les fiches et
  // la recherche porte sur des champs (spécialités, qualifications) que l'API ne
  // filtre pas. On découpe donc le résultat filtré plutôt que de paginer côté
  // serveur, ce qui amputerait la recherche.
  const totalPages = Math.max(1, Math.ceil(filteredTeachers.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedTeachers = useMemo(
    () => filteredTeachers.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredTeachers, currentPage, pageSize]
  );
  const firstShown = filteredTeachers.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastShown = Math.min(currentPage * pageSize, filteredTeachers.length);

  const handleView = (teacher: Teacher) => {
    router.push(`/academic/teachers/${teacher.id}`);
  };

  const handleEdit = (teacher: Teacher) => {
    router.push(`/academic/teachers/${teacher.id}/edit`);
  };

  const handleDelete = async (teacher: Teacher) => {
    const confirmMessage = tx("screens.academic.teachers.page.etesVousSurDeVouloirSupprimer", { firstName: teacher.firstName, lastName: teacher.lastName });

    if (window.confirm(confirmMessage)) {
      try {
        await deleteTeacherMutation.mutateAsync(teacher.id);
      } catch (error: any) {
        console.error("Error deleting teacher:", error);
        alert(error?.message || tx("screens.academic.teachers.page.erreurLorsDeLaSuppressionDe"));
      }
    }
  };

  const handleExportToPdf = async () => {
    // L'onglet doit être ouvert dans le geste de clic : ouvert après la
    // composition du document (asynchrone), il serait bloqué comme popup.
    const win = ouvrirOngletPdf();
    if (!win) {
      // Popup bloquée : sans ce contrôle, le PDF serait composé pour rien et
      // l'échec passerait inaperçu (aucune exception n'est levée ici).
      alert(POPUP_BLOQUEE);
      return;
    }
    setIsExportingPdf(true);
    try {
      // Le PDF reprend la liste filtrée affichée, pas seulement la page courante.
      await openTeachersPdf(filteredTeachers, win);
    } catch (error) {
      console.error("Failed to export to PDF:", error);
      alert(tx("screens.academic.teachers.page.erreurLorsDeLaGenerationDu"));
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportToWord = async () => {
    setIsExportingWord(true);
    try {
      // Un .docx ne s'affiche pas dans le navigateur : il est téléchargé.
      await downloadTeachersDocx(filteredTeachers);
    } catch (error) {
      console.error("Failed to export to Word:", error);
      alert(tx("screens.academic.teachers.page.erreurLorsDeLaGenerationDu2"));
    } finally {
      setIsExportingWord(false);
    }
  };

  const getStatusLabel = (status: TeacherStatus) => {
    switch (status) {
      case 'active': return tx("screens.common.actif");
      case 'inactive': return tx("screens.common.inactif");
      case 'suspended': return tx("screens.common.suspendu");
      default: return status;
    }
  };

  const getContractLabel = (contract: ContractType) => {
    switch (contract) {
      case 'permanent': return 'CDI';
      case 'temporary': return 'CDD';
      case 'freelance': return tx("screens.common.vacataire");
      default: return contract;
    }
  };

  if (error) {
    return (
      <div className="space-y-6">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
          <div>
            <h2 className="font-bold whitespace-nowrap text-2xl leading-tight md:text-3xl">{tx("screens.academic.teachers.page.enseignantsEtVacataires")}</h2>
            <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
              {tx("screens.academic.teachers.page.gerezVotreEquipePedagogiqueEtLes")}
            </p>
          </div>
        </div>

        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="h-8 w-8 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-medium">{tx("screens.common.erreurDeChargement")}</h3>
                <p className="text-muted-foreground">
                  {tx("screens.academic.teachers.page.impossibleDeChargerLesEnseignantsVerifiez")}
                </p>
              </div>
              <Button onClick={() => window.location.reload()}>
                {tx("screens.common.reessayer")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
        <div>
          <h1 className="font-bold bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent whitespace-nowrap text-2xl leading-tight md:text-3xl">
            {tx("screens.academic.teachers.page.enseignantsEtVacataires")}
          </h1>
          <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
            {tx("screens.academic.teachers.page.gerezVotreEquipePedagogiqueEtLes")}
          </p>
        </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleExportToPdf}
              disabled={isExportingPdf || filteredTeachers.length === 0}
              className="bg-red-50 border-red-200 hover:bg-red-100 text-red-700 hover:text-red-800 shadow-sm"
            >
              {isExportingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <FileText className="h-4 w-4 mr-2" />
              )}
              PDF
            </Button>
            <Button
              variant="outline"
              onClick={handleExportToWord}
              disabled={isExportingWord || filteredTeachers.length === 0}
              className="bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700 hover:text-blue-800 shadow-sm"
            >
              {isExportingWord ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <FileType className="h-4 w-4 mr-2" />
              )}
              {tx("screens.common.word")}
            </Button>
          <Button
            onClick={() => router.push("/academic/teachers/new")}
            className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white shadow-lg hover:shadow-xl transition-all duration-300"
          >
            <Plus className="h-4 w-4 mr-2" />
            {tx("screens.common.nouvelEnseignant")}
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      {!isLoading && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="bg-gradient-to-br from-orange-500 to-red-600 p-6 rounded-xl text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105">
            <div className="flex items-center justify-between">
                <div>
                <p className="text-white/80 text-sm font-medium">
                  {tx("screens.common.totalEnseignants")}
                </p>
                <p className="text-3xl font-bold mt-1">{teachers.length}</p>
              </div>
              <div className="bg-white/20 p-3 rounded-lg">
                <Users className="h-6 w-6" />
              </div>
            </div>
      </div>

          <div className="bg-gradient-to-br from-amber-500 to-yellow-600 p-6 rounded-xl text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white/80 text-sm font-medium">
                  {tx("screens.common.actifs")}
                </p>
                <p className="text-3xl font-bold mt-1">
                  {teachers.filter(t => t.status === 'active').length}
                </p>
              </div>
              <div className="bg-white/20 p-3 rounded-lg">
                <UserCheck className="h-6 w-6" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-red-500 to-pink-600 p-6 rounded-xl text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white/80 text-sm font-medium">
                  {tx("screens.academic.teachers.page.permanentsCdi")}
                </p>
                <p className="text-3xl font-bold mt-1">
                  {teachers.filter(t => t.contractType === 'permanent').length}
                </p>
              </div>
              <div className="bg-white/20 p-3 rounded-lg">
                <Users className="h-6 w-6" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-orange-400 to-amber-500 p-6 rounded-xl text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white/80 text-sm font-medium">
                  {tx("screens.academic.teachers.page.vacataires")}
                </p>
                <p className="text-3xl font-bold mt-1">
                  {teachers.filter(t => t.contractType === 'freelance').length}
                </p>
              </div>
              <div className="bg-white/20 p-3 rounded-lg">
                <Users className="h-6 w-6" />
              </div>
            </div>
          </div>
      </div>
      )}

      {/* Search Control */}
      <Card className="shadow-lg border-0 bg-gradient-to-br from-gray-50 to-white">
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row gap-4">
          {/* Search Bar */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
                placeholder={tx("screens.academic.teachers.page.rechercherParNomEmailSpecialiteOu")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-10 h-11 border-gray-200 focus:border-orange-500 focus:ring-orange-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Results Count */}
            <div className="flex items-center text-sm text-gray-600 whitespace-nowrap">
              <span className="font-medium">{filteredTeachers.length}</span>
              <span className="ml-1">
                {filteredTeachers.length === 1 ? tx("screens.academic.teachers.page.enseignantTrouve") : tx("screens.academic.teachers.page.enseignantsTrouves")}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Loading State */}
      {isLoading && (
        <Card className="shadow-lg">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="text-center space-y-4">
              <div className="bg-gradient-to-br from-orange-100 to-amber-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto">
                <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
              </div>
              <p className="text-gray-600 text-lg">{tx("screens.common.chargementDesEnseignants")}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Teachers List */}
      {!isLoading && paginatedTeachers.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {paginatedTeachers.map((teacher: Teacher) => (
            <div
              key={teacher.id}
              className="bg-gradient-to-br from-orange-500 via-amber-500 to-yellow-500 p-6 rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 text-white relative overflow-hidden group cursor-pointer"
            >
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-lg">{teacher.firstName} {teacher.lastName}</h3>
                  <div className="flex gap-2">
                    <span className="bg-white/20 px-3 py-1 rounded-full text-sm font-medium">
                      {getStatusLabel(teacher.status)}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 mb-4">
                  {teacher.employeeNumber && (
                    <p className="text-white/90 text-sm">
                      <span className="font-medium">N°:</span> {teacher.employeeNumber}
                    </p>
                  )}
                  <p className="text-white/90 text-sm">
                    <span className="font-medium">{tx("screens.academic.teachers.page.contrat")}</span> {getContractLabel(teacher.contractType)}
                  </p>
                  {teacher.email && (
                    <p className="text-white/90 text-sm flex items-center">
                      <Mail className="w-4 h-4 mr-1" />
                      {teacher.email}
                    </p>
                  )}
                  {teacher.phone && (
                    <p className="text-white/90 text-sm flex items-center">
                      <Phone className="w-4 h-4 mr-1" />
                      {teacher.phone}
                    </p>
                  )}
                  {teacher.hireDate && (
                    <p className="text-white/90 text-sm flex items-center">
                      <Calendar className="w-4 h-4 mr-1" />
                      {txn("screens.common.embaucheLe", { value: new Date(teacher.hireDate).toLocaleDateString(formatLocale()) })}
                    </p>
              )}
                  {teacher.specialties && teacher.specialties.length > 0 && (
                    <p className="text-white/90 text-sm flex items-center">
                      <Award className="w-4 h-4 mr-1" />
                      {teacher.specialties.slice(0, 2).join(', ')}
                      {teacher.specialties.length > 2 && ` +${teacher.specialties.length - 2}`}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="bg-white/20 hover:bg-white/30 text-white border-white/20 hover:border-white/30 transition-all duration-200 p-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleView(teacher);
                    }}
                    title={tx("screens.common.voirLesDetails")}
                  >
                    <Eye className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="bg-white/20 hover:bg-white/30 text-white border-white/20 hover:border-white/30 transition-all duration-200 p-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEdit(teacher);
                    }}
                    title={tx("screens.common.modifier")}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="bg-red-500/20 hover:bg-red-500/40 text-white border-red-300/20 hover:border-red-300/40 transition-all duration-200 p-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(teacher);
                    }}
                    disabled={deleteTeacherMutation.isPending}
                    title={tx("screens.common.supprimer")}
                  >
                    {deleteTeacherMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>

              {/* Decorative background element */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full transform translate-x-16 -translate-y-16 group-hover:scale-110 transition-transform duration-500"></div>
              <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full transform -translate-x-12 translate-y-12 group-hover:scale-110 transition-transform duration-500"></div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {!isLoading && filteredTeachers.length > 0 && (
        <Card className="shadow-lg border-0 bg-gradient-to-br from-gray-50 to-white">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <span className="whitespace-nowrap">{tx("screens.academic.teachers.page.enseignantsParPage")}</span>
                <Select
                  value={String(pageSize)}
                  onValueChange={(value) => setPageSize(Number(value))}
                >
                  <SelectTrigger className="h-9 w-[84px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZES.map((size) => (
                      <SelectItem key={size} value={String(size)}>
                        {size}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="text-sm text-gray-600 whitespace-nowrap">
                {txn("screens.academic.teachers.page.sur", { firstShown, lastShown, filteredTeachersLength: filteredTeachers.length })}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage <= 1}
                  className="border-gray-300"
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  {tx("screens.common.precedent")}
                </Button>
                <span className="text-sm text-gray-600 whitespace-nowrap px-1">
                  {txn("screens.common.page2", { currentPage, totalPages })}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage >= totalPages}
                  className="border-gray-300"
                >
                  {tx("screens.common.suivant")}
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty State - No teachers at all */}
      {!isLoading && teachers.length === 0 && (
        <Card className="shadow-lg">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="text-center space-y-6">
              <div className="bg-gradient-to-br from-orange-100 to-amber-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto">
                <Users className="h-10 w-10 text-orange-600" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">{tx("screens.common.aucunEnseignantTrouve")}</h3>
                <p className="text-gray-600 text-lg">
                  {tx("screens.academic.teachers.page.commencezParCreerVotrePremierEnseignant")}
                </p>
              </div>
              <Button
                onClick={() => router.push("/academic/teachers/new")}
                className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white shadow-lg hover:shadow-xl transition-all duration-300"
              >
                <Plus className="h-4 w-4 mr-2" />
                {tx("screens.academic.teachers.page.creerUnEnseignant")}
              </Button>
            </div>
        </CardContent>
      </Card>
      )}

      {/* Empty State - No filtered results */}
      {!isLoading && teachers.length > 0 && filteredTeachers.length === 0 && (
        <Card className="shadow-lg">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="text-center space-y-6">
              <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-full w-20 h-20 flex items-center justify-center mx-auto">
                <Search className="h-10 w-10 text-gray-500" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">{tx("screens.common.aucunResultatTrouve")}</h3>
                <p className="text-gray-600 text-lg">
                  {tx("screens.academic.teachers.page.aucunEnseignantNeCorrespondAVos")}
                </p>
              </div>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setSearchQuery("")}
                  className="border-gray-300 hover:bg-gray-50"
                >
                  <X className="h-4 w-4 mr-2" />
                  {tx("screens.common.effacerLaRecherche")}
                </Button>
                <Button
                  onClick={() => router.push("/academic/teachers/new")}
                  className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  {tx("screens.common.nouvelEnseignant")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** Assure next-auth/react pour cette route (useTeachers + useSession partagent le même contexte). */
export default function TeachersPage() {
  return (
    <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>
      <TeachersPageContent />
    </SessionProvider>
  );
}
