"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Badge,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ecoledigitale/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@ecoledigitale/ui";
import {
  ArrowLeft,
  Plus,
  Search,
  Filter,
  Eye,
  Edit,
  Trash2,
  Users,
  Calendar,
  Clock,
  BookOpen,
  CheckCircle,
  XCircle,
  AlertCircle,
} from "lucide-react";
import { useAssignmentInstances } from "@/lib/hooks/use-assignment-instances";
import { useClasses } from "@/lib/hooks/use-classes";
import { useCourses } from "@/lib/hooks/use-courses";

interface AssignmentInstance {
  id: string;
  assignment_id: string;
  class_id: string;
  teacher_id: string;
  academic_year_id: string;
  starts_at: string | null;
  ends_at: string;
  status: 'draft' | 'active' | 'expired';
  duration_minutes: number | null;
  max_attempts: number | null;
  show_results_mode: string;
  late_submission_allowed: boolean;
  late_penalty_percent: number;
  created_at: string;
  updated_at: string;
  // Relations
  assignment_title?: string;
  assignment_type?: string;
  assignment_description?: string;
  class_name?: string;
  course_name?: string;
  course_code?: string;
  teacher_name?: string;
  submissions_count?: number;
  completed_submissions?: number;
}

export default function AssignmentInstancesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [filters, setFilters] = useState({
    class_id: "",
    status: "",
    search: "",
  });

  // Show success message if redirected from assignment creation
  useEffect(() => {
    if (searchParams.get('success') === 'assigned') {
      setShowSuccessMessage(true);
      // Hide message after 5 seconds
      const timer = setTimeout(() => setShowSuccessMessage(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  const { data: instancesData, isLoading, error } = useAssignmentInstances({
    page: 1,
    limit: 50,
    ...filters,
  });

  const { data: classesData } = useClasses({ includeDetails: false });
  const { data: coursesData } = useCourses({});

  const instances = instancesData?.data || [];
  const classes = classesData?.data || [];
  const courses = coursesData?.data || [];

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value === "all" ? "" : value }));
  };

  const getStatusBadge = (instance: AssignmentInstance) => {
    const now = new Date();
    const endsAt = new Date(instance.ends_at);
    const startsAt = instance.starts_at ? new Date(instance.starts_at) : null;

    if (instance.status === 'draft') {
      return <Badge variant="secondary"><Edit className="h-3 w-3 mr-1" />{tx("screens.common.brouillon")}</Badge>;
    }

    if (endsAt < now) {
      return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />{tx("screens.academic.assignments.instances.page.expiree")}</Badge>;
    }

    if (startsAt && startsAt > now) {
      return <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />{tx("screens.common.programmee")}</Badge>;
    }

    return <Badge variant="default"><CheckCircle className="h-3 w-3 mr-1" />{tx("screens.common.active")}</Badge>;
  };

  const getTypeBadge = (type: string) => {
    return type === 'evaluation' ? (
      <Badge variant="default">{tx("screens.common.evaluation")}</Badge>
    ) : (
      <Badge variant="secondary">{tx("screens.common.devoir")}</Badge>
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(formatLocale(), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getProgressInfo = (instance: AssignmentInstance) => {
    const total = instance.submissions_count || 0;
    const completed = instance.completed_submissions || 0;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    
    return { total, completed, percentage };
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Link href="/academic/assignments">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
          </Link>
          <div>
            <h2 className="whitespace-nowrap font-bold text-2xl leading-tight md:text-3xl">{tx("screens.common.chargement2")}</h2>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Link href="/academic/assignments">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
          </Link>
          <div>
            <h2 className="whitespace-nowrap font-bold text-red-600 text-2xl leading-tight md:text-3xl">{tx("screens.common.erreur")}</h2>
            <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
              {tx("screens.academic.assignments.instances.page.impossibleDeChargerLesEvaluationsAssignees")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Success Message */}
      {showSuccessMessage && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            <div>
              <h3 className="text-sm font-medium text-green-800">
                {tx("screens.academic.assignments.instances.page.evaluationAssigneeAvecSucces")}
              </h3>
              <p className="text-sm text-green-700">
                {tx("screens.academic.assignments.instances.page.lEvaluationAEteAssigneeA")}
              </p>
            </div>
            <button
              onClick={() => setShowSuccessMessage(false)}
              className="ml-auto text-green-600 hover:text-green-800"
            >
              <XCircle className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Link href="/academic/assignments">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        </Link>
        <div className="flex-1">
          <h2 className="whitespace-nowrap font-bold text-2xl leading-tight md:text-3xl">{tx("screens.academic.assignments.instances.page.evaluationsAssignees")}</h2>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {tx("screens.academic.assignments.instances.page.gerezToutesLesEvaluationsAssigneesAux")}
          </p>
        </div>
        <Link href="/academic/assignments/assign">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            {tx("screens.academic.assignments.instances.page.nouvelleAssignation")}
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Filter className="h-5 w-5" />
            {tx("screens.common.filtres")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">{tx("screens.common.recherche")}</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={tx("screens.academic.assignments.instances.page.titreDeLEvaluation")}
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">{tx("screens.common.classe")}</label>
              <Select value={filters.class_id} onValueChange={(value) => handleFilterChange('class_id', value)}>
                <SelectTrigger>
                  <SelectValue placeholder={tx("screens.common.toutesLesClasses")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tx("screens.common.toutesLesClasses")}</SelectItem>
                  {classes.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">{tx("screens.common.statut")}</label>
              <Select value={filters.status} onValueChange={(value) => handleFilterChange('status', value)}>
                <SelectTrigger>
                  <SelectValue placeholder={tx("screens.common.tousLesStatuts")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tx("screens.common.tousLesStatuts")}</SelectItem>
                  <SelectItem value="draft">{tx("screens.common.brouillon")}</SelectItem>
                  <SelectItem value="active">{tx("screens.common.active")}</SelectItem>
                  <SelectItem value="expired">{tx("screens.academic.assignments.instances.page.expiree")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button 
                variant="outline" 
                onClick={() => setFilters({ class_id: "", status: "", search: "" })}
                className="w-full"
              >
                {tx("screens.common.reinitialiser")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm text-muted-foreground">{tx("screens.common.total")}</p>
                <p className="text-2xl font-bold">{instances.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm text-muted-foreground">{tx("screens.common.actives")}</p>
                <p className="text-2xl font-bold">
                  {instances.filter(i => {
                    const now = new Date();
                    const endsAt = new Date(i.ends_at);
                    const startsAt = i.starts_at ? new Date(i.starts_at) : null;
                    return i.status !== 'draft' && endsAt >= now && (!startsAt || startsAt <= now);
                  }).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-red-600" />
              <div>
                <p className="text-sm text-muted-foreground">{tx("screens.academic.assignments.instances.page.expirees")}</p>
                <p className="text-2xl font-bold">
                  {instances.filter(i => new Date(i.ends_at) < new Date()).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <Edit className="h-5 w-5 text-gray-600" />
              <div>
                <p className="text-sm text-muted-foreground">{tx("screens.common.brouillons")}</p>
                <p className="text-2xl font-bold">
                  {instances.filter(i => i.status === 'draft').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Instances List */}
      <div className="grid gap-4">
        {instances.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center">
              <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">{tx("screens.academic.assignments.instances.page.aucuneEvaluationAssignee")}</h3>
              <p className="text-muted-foreground mb-4">
                {tx("screens.academic.assignments.instances.page.commencezParAssignerUneEvaluationA")}
              </p>
              <Link href="/academic/assignments/assign">
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  {tx("screens.academic.assignments.instances.page.assignerUneEvaluation")}
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          instances.map((instance) => {
            const progress = getProgressInfo(instance);
            
            return (
              <Card key={instance.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <CardTitle className="text-lg">
                          {instance.assignment_title || tx("screens.academic.assignments.instances.page.titreNonDisponible")}
                        </CardTitle>
                        {instance.assignment_type && getTypeBadge(instance.assignment_type)}
                        {getStatusBadge(instance)}
                      </div>
                      
                      <CardDescription>
                        {instance.assignment_description || tx("screens.common.aucuneDescription")}
                      </CardDescription>
                      
                      <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                        <div className="flex items-center gap-1">
                          <Users className="h-4 w-4" />
                          <span>{instance.class_name || tx("screens.academic.assignments.instances.page.classeInconnue")}</span>
                        </div>
                        
                        <div className="flex items-center gap-1">
                          <BookOpen className="h-4 w-4" />
                          <span>
                            {instance.course_name || tx("screens.common.coursInconnu")} 
                            {instance.course_code && ` (${instance.course_code})`}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          <span>{txn("screens.academic.assignments.instances.page.fin", { ends_at: formatDate(instance.ends_at) })}</span>
                        </div>
                        
                        {instance.starts_at && (
                          <div className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            <span>{txn("screens.academic.assignments.instances.page.debut", { starts_at: formatDate(instance.starts_at) })}</span>
                          </div>
                        )}
                      </div>
                      
                      {/* Progress */}
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">{tx("screens.common.progression")}</span>
                        <span className="font-medium">
                          {txn("screens.academic.assignments.instances.page.soumissions", { completed: progress.completed, progress: progress.total, percentage: progress.percentage })}
                        </span>
                        <div className="flex-1 bg-gray-200 rounded-full h-2 max-w-32">
                          <div 
                            className="bg-blue-600 h-2 rounded-full transition-all"
                            style={{ width: `${progress.percentage}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 ml-4">
                      <Link href={`/academic/evaluations/${instance.assignment_id}`}>
                        <Button variant="outline" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Link>
                      
                      <Button variant="outline" size="sm">
                        <Edit className="h-4 w-4" />
                      </Button>
                      
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>{tx("screens.academic.assignments.instances.page.supprimerLAssignation")}</DialogTitle>
                            <DialogDescription>
                              {tx("screens.academic.assignments.instances.page.etesVousSurDeVouloirSupprimer")}
                            </DialogDescription>
                          </DialogHeader>
                          <DialogFooter>
                            <Button variant="outline">{tx("screens.common.annuler")}</Button>
                            <Button className="bg-red-600 hover:bg-red-700">
                              {tx("screens.common.supprimer")}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
