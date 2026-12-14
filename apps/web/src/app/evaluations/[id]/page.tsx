"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button, Badge } from "@ecoledigitale/ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ArrowLeft, Clock, FileText, Play, AlertTriangle, CheckCircle, Download } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useAssignment, useSubmission } from "@/lib/hooks/use-evaluations";
import Link from "next/link";
import { format, formatDistanceToNow, isAfter, isBefore } from "date-fns";
import { fr } from "date-fns/locale";

export default function StudentAssignmentPage() {
  const params = useParams();
  const router = useRouter();
  const assignmentId = params.id as string;

  const { data: assignment, isLoading: assignmentLoading, error: assignmentError } = useAssignment(assignmentId);
  const { data: submission, isLoading: submissionLoading } = useSubmission(assignmentId);

  if (assignmentLoading || submissionLoading) {
    return (
      <div className="space-y-6">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Link href="/evaluations">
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

  if (assignmentError || !assignment) {
    return (
      <div className="space-y-6">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Link href="/evaluations">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
          </Link>
          <div>
            <h2 className="whitespace-nowrap font-bold text-2xl leading-tight md:text-3xl">{tx("screens.common.erreur")}</h2>
            <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
              {assignmentError ? String(assignmentError) : tx("screens.common.evaluationNonTrouvee")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const getAssignmentStatus = () => {
    const now = new Date();
    const startsAt = assignment.starts_at ? new Date(assignment.starts_at) : null;
    const endsAt = new Date(assignment.ends_at);

    if (assignment.status !== 'published') {
      return { status: 'unavailable', label: tx("screens.common.nonDisponible"), canStart: false };
    }

    if (startsAt && isBefore(now, startsAt)) {
      return { status: 'upcoming', label: tx("screens.common.aVenir"), canStart: false };
    }

    if (isAfter(now, endsAt)) {
      return { status: 'expired', label: tx("screens.common.expire"), canStart: false };
    }

    return { status: 'available', label: tx("screens.common.disponible"), canStart: true };
  };

  const getTypeBadge = (type: string) => {
    const variants = {
      evaluation: "default",
      homework: "secondary"
    } as const;

    const labels = {
      evaluation: tx("screens.common.evaluation"),
      homework: tx("screens.common.devoir")
    };

    return (
      <Badge variant={variants[type as keyof typeof variants] || "default"}>
        {labels[type as keyof typeof labels] || type}
      </Badge>
    );
  };

  const getSubmissionStatusBadge = () => {
    if (!submission) {
      return <Badge variant="outline">{tx("screens.common.nonCommence")}</Badge>;
    }

    const variants = {
      in_progress: "secondary",
      submitted: "default",
      graded: "default"
    } as const;

    const labels = {
      in_progress: tx("screens.common.enCours"),
      submitted: tx("screens.common.soumis"),
      graded: tx("screens.common.corrige")
    };

    return (
      <Badge variant={variants[submission.status as keyof typeof variants] || "outline"}>
        {labels[submission.status as keyof typeof labels] || submission.status}
      </Badge>
    );
  };

  const { status, label, canStart } = getAssignmentStatus();
  const isEvaluation = assignment.type === 'evaluation';
  const isHomework = assignment.type === 'homework';

  const handleStartAssignment = () => {
    if (isEvaluation) {
      router.push(`/evaluations/${assignmentId}/take`);
    } else {
      router.push(`/evaluations/${assignmentId}/submit`);
    }
  };

  const canContinue = submission && submission.status === 'in_progress' && canStart;
  const isSubmitted = submission && submission.status !== 'in_progress';
  const hasAttempts = !submission || (submission.attempt_number < assignment.max_attempts);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Link href="/evaluations">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h2 className="whitespace-nowrap font-bold text-2xl leading-tight md:text-3xl">{assignment.title}</h2>
            {getTypeBadge(assignment.type)}
            <Badge variant={status === 'available' ? 'default' : 'secondary'}>
              {label}
            </Badge>
            {getSubmissionStatusBadge()}
          </div>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {assignment.course_title} ({assignment.course_code})
          </p>
        </div>
      </div>

      {/* Status Alerts */}
      {!canStart && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            {status === 'upcoming' && assignment.starts_at && (
              <>{txn("screens.evaluations.pId.page.cetteEvaluationSeraDisponibleLe", { format: format(new Date(assignment.starts_at), "PPP à HH:mm", { locale: fr }) })}</>
            )}
            {status === 'expired' && (
              <>{txn("screens.evaluations.pId.page.cetteEvaluationAExpireLe", { format: format(new Date(assignment.ends_at), "PPP à HH:mm", { locale: fr }) })}</>
            )}
            {status === 'unavailable' && (
              <>{tx("screens.evaluations.pId.page.cetteEvaluationNEstPasEncore")}</>
            )}
          </AlertDescription>
        </Alert>
      )}

      {isSubmitted && (
        <Alert>
          <CheckCircle className="h-4 w-4" />
          <AlertDescription>
            {submission?.status === 'submitted' && (
              <>{tx("screens.evaluations.pId.page.votreTravailAEteSoumisLe")} {submission.submitted_at && format(new Date(submission.submitted_at), "PPP à HH:mm", { locale: fr })}{tx("screens.evaluations.pId.page.enAttenteDeCorrection")}</>
            )}
            {submission?.status === 'graded' && (
              <>{tx("screens.evaluations.pId.page.votreTravailAEteCorrigeNote")} {submission.final_score || submission.manual_score || submission.auto_score}/20</>
            )}
          </AlertDescription>
        </Alert>
      )}

      {!hasAttempts && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            {txn("screens.evaluations.pId.page.vousAvezUtiliseToutesVosTentatives", { max_attempts: assignment.max_attempts })}
          </AlertDescription>
        </Alert>
      )}

      {/* Assignment Details */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">{tx("screens.common.echeance2")}</p>
                <p className="text-sm text-muted-foreground">
                  {format(new Date(assignment.ends_at), "PPP à HH:mm", { locale: fr })}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(assignment.ends_at), { addSuffix: true, locale: fr })}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {isEvaluation && assignment.duration_minutes && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{tx("screens.common.duree")}</p>
                  <p className="text-sm text-muted-foreground">
                    {txn("screens.common.minutes", { duration_minutes: assignment.duration_minutes })}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">{tx("screens.common.tentatives2")}</p>
                <p className="text-sm text-muted-foreground">
                  {submission ? submission.attempt_number : 0} / {assignment.max_attempts}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assignment Content */}
      <Card>
        <CardHeader>
          <CardTitle>
            {isEvaluation ? tx("screens.evaluations.pId.page.instructionsDeLEvaluation") : tx("screens.common.sujetDuDevoir")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {assignment.description && (
              <div>
                <h4 className="font-medium mb-2">{tx("screens.common.description")}</h4>
                <p className="text-muted-foreground">{assignment.description}</p>
              </div>
            )}

            {isEvaluation && (
              <div className="space-y-2">
                <h4 className="font-medium">{tx("screens.common.parametresDeLEvaluation")}</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">{tx("screens.evaluations.pId.page.tentativesAutorisees")}</span>
                    <span className="ml-2 text-muted-foreground">{assignment.max_attempts}</span>
                  </div>
                  <div>
                    <span className="font-medium">{tx("screens.evaluations.pId.page.questionsMelangees")}</span>
                    <span className="ml-2 text-muted-foreground">{assignment.shuffle_questions ? tx("screens.common.oui") : tx("screens.common.non")}</span>
                  </div>
                  <div>
                    <span className="font-medium">{tx("screens.evaluations.pId.page.affichageDesResultats")}</span>
                    <span className="ml-2 text-muted-foreground">
                      {assignment.show_results_mode === 'immediate' ? tx("screens.common.immediat") :
                       assignment.show_results_mode === 'after_end' ? tx("screens.common.apresLaFin") :
                       tx("screens.common.apresCorrection")}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {isHomework && (
              <div className="space-y-4">
                {assignment.subject_content && (
                  <div>
                    <h4 className="font-medium mb-2">{tx("screens.common.consignes")}</h4>
                    <div className="bg-muted p-4 rounded-md">
                      <pre className="whitespace-pre-wrap text-sm">
                        {assignment.subject_content}
                      </pre>
                    </div>
                  </div>
                )}
                
                {assignment.subject_document_url && (
                  <div>
                    <h4 className="font-medium mb-2">{tx("screens.common.documentJoint")}</h4>
                    <Button
                      variant="outline"
                      onClick={async () => {
                        try {
                          // Extract tenant ID from the URL
                          const urlParts = assignment.subject_document_url.split('/');
                          const tenantIdFromUrl = urlParts[4]; // /api/v1/files/{tenantId}/...

                          // Create a proper download request with authentication headers
                          const response = await fetch(`http://localhost:4000${assignment.subject_document_url}`, {
                            headers: {
                              'X-Tenant': tenantIdFromUrl,
                                                            'X-User-Id': '634a57fe-2007-4ecb-ae5b-f9e3152a24fb',
                            },
                          });

                          if (!response.ok) {
                            throw new Error(tx("screens.common.erreur4", { status: response.status, statusText: response.statusText }));
                          }

                          // Create blob and download
                          const blob = await response.blob();
                          const url = window.URL.createObjectURL(blob);
                          const link = document.createElement('a');
                          link.href = url;
                          link.download = `sujet-${assignment.title}.pdf`;
                          document.body.appendChild(link);
                          link.click();
                          document.body.removeChild(link);
                          window.URL.revokeObjectURL(url);
                        } catch (error) {
                          console.error('Erreur lors du téléchargement:', error);
                          alert(tx("screens.common.erreurLorsDuTelechargement2", { value: error instanceof Error ? error.message : tx("screens.common.erreurInconnue") }));
                        }
                      }}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      {tx("screens.common.telechargerLeSujet")}
                    </Button>
                  </div>
                )}

                <div>
                  <h4 className="font-medium mb-2">{tx("screens.evaluations.pId.page.instructionsDeSoumission")}</h4>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p>{tx("screens.common.formatAcceptePdfUniquement")}</p>
                    <p>{txn("screens.common.tailleMaximaleMb", { max_file_size_mb: assignment.max_file_size_mb })}</p>
                    <p>{txn("screens.evaluations.pId.page.retardAutorise", { value: assignment.late_submission_allowed ? tx("screens.common.oui") : tx("screens.common.non") })}</p>
                    {assignment.late_submission_allowed && assignment.late_penalty_percent > 0 && (
                      <p>{txn("screens.evaluations.pId.page.penaliteDeRetard", { late_penalty_percent: assignment.late_penalty_percent })}</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex justify-end gap-4">
        <Link href="/evaluations">
          <Button variant="outline">{tx("screens.common.retourALaListe")}</Button>
        </Link>
        
        {canStart && hasAttempts && (
          <Button onClick={handleStartAssignment} disabled={!canStart}>
            <Play className="h-4 w-4 mr-2" />
            {canContinue ? tx("screens.common.continuer") : 
             isEvaluation ? tx("screens.common.commencerLEvaluation") : 
             tx("screens.common.soumettreLeDevoir")}
          </Button>
        )}
      </div>

      {/* Submission History */}
      {submission && (
        <Card>
          <CardHeader>
            <CardTitle>{tx("screens.evaluations.pId.page.historiqueDesSoumissions")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between items-center text-sm">
                <span>{txn("screens.common.tentative2", { attempt_number: submission.attempt_number })}</span>
                <span className="text-muted-foreground">
                  {submission.submitted_at ? 
                    tx("screens.evaluations.pId.page.soumisLe", { format: format(new Date(submission.submitted_at), "PPP à HH:mm", { locale: fr }) }) :
                    tx("screens.common.enCours")
                  }
                </span>
              </div>
              
              {submission.final_score !== undefined && (
                <div className="flex justify-between items-center text-sm">
                  <span>{tx("screens.common.noteFinale")}</span>
                  <span className="font-medium">{submission.final_score}/20</span>
                </div>
              )}
              
              {submission.feedback && (
                <div className="mt-4">
                  <h5 className="font-medium mb-2">{tx("screens.common.commentaires")}</h5>
                  <div className="bg-muted p-3 rounded-md text-sm">
                    {submission.feedback}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
