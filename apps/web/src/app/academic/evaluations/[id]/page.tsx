"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button, Badge } from "@ecoledigitale/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Edit, Settings, Users, BarChart3, Plus, FileText, Clock, Calendar } from "lucide-react";
import React from "react";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAssignment, useSubmissions, useEvaluationQuestions } from "@/lib/hooks/use-evaluations";
import Link from "next/link";
import { formatDistanceToNow, format } from "date-fns";
import { fr } from "date-fns/locale";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@ecoledigitale/ui";

import QuestionsList from "@/components/evaluations/QuestionsList";
import SubmissionsList from "@/components/evaluations/SubmissionsList";

function GeneratePlaceholdersDialog({ assignmentId }: { assignmentId: string }) {
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [counts, setCounts] = React.useState({ single_choice: 3, multiple_choice: 2, true_false: 2, short_text: 1, fill_blank: 0, points: 1 });

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/v1/assignments/question-defaults', {
          headers: {
            "Content-Type": "application/json",
          }
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.defaults) setCounts((c) => ({ ...c, ...data.defaults }));
        }
      } catch {}
    })();
  }, []);

  const saveDefaults = async (defaults: any) => {
    try {
      await fetch('/api/v1/assignments/question-defaults', {
        method: 'POST',
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ defaults })
      });
    } catch {}
  };

  const submit = async () => {
    setLoading(true);
    try {
      const { points, ...questionCounts } = counts;
      const body = {
        ...questionCounts,
        default_points: points,
      };
      const res = await fetch(`/api/v1/assignments/${assignmentId}/questions/bulk-placeholders`, {
        method: 'POST',
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error('failed');
      const data = await res.json().catch(() => ({}));
      await saveDefaults(counts);
      setOpen(false);
      try {
        if (Array.isArray(data?.question_ids)) {
          sessionStorage.setItem('editing_question_ids', JSON.stringify(data.question_ids));
        }
      } catch {}
      location.reload();
    } catch {
      alert(tx("screens.academic.evaluations.pId.page.echecCreationPlaceholders"));
    } finally {
      setLoading(false);
    }
  };

  const fields: Array<{ key: keyof typeof counts; label: string }> = [
    { key: 'single_choice', label: tx("screens.academic.evaluations.pId.page.qcmChoixUnique") },
    { key: 'multiple_choice', label: tx("screens.academic.evaluations.pId.page.choixMultiple") },
    { key: 'true_false', label: tx("screens.common.vraiFaux") },
    { key: 'short_text', label: tx("screens.common.reponseCourte") },
    { key: 'fill_blank', label: tx("screens.academic.evaluations.pId.page.texteATrou") },
  ];

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>{tx("screens.academic.evaluations.pId.page.genererDesPlaceholders")}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tx("screens.academic.evaluations.pId.page.genererDesPlaceholders")}</DialogTitle>
            <DialogDescription>
              {tx("screens.academic.evaluations.pId.page.indiquezCombienDeQuestionsDeChaque")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {fields.map(f => (
              <div key={String(f.key)} className="flex items-center gap-3">
                <label className="w-48 text-sm">{f.label}</label>
                <Input type="number" min={0} value={Number(counts[f.key])}
                  onChange={(e) => setCounts(prev => ({ ...prev, [f.key]: Math.max(0, Number(e.target.value||0)) }))}
                  className="w-32" />
              </div>
            ))}
            <div className="flex items-center gap-3">
              <label className="w-48 text-sm">{tx("screens.academic.evaluations.pId.page.pointsParDefaut")}</label>
              <Input type="number" min={0} value={Number(counts.points)}
                onChange={(e) => setCounts(prev => ({ ...prev, points: Math.max(0, Number(e.target.value||0)) }))}
                className="w-32" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setOpen(false)}>{tx("screens.common.annuler")}</Button>
            <Button onClick={submit} disabled={loading}>{loading ? tx("screens.common.creation") : tx("screens.common.creer")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function EvaluationDetailPage() {
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const assignmentId = params.id as string;

  const { data: assignment, isLoading, error } = useAssignment(assignmentId);
  const { data: questionsData } = useEvaluationQuestions(assignmentId, {
    enabled: assignment?.type === 'evaluation'
  });
  const { data: submissionsData } = useSubmissions(assignmentId, { limit: 5 });

  const questions = questionsData?.questions || [];
  const submissions = submissionsData?.submissions || [];

  // Read inline-edit target IDs from sessionStorage (set after creating placeholders)
  const [inlineEditIds, setInlineEditIds] = React.useState<string[]>([]);
  React.useEffect(() => {
    try {
      const raw = sessionStorage.getItem('editing_question_ids');
      if (raw) {
        const ids = JSON.parse(raw);
        if (Array.isArray(ids)) setInlineEditIds(ids);
        sessionStorage.removeItem('editing_question_ids');
      }
    } catch {}
  }, []);

  const isEvaluation = assignment?.type === "evaluation";
  const isHomework = assignment?.type === "homework";
  const [activeTab, setActiveTab] = React.useState("overview");

  React.useEffect(() => {
    const requestedTab = searchParams.get("tab") || "overview";
    const allowedTabs = isEvaluation
      ? ["overview", "questions", "submissions", "grading", "analytics"]
      : ["overview", "submissions", "grading", "analytics"];

    setActiveTab(allowedTabs.includes(requestedTab) ? requestedTab : "overview");
  }, [isEvaluation, searchParams]);

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);

    const nextParams = new URLSearchParams(searchParams.toString());
    if (nextTab === "overview") {
      nextParams.delete("tab");
    } else {
      nextParams.set("tab", nextTab);
    }

    const nextQuery = nextParams.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Link href="/academic/evaluations">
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

  if (error || !assignment) {
    return (
      <div className="space-y-6">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Link href="/academic/evaluations">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
          </Link>
          <div>
            <h2 className="whitespace-nowrap font-bold text-2xl leading-tight md:text-3xl">{tx("screens.common.erreur")}</h2>
            <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
              {error ? String(error) : tx("screens.common.evaluationNonTrouvee")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    const variants = {
      draft: "secondary",
      published: "default",
      archived: "outline"
    } as const;

    const labels = {
      draft: tx("screens.common.brouillon"),
      published: tx("screens.common.publie"),
      archived: tx("screens.common.archive")
    };

    return (
      <Badge variant={variants[status as keyof typeof variants] || "secondary"}>
        {labels[status as keyof typeof labels] || status}
      </Badge>
    );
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Link href="/academic/evaluations">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h2 className="whitespace-nowrap font-bold leading-tight text-2xl md:text-3xl">{assignment.title}</h2>
              {getTypeBadge(assignment.type)}
              {getStatusBadge(assignment.status)}
            </div>
            <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
              {assignment.course_title} ({assignment.course_code})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/academic/evaluations/${assignmentId}/edit`}>
            <Button variant="outline">
              <Edit className="h-4 w-4 mr-2" />
              {tx("screens.common.modifier")}
            </Button>
          </Link>
          <Button variant="outline">
            <Settings className="h-4 w-4 mr-2" />
            {tx("screens.common.parametres")}
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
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

        {isEvaluation && (
          <>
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

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">{tx("screens.common.questions")}</p>
                    <p className="text-sm text-muted-foreground">
                      {txn("screens.academic.evaluations.pId.page.question", { questionsLength: questions.length, value: questions.length > 1 ? 's' : '' })}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {isHomework && (
          <>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">{tx("screens.common.tailleMax")}</p>
                    <p className="text-sm text-muted-foreground">
                      {assignment.max_file_size_mb} MB
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">{tx("screens.academic.evaluations.pId.page.retardAutorise")}</p>
                    <p className="text-sm text-muted-foreground">
                      {assignment.late_submission_allowed ? tx("screens.common.oui") : tx("screens.common.non")}
                      {assignment.late_submission_allowed && assignment.late_penalty_percent > 0 &&
                        (" " + tx("screens.academic.evaluations.pId.page.penalite", { late_penalty_percent: assignment.late_penalty_percent }))
                      }
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">{tx("screens.common.apercu")}</TabsTrigger>
          {isEvaluation && <TabsTrigger value="questions">{tx("screens.common.questions")}</TabsTrigger>}
          <TabsTrigger value="submissions">{tx("screens.common.soumissions")}</TabsTrigger>
          <TabsTrigger value="grading">{tx("screens.common.correction")}</TabsTrigger>
          <TabsTrigger value="analytics">{tx("screens.common.statistiques")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{tx("screens.common.description")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {assignment.description || tx("screens.common.aucuneDescriptionFournie")}
              </p>
            </CardContent>
          </Card>

          {/* PDF Document for Homework */}
          {isHomework && assignment.subject_document_url && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  {tx("screens.academic.evaluations.pId.page.documentDuSujet")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex items-center gap-3">
                    <FileText className="h-8 w-8 text-blue-600" />
                    <div>
                      <p className="font-medium text-blue-800">{tx("screens.common.documentPdfDuDevoir")}</p>
                      <p className="text-sm text-blue-600">
                        {tx("screens.academic.evaluations.pId.page.cliquezPourTelechargerEtConsulterLe")}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    className="border-blue-300 text-blue-700 hover:bg-blue-100"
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
                        link.download = `devoir-${assignment.title}.pdf`;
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
                    <FileText className="h-4 w-4 mr-2" />
                    {tx("screens.common.telechargerPdf")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Subject Content for Homework (text) */}
          {isHomework && assignment.subject_content && !assignment.subject_document_url && (
            <Card>
              <CardHeader>
                <CardTitle>{tx("screens.academic.evaluations.pId.page.contenuDuSujet")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose max-w-none">
                  <p className="text-muted-foreground whitespace-pre-wrap">
                    {assignment.subject_content}
              <Button variant="outline" onClick={async () => {
                try {
                  const res = await fetch(`http://localhost:4000/api/v1/assignments/${assignmentId}/questions/reorder`, {
                    method: 'POST', headers: {
      "Content-Type": "application/json",
      "X-Tenant": "imhotepacademy",
            "X-User-Id": "634a57fe-2007-4ecb-ae5b-f9e3152a24fb"
    }, body: JSON.stringify({ group_by_type: true })
                  });
                  if (res.ok) location.reload();
                } catch {}
              }}>{tx("screens.academic.evaluations.pId.page.grouperParType")}</Button>

                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {isEvaluation && (
            <Card>
              <CardHeader>
                <CardTitle>{tx("screens.common.parametresDeLEvaluation")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium">{tx("screens.common.tentativesAutorisees")}</p>
                    <p className="text-sm text-muted-foreground">{assignment.max_attempts}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">{tx("screens.common.questionsMelangees")}</p>
                    <p className="text-sm text-muted-foreground">
                      {assignment.shuffle_questions ? tx("screens.common.oui") : tx("screens.common.non")}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">{tx("screens.common.affichageDesResultats")}</p>
                    <p className="text-sm text-muted-foreground">
                      {assignment.show_results_mode === 'immediate' ? tx("screens.common.immediat") :
                       assignment.show_results_mode === 'after_end' ? tx("screens.common.apresLaFin") :
                       tx("screens.common.apresCorrection")}
                    </p>
                  </div>
                  {assignment.starts_at && (
                    <div>
                      <p className="text-sm font-medium">{tx("screens.common.dateDeDebut2")}</p>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(assignment.starts_at), "PPP à HH:mm", { locale: fr })}
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {isHomework && (
            <Card>
              <CardHeader>
                <CardTitle>{tx("screens.common.sujetDuDevoir")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {assignment.subject_content && (
                    <div>
                      <p className="text-sm font-medium mb-2">{tx("screens.common.contenu")}</p>
                      <div className="bg-muted p-4 rounded-md">
                        <pre className="whitespace-pre-wrap text-sm">
                          {assignment.subject_content}
                        </pre>
                      </div>
                    </div>
                  )}

                  {assignment.subject_document_url && (
                    <div>
                      <p className="text-sm font-medium mb-2">{tx("screens.common.documentJoint")}</p>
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
                        <FileText className="h-4 w-4 mr-2" />
                        {tx("screens.common.telechargerLeSujet")}
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {isEvaluation && (
          <TabsContent value="questions" className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-medium">{txn("screens.common.questions2", { questionsLength: questions.length })}</h3>
                <p className="text-sm text-muted-foreground">
                  {tx("screens.common.gerezLesQuestionsDeVotreEvaluation")}
                </p>
              </div>
            <GeneratePlaceholdersDialog assignmentId={assignmentId} />

              <Link href={`/academic/evaluations/${assignmentId}/questions/create`}>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  {tx("screens.common.ajouterUneQuestion")}
                </Button>
              </Link>
            </div>

            <QuestionsList assignmentId={assignmentId} questions={questions} inlineEditIds={inlineEditIds} />
          </TabsContent>
        )}

        <TabsContent value="submissions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                {txn("screens.academic.evaluations.pId.page.soumissions", { submissionsLength: submissions.length })}
              </CardTitle>
              <CardDescription>
                {tx("screens.academic.evaluations.pId.page.consultezLesSoumissionsDesEtudiants")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SubmissionsList
                assignmentId={assignmentId}
                submissions={submissions}
                showActions={false}
              />
              {submissions.length > 0 && (
                <div className="mt-4 text-center">
                  <Link href={`/academic/evaluations/${assignmentId}/grading`}>
                    <Button variant="outline">
                      {tx("screens.academic.evaluations.pId.page.voirToutesLesSoumissions")}
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="grading" className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-medium">{tx("screens.academic.evaluations.pId.page.correctionEtNotation")}</h3>
              <p className="text-sm text-muted-foreground">
                {tx("screens.academic.evaluations.pId.page.corrigezEtNotezLesSoumissionsDes")}
              </p>
            </div>
            <Link href={`/academic/evaluations/${assignmentId}/grading`}>
              <Button>
                {tx("screens.common.interfaceDeCorrection")}
              </Button>
            </Link>
          </div>

          <SubmissionsList
            assignmentId={assignmentId}
            submissions={submissions}
            showActions={true}
          />
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                {tx("screens.common.statistiques")}
              </CardTitle>
              <CardDescription>
                {tx("screens.academic.evaluations.pId.page.analysezLesPerformancesEtLesResultats")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {tx("screens.academic.evaluations.pId.page.fonctionnaliteEnCoursDeDeveloppement")}
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
