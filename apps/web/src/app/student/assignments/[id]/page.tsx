"use client";

import { tx, txn } from "@/platform/i18n/tx";
import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { redirect } from 'next/navigation';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Button,
  Badge,
  Separator,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@ecoledigitale/ui";
import {
  ArrowLeft,
  FileText,
  Clock,
  Calendar,
  AlertCircle,
  CheckCircle,
  Upload,
  Download,
  Eye,
  Loader2,
  User,
  BookOpen,
  Target,
  Timer,
  Send,
  Edit,
  Save,
} from "lucide-react";
import { useStudentAssignment } from "@/lib/hooks/use-student-data";
import ErrorBoundary from "@/components/ErrorBoundary";
import FileUploadSubmission from "@/components/assignments/FileUploadSubmission";
import TextResponseSubmission from "@/components/assignments/TextResponseSubmission";
import OnlineEvaluationSubmission from "@/components/assignments/OnlineEvaluationSubmission";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import Link from "next/link";
import AssignmentDownloadUnified from '@/components/assignments/AssignmentDownloadUnified';

function StudentAssignmentDetailPageContent() {
  const params = useParams();
  const router = useRouter();
  const { data: session, status } = useSession();
  const assignmentId = params.id as string;

  const { data: assignmentData, isLoading, error } = useStudentAssignment(assignmentId);
  const [submissionStatus, setSubmissionStatus] = useState<'pending' | 'in_progress' | 'submitted' | 'graded'>('pending');

  // Redirect if not authenticated or not student
  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  if (!session) {
    redirect('/login');
  }

  const roles = (session as any)?.roles ?? [];
  const isStudent = Array.isArray(roles) && roles.some((r: string) => ['student', 'Étudiant'].includes(r));

  if (!isStudent) {
    redirect('/');
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-4 mb-6">
            <Link href="/student/assignments">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                {tx("screens.common.retour")}
              </Button>
            </Link>
            <div>
              <div className="h-8 bg-muted rounded w-64 animate-pulse mb-2" />
              <div className="h-4 bg-muted rounded w-32 animate-pulse" />
            </div>
          </div>
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="h-4 bg-muted rounded w-full animate-pulse" />
                  <div className="h-4 bg-muted rounded w-3/4 animate-pulse" />
                  <div className="h-4 bg-muted rounded w-1/2 animate-pulse" />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    // Parse error to determine type
    const errorMessage = error?.message || tx("screens.common.erreurInconnue");
    const is404 = errorMessage.includes('404');
    const is500 = errorMessage.includes('500');
    const is403 = errorMessage.includes('403');
    
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
            <Link href="/student/assignments">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
            </Link>
            <div>
              <h2 className="whitespace-nowrap font-bold text-red-400 text-2xl leading-tight md:text-3xl">
                {is404 ? tx("screens.student.assignments.pId.page.devoirIntrouvable") : is403 ? tx("screens.common.accesRefuse") : tx("screens.common.erreurDeChargement")}
              </h2>
              <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
                {is404 
                  ? tx("screens.student.assignments.pId.page.ceDevoirNExistePasOu") 
                  : is403
                  ? tx("screens.student.assignments.pId.page.vousNAvezPasAccesA")
                  : tx("screens.student.assignments.pId.page.uneErreurSEstProduiteLors")}
              </p>
            </div>
          </div>
          <Card>
            <CardContent className="p-6">
              <div className="text-center">
                <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  {is404 ? tx("screens.student.assignments.pId.page.devoirNonAccessible") : is500 ? tx("screens.student.assignments.pId.page.erreurServeur") : tx("screens.common.erreurDeChargement")}
                </h3>
                <p className="text-muted-foreground mb-4">
                  {is404 
                    ? tx("screens.student.assignments.pId.page.ceDevoirNExistePasOu2") 
                    : is500
                    ? tx("screens.student.assignments.pId.page.uneErreurSEstProduiteSur")
                    : error?.message || tx("screens.student.assignments.pId.page.uneErreurSEstProduiteLors2")}
                </p>
                <div className="flex gap-3 justify-center">
                  <Link href="/student/assignments">
                    <Button variant="outline">
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      {tx("screens.student.assignments.pId.page.retourAuxDevoirs")}
                    </Button>
                  </Link>
                  {!is404 && (
                    <Button onClick={() => window.location.reload()}>
                      <Loader2 className="h-4 w-4 mr-2" />
                      {tx("screens.common.reessayer")}
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!assignmentData?.data) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
            <Link href="/student/assignments">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
            </Link>
            <div>
              <h2 className="whitespace-nowrap font-bold text-foreground text-2xl leading-tight md:text-3xl">{tx("screens.student.assignments.pId.page.devoirIntrouvable")}</h2>
              <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">{tx("screens.student.assignments.pId.page.ceDevoirNExistePasOu3")}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const assignment = assignmentData.data;

  // Handle submission status changes
  const handleSubmissionChange = (submission: any) => {
    if (submission?.status) {
      setSubmissionStatus(submission.status);
    }
  };

  // Helper functions
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <Badge variant="outline" className="border-amber-500/40 bg-amber-500/15 text-amber-200">
            {tx("screens.common.enAttente2")}
          </Badge>
        );
      case 'in_progress':
        return (
          <Badge variant="outline" className="border-sky-500/40 bg-sky-500/15 text-sky-200">
            {tx("screens.common.enCours")}
          </Badge>
        );
      case 'submitted':
        return (
          <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/15 text-emerald-200">
            {tx("screens.common.soumis")}
          </Badge>
        );
      case 'graded':
        return (
          <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
            {tx("screens.common.note2")}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="border-border bg-muted/50 text-muted-foreground">
            {status}
          </Badge>
        );
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'high':
        return <Badge variant="destructive">{tx("screens.student.assignments.pId.page.prioriteElevee")}</Badge>;
      case 'medium':
        return (
          <Badge variant="outline" className="border-amber-500/40 bg-amber-500/15 text-amber-200">
            {tx("screens.student.assignments.pId.page.prioriteMoyenne")}
          </Badge>
        );
      case 'low':
        return (
          <Badge variant="outline" className="border-border bg-muted/50 text-muted-foreground">
            {tx("screens.student.assignments.pId.page.prioriteFaible")}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="border-border bg-muted/50 text-muted-foreground">
            {priority}
          </Badge>
        );
    }
  };

  const getSubmissionTypeBadge = (type: string) => {
    switch (type) {
      case 'file':
        return (
          <Badge variant="outline" className="border-violet-500/40 bg-violet-500/15 text-violet-200">
            <Upload className="h-3 w-3 mr-1 shrink-0" />
            {tx("screens.common.fichier")}
          </Badge>
        );
      case 'text':
        return (
          <Badge variant="outline" className="border-sky-500/40 bg-sky-500/15 text-sky-200">
            <Edit className="h-3 w-3 mr-1 shrink-0" />
            {tx("screens.student.assignments.pId.page.texte")}
          </Badge>
        );
      case 'online':
        return (
          <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/15 text-emerald-200">
            <Eye className="h-3 w-3 mr-1 shrink-0" />
            {tx("screens.common.enLigne")}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="border-border bg-muted/50 text-muted-foreground">
            {type}
          </Badge>
        );
    }
  };

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), 'PPP à HH:mm', { locale: fr });
    } catch {
      return dateString;
    }
  };

  const isOverdue = () => {
    if (!assignment.due_date) return false;
    return new Date() > new Date(assignment.due_date);
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3 sm:items-start sm:justify-between">
          <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
            <Link href="/student/assignments" className="shrink-0">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                {tx("screens.common.retour")}
              </Button>
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2">
                <h1 className="whitespace-nowrap font-bold text-foreground leading-tight text-2xl md:text-3xl">{assignment.title}</h1>
                {getStatusBadge(assignment.status)}
                {getPriorityBadge(assignment.priority)}
              </div>
              <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                <div className="flex items-center gap-1 min-w-0">
                  <BookOpen className="h-4 w-4 shrink-0" />
                  <span className="truncate">{assignment.course.name} ({assignment.course.code})</span>
                </div>
                <div className="flex items-center gap-1 min-w-0">
                  <User className="h-4 w-4 shrink-0" />
                  <span className="truncate">{assignment.instructor.first_name} {assignment.instructor.last_name}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground mb-1">
              <Calendar className="h-4 w-4 shrink-0" />
              <span>{txn("screens.student.assignments.pId.page.echeance", { due_date: formatDate(assignment.due_date) })}</span>
              {isOverdue() && <AlertCircle className="h-4 w-4 text-red-400 shrink-0" aria-label={tx("screens.common.enRetard2")} />}
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Target className="h-4 w-4 shrink-0" />
              <span>{txn("screens.student.assignments.pId.page.points", { max_points: assignment.max_points })}</span>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="details" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 bg-muted/50">
            <TabsTrigger value="details" className="data-[state=active]:text-foreground">{tx("screens.common.details")}</TabsTrigger>
            <TabsTrigger value="submission" className="data-[state=active]:text-foreground">{tx("screens.student.assignments.pId.page.maSoumission")}</TabsTrigger>
            <TabsTrigger value="feedback" className="data-[state=active]:text-foreground">{tx("screens.student.assignments.pId.page.feedback")}</TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="space-y-6">
            {/* Assignment Details */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <FileText className="h-5 w-5 text-emerald-400 shrink-0" />
                  {tx("screens.student.assignments.pId.page.descriptionDuDevoir")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-foreground/90 whitespace-pre-wrap">
                  {assignment.description || tx("screens.common.aucuneDescriptionFournie")}
                </p>
                
                {/* Subject Content for PDF assignments */}
                {assignment.submission_type === 'homework' && assignment.subject_content && (
                  <div className="mt-4 p-4 rounded-lg border border-sky-500/30 bg-sky-500/10">
                    <h4 className="font-medium text-sky-200 mb-2">{tx("screens.common.sujetDuDevoir")}</h4>
                    <p className="text-foreground/90 whitespace-pre-wrap">{assignment.subject_content}</p>
                  </div>
                )}
                
                {/* PDF Document for homework assignments */}
                {assignment.submission_type === 'homework' && assignment.subject_document_url && (
                  <div className="mt-4 p-4 rounded-lg border border-border bg-muted/40">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 bg-red-500/15 rounded-lg shrink-0">
                          <FileText className="h-5 w-5 text-red-400" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-medium text-foreground">{tx("screens.common.documentPdfDuDevoir")}</h4>
                          <p className="text-sm text-muted-foreground">{tx("screens.student.assignments.pId.page.telechargerLeDocumentJoint")}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <AssignmentDownloadUnified
                          assignmentId={assignment.id}
                          fileUrl={assignment.subject_document_url}
                          fileName={assignment.subject_document_name || `${assignment.title}.pdf`}
                          showFileName={false}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Assignment Info */}
            <Card>
              <CardHeader>
                <CardTitle className="text-foreground">{tx("screens.common.informations")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-500/15 rounded-lg shrink-0">
                      <FileText className="h-4 w-4 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{tx("screens.student.assignments.pId.page.typeDeSoumission")}</p>
                      <div className="mt-1">
                        {getSubmissionTypeBadge(assignment.submission_type)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-sky-500/15 rounded-lg shrink-0">
                      <Target className="h-4 w-4 text-sky-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{tx("screens.student.assignments.pId.page.pointsMaximum")}</p>
                      <p className="text-sm text-muted-foreground">{txn("screens.student.assignments.pId.page.points", { max_points: assignment.max_points })}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-500/15 rounded-lg shrink-0">
                      <Calendar className="h-4 w-4 text-amber-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{tx("screens.common.dateDEcheance2")}</p>
                      <p className="text-sm text-muted-foreground">{formatDate(assignment.due_date)}</p>
                    </div>
                  </div>
                  {assignment.submitted_at && (
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-emerald-500/15 rounded-lg shrink-0">
                        <CheckCircle className="h-4 w-4 text-emerald-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{tx("screens.common.soumisLe")}</p>
                        <p className="text-sm text-muted-foreground">{formatDate(assignment.submitted_at)}</p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="submission" className="space-y-6">
            {/* Submission Status Indicator */}
            <Card>
              <CardContent className="p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="p-2 bg-emerald-500/15 rounded-lg shrink-0">
                      <FileText className="h-4 w-4 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{tx("screens.student.assignments.pId.page.statutDeLaSoumission")}</p>
                      <p className="text-sm text-muted-foreground">
                        {submissionStatus === 'pending' && tx("screens.student.assignments.pId.page.aucuneSoumissionCommencee")}
                        {submissionStatus === 'in_progress' && tx("screens.student.assignments.pId.page.travailEnCoursDeRedaction")}
                        {submissionStatus === 'submitted' && tx("screens.student.assignments.pId.page.travailSoumisEnAttenteDeCorrection")}
                        {submissionStatus === 'graded' && tx("screens.student.assignments.pId.page.travailCorrigeEtNote")}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {txn("screens.student.assignments.pId.page.soumissions", { value: assignment.submission_count || 0, value2: assignment.max_attempts || 2 })}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {getStatusBadge(submissionStatus)}
                    {isOverdue() && submissionStatus !== 'submitted' && submissionStatus !== 'graded' && (
                      <Badge variant="destructive">{tx("screens.common.enRetard2")}</Badge>
                    )}
                    {!assignment.can_submit && (
                      <Badge variant="destructive">{tx("screens.student.assignments.pId.page.limiteAtteinte")}</Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>


            {/* Render appropriate submission component based on assignment type */}
            {assignment.submission_type === 'homework' && (
              <FileUploadSubmission
                assignmentId={assignmentId}
                maxFileSizeMB={assignment.max_file_size_mb || 10}
                allowedFileTypes={['.pdf']}
                dueDate={assignment.due_date}
                allowLateSubmissions={assignment.allow_late_submissions || false}
                onSubmissionChange={handleSubmissionChange}
                disabled={!assignment.can_submit}
                maxAttempts={assignment.max_attempts || 2}
                currentAttempts={assignment.submission_count || 0}
              />
            )}

            {assignment.submission_type === 'evaluation' && (
              <OnlineEvaluationSubmission
                assignmentId={assignment.assignment_id} // Use assignment template ID for questions
                assignmentInstanceId={assignmentId} // Use instance ID for submissions (deadline check)
                questions={[]} // Will be fetched from API
                timeLimit={assignment.duration_minutes || 60}
                dueDate={assignment.due_date}
                allowLateSubmissions={assignment.allow_late_submissions || false}
                onSubmissionChange={handleSubmissionChange}
              />
            )}
          </TabsContent>

          <TabsContent value="feedback" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-foreground">{tx("screens.student.assignments.pId.page.feedbackEtNote")}</CardTitle>
              </CardHeader>
              <CardContent>
                {assignment.status === 'graded' ? (
                  <div className="space-y-4">
                    {assignment.grade !== null && (
                      <div className="flex items-center gap-4 p-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10">
                        <div className="p-2 bg-emerald-500/20 rounded-lg shrink-0">
                          <Target className="h-6 w-6 text-emerald-400" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground">{tx("screens.student.assignments.pId.page.noteObtenue")}</p>
                          <p className="text-2xl font-bold text-emerald-400">
                            {assignment.grade}/{assignment.max_points}
                          </p>
                        </div>
                      </div>
                    )}
                    {assignment.feedback && (
                      <div className="p-4 rounded-lg border border-border bg-muted/40">
                        <p className="text-sm font-medium text-foreground mb-2">{tx("screens.common.commentairesDeLEnseignant")}</p>
                        <p className="text-foreground/90 whitespace-pre-wrap">{assignment.feedback}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                      {tx("screens.student.assignments.pId.page.enAttenteDeCorrection")}
                    </h3>
                    <p className="text-muted-foreground">
                      {assignment.status === 'submitted' 
                        ? tx("screens.student.assignments.pId.page.votreTravailAEteSoumisEt")
                        : tx("screens.student.assignments.pId.page.soumettezVotreTravailPourRecevoirUne")
                      }
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export default function StudentAssignmentDetailPage() {
  return (
    <ErrorBoundary
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background px-4">
          <div className="text-center max-w-md">
            <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">
              {tx("screens.student.assignments.pId.page.erreurDeChargementDuDevoir")}
            </h2>
            <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
              {tx("screens.student.assignments.pId.page.uneErreurSEstProduiteLors3")}
            </p>
          </div>
        </div>
      }
    >
      <StudentAssignmentDetailPageContent />
    </ErrorBoundary>
  );
}
