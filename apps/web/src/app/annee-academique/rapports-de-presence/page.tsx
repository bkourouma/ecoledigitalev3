"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useSession } from "next-auth/react";
import { redirect } from "next/navigation";
import { Plus, FileText, Edit, Trash2, CheckCircle, AlertCircle, Loader2, User, Calendar } from "lucide-react";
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
  Alert,
  AlertDescription,
} from "@ecoledigitale/ui";
import { useAcademicYears } from "@/lib/hooks/use-academic-years";
import { useStudents } from "@/lib/hooks/use-students";
import toast from "react-hot-toast";

const attendanceReportFormSchema = z.object({
  studentId: z.string().uuid(tx("screens.common.lIdDeLEtudiantEst")),
  academicYearId: z.string().uuid(tx("screens.common.lIdDeLAnneeAcademique")),
  reportPeriod: z.string().optional(),
  reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, tx("screens.common.formatDeDateInvalideYyyyMm")),
  attendanceRate: z.number().min(0).max(100, tx("screens.anneeAcademique.rapportsDePresence.page.leTauxDePresenceDoitEtre")),
  totalDays: z.number().int().min(0, tx("screens.anneeAcademique.rapportsDePresence.page.leNombreTotalDeJoursDoit")),
  presentDays: z.number().int().min(0, tx("screens.anneeAcademique.rapportsDePresence.page.leNombreDeJoursPresentsDoit")),
  absentDays: z.number().int().min(0, tx("screens.anneeAcademique.rapportsDePresence.page.leNombreDeJoursAbsentsDoit")),
  reportUrl: z.string().optional(),
  downloadable: z.boolean().optional(),
  viewable: z.boolean().optional(),
}).refine(
  (data) => data.presentDays + data.absentDays <= data.totalDays,
  {
    message: tx("screens.anneeAcademique.rapportsDePresence.page.laSommeDesJoursPresentsEt"),
    path: ["presentDays", "absentDays"],
  }
);

type AttendanceReportFormData = z.infer<typeof attendanceReportFormSchema>;

interface AttendanceReport {
  id: string;
  studentId: string;
  studentName: string;
  academicYearId: string;
  academicYearName: string;
  reportPeriod: string | null;
  reportDate: string;
  attendanceRate: number;
  totalDays: number;
  presentDays: number;
  absentDays: number;
  reportUrl: string | null;
  downloadable: boolean;
  viewable: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function AttendanceReportsPage() {
  const { data: session, status } = useSession();

  // Redirect if not authenticated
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

  // Check if user has admin role
  const roles = (session as any)?.roles ?? [];
  const isAdmin = Array.isArray(roles) && roles.some((r: string) => ['admin', 'super_admin', 'Administrateur'].includes(r));

  if (!isAdmin) {
    redirect('/');
  }

  const [showForm, setShowForm] = useState(false);
  const [attendanceReports, setAttendanceReports] = useState<AttendanceReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editReport, setEditReport] = useState<AttendanceReport | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const { data: academicYearsData, isLoading: isLoadingYears } = useAcademicYears();
  const academicYears = academicYearsData?.data || [];

  const { data: studentsData, isLoading: isLoadingStudents } = useStudents({ status: 'active', limit: 1000 });
  const students = studentsData?.data || [];

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<AttendanceReportFormData>({
    resolver: zodResolver(attendanceReportFormSchema),
    defaultValues: {
      downloadable: true,
      viewable: true,
    },
  });

  // Fetch attendance reports
  const fetchAttendanceReports = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/v1/attendance-reports');
      const result = await response.json();
      
      if (result.success && result.data) {
        setAttendanceReports(result.data);
      } else {
        console.error('Failed to fetch attendance reports:', result);
        toast.error(tx("screens.anneeAcademique.rapportsDePresence.page.erreurLorsDuChargementDesRapports"));
      }
    } catch (error) {
      console.error('Error fetching attendance reports:', error);
      toast.error(tx("screens.anneeAcademique.rapportsDePresence.page.erreurLorsDuChargementDesRapports"));
    } finally {
      setLoading(false);
    }
  };

  // Load attendance reports on mount
  useEffect(() => {
    fetchAttendanceReports();
  }, []);

  // Handle file upload
  const handleFileUpload = async (file: File): Promise<string> => {
    try {
      setUploadingFile(true);
      setUploadProgress(0);

      const formData = new FormData();
      formData.append('file', file);

      // Simulate progress updates
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 200);

      const response = await fetch('/api/v1/attendance-reports/upload', {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!response.ok) {
        let errorData: any = {};
        try {
          const text = await response.text();
          if (text) {
            errorData = JSON.parse(text);
          }
        } catch (parseError) {
          console.error('Failed to parse error response:', parseError);
        }
        
        let errorMessage = tx("screens.common.erreurLorsDuTelechargementDuFichier");
        
        switch (response.status) {
          case 400:
            errorMessage = errorData.error || errorData.message || tx("screens.common.fichierInvalideOuDonneesManquantes");
            break;
          case 401:
            errorMessage = errorData.error || errorData.message || tx("screens.common.authentificationRequise");
            break;
          case 413:
            errorMessage = errorData.error || errorData.message || tx("screens.common.leFichierEstTropVolumineuxMax");
            break;
          case 500:
            errorMessage = errorData.error || errorData.message || errorData.details || tx("screens.common.erreurDuServeurLorsDuTelechargement");
            break;
          default:
            errorMessage = errorData.error || errorData.message || tx("screens.common.erreur4", { status: response.status, statusText: response.statusText });
        }
        throw new Error(errorMessage);
      }

      let data: any = {};
      try {
        const text = await response.text();
        if (text) {
          data = JSON.parse(text);
        }
      } catch (parseError) {
        console.error('Failed to parse success response:', parseError);
        throw new Error(tx("screens.common.erreurLorsDuTraitementDeLa"));
      }

      if (!data.success) {
        throw new Error(data.error || data.message || tx("screens.common.erreurLorsDuTraitementDuFichier"));
      }

      if (!data.data || !data.data.fileUrl) {
        throw new Error(tx("screens.common.urlDuFichierManquanteDansLa"));
      }

      return data.data.fileUrl;
    } catch (error) {
      console.error('❌ File upload error:', error);
      if (error instanceof Error) {
        throw error;
      }
      throw new Error(tx("screens.common.erreurInconnueLorsDuTelechargementDu"));
    } finally {
      setUploadingFile(false);
      setUploadProgress(0);
    }
  };

  // Handle form submit
  const onSubmit = async (data: AttendanceReportFormData) => {
    try {
      setSubmitting(true);

      let reportUrl = data.reportUrl;

      // Upload file if a new file is selected
      if (selectedFile) {
        try {
          reportUrl = await handleFileUpload(selectedFile);
          toast.success(tx("screens.common.fichierTelechargeAvecSucces"));
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : tx("screens.common.erreurLorsDuTelechargementDuFichier");
          console.error('File upload failed:', error);
          toast.error(errorMessage);
          setSubmitting(false);
          return;
        }
      } else if (!editReport && !reportUrl) {
        // Require file for new reports
        toast.error(tx("screens.anneeAcademique.rapportsDePresence.page.veuillezSelectionnerUnFichierPdfPour"));
        setSubmitting(false);
        return;
      }

      const submitData: any = {
        studentId: data.studentId,
        academicYearId: data.academicYearId,
        reportPeriod: data.reportPeriod || undefined,
        reportDate: data.reportDate,
        attendanceRate: data.attendanceRate,
        totalDays: data.totalDays,
        presentDays: data.presentDays,
        absentDays: data.absentDays,
      };

      if (reportUrl) {
        submitData.reportUrl = reportUrl;
      }
      if (data.downloadable !== undefined) {
        submitData.downloadable = data.downloadable;
      }
      if (data.viewable !== undefined) {
        submitData.viewable = data.viewable;
      }

      const url = editReport
        ? `/api/v1/attendance-reports/${editReport.id}`
        : '/api/v1/attendance-reports';

      const method = editReport ? 'PUT' : 'POST';

      console.log('📤 Submitting attendance report:', {
        url,
        method,
        submitData,
      });

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      });

      console.log('📥 Response received:', {
        status: response.status,
        ok: response.ok,
        statusText: response.statusText,
      });

      // Parse response once (response.text() can only be called once)
      let result: any = {};
      try {
        const text = await response.text();
        console.log('📥 Response text:', text);
        if (text) {
          result = JSON.parse(text);
        }
      } catch (parseError) {
        console.error('❌ Failed to parse response:', parseError);
        throw new Error(tx("screens.common.erreurLorsDuTraitementDeLa"));
      }

      if (!response.ok) {
        const errorMessage = result.error || result.message || result.details || tx("screens.common.erreur4", { status: response.status, statusText: response.statusText });
        console.error('❌ Error response:', {
          status: response.status,
          statusText: response.statusText,
          result,
        });
        throw new Error(errorMessage);
      }

      // Handle successful responses (status 200/201)
      const isSuccess = 
        result.success === true || 
        ((response.status === 200 || response.status === 201) && 
         result.success !== false && 
         (result.success === true || result.success === undefined || result.data !== undefined));

      if (isSuccess) {
        console.log('✅ Attendance report saved successfully:', result);
        toast.success(editReport ? tx("screens.anneeAcademique.rapportsDePresence.page.rapportDePresenceMisAJour") : tx("screens.anneeAcademique.rapportsDePresence.page.rapportDePresenceCreeAvecSucces"));
        reset();
        setSelectedFile(null);
        setShowForm(false);
        setEditReport(null);
        fetchAttendanceReports();
      } else {
        const errorMessage = result.error || result.message || result.details || tx("screens.common.erreurLorsDeLaSauvegarde");
        console.error('❌ API returned success: false:', result);
        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error('Error saving attendance report:', error);
      const errorMessage = error instanceof Error ? error.message : tx("screens.common.erreurLorsDeLaSauvegarde");
      toast.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle edit
  const handleEdit = (report: AttendanceReport) => {
    setEditReport(report);
    setValue('studentId', report.studentId);
    setValue('academicYearId', report.academicYearId);
    setValue('reportPeriod', report.reportPeriod || '');
    setValue('reportDate', report.reportDate);
    setValue('attendanceRate', report.attendanceRate);
    setValue('totalDays', report.totalDays);
    setValue('presentDays', report.presentDays);
    setValue('absentDays', report.absentDays);
    setValue('reportUrl', report.reportUrl || '');
    setValue('downloadable', report.downloadable);
    setValue('viewable', report.viewable);
    setSelectedFile(null);
    setShowForm(true);
  };

  // Handle delete
  const handleDelete = async (id: string) => {
    if (!confirm(tx("screens.anneeAcademique.rapportsDePresence.page.etesVousSurDeVouloirSupprimer"))) return;

    try {
      const response = await fetch(`/api/v1/attendance-reports/${id}`, {
        method: 'DELETE',
        // Don't include Content-Type header for DELETE requests (no body)
      });

      if (!response.ok) {
        let errorData: any = {};
        try {
          const text = await response.text();
          if (text) {
            errorData = JSON.parse(text);
          }
        } catch (parseError) {
          console.error('Failed to parse error response:', parseError);
        }
        
        const errorMessage = errorData.message || errorData.error || tx("screens.common.erreur4", { status: response.status, statusText: response.statusText });
        throw new Error(errorMessage);
      }

      let result: any = {};
      try {
        const text = await response.text();
        if (text) {
          result = JSON.parse(text);
        }
      } catch (parseError) {
        console.error('Failed to parse success response:', parseError);
        // If response is empty, assume success
        result = { success: true };
      }

      if (result.success !== false) {
        toast.success(tx("screens.anneeAcademique.rapportsDePresence.page.rapportDePresenceSupprimeAvecSucces"));
        fetchAttendanceReports();
      } else {
        throw new Error(result.error || result.message || tx("screens.common.erreurLorsDeLaSuppression2"));
      }
    } catch (error) {
      console.error('Error deleting attendance report:', error);
      toast.error(error instanceof Error ? error.message : tx("screens.common.erreurLorsDeLaSuppression2"));
    }
  };

  // Get attendance rate badge
  const getAttendanceRateBadge = (rate: number) => {
    if (rate >= 95) return { label: tx("screens.common.excellent"), variant: 'default' as const, color: 'text-green-600' };
    if (rate >= 85) return { label: tx("screens.common.tresBon"), variant: 'default' as const, color: 'text-blue-600' };
    if (rate >= 75) return { label: tx("screens.common.bon"), variant: 'secondary' as const, color: 'text-yellow-600' };
    return { label: tx("screens.common.aAmeliorer"), variant: 'destructive' as const, color: 'text-red-600' };
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="font-bold text-gray-900 mb-2 flex items-center gap-2 whitespace-nowrap text-2xl leading-tight md:text-3xl">
          <FileText className="h-8 w-8 text-emerald-600" />
          {tx("screens.common.rapportsDePresence")}
        </h1>
        <p className="text-gray-600 whitespace-nowrap text-sm md:text-base">
          {tx("screens.anneeAcademique.rapportsDePresence.page.gerezLesRapportsDePresenceDes")}
        </p>
      </div>

      {/* Create/Edit Form Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editReport ? tx("screens.anneeAcademique.rapportsDePresence.page.modifierLeRapportDePresence") : tx("screens.anneeAcademique.rapportsDePresence.page.creerUnRapportDePresence")}</DialogTitle>
            <DialogDescription>
              {editReport ? tx("screens.anneeAcademique.rapportsDePresence.page.modifiezLesInformationsDuRapportDe") : tx("screens.anneeAcademique.rapportsDePresence.page.ajoutezUnNouveauRapportDePresence")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="studentId">{tx("screens.common.etudiant2")}</Label>
                <Select
                  value={watch('studentId') || ''}
                  onValueChange={(value) => setValue('studentId', value)}
                  disabled={isLoadingStudents}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={tx("screens.common.selectionnerUnEtudiant")} />
                  </SelectTrigger>
                  <SelectContent>
                    {students.map((student: any) => (
                      <SelectItem key={student.id} value={student.id}>
                        {student.user?.firstName && student.user?.lastName
                          ? `${student.user.firstName} ${student.user.lastName}`
                          : student.user?.name || tx("screens.common.etudiant3", { value: student.studentNumber || student.id.slice(0, 8) })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.studentId && (
                  <p className="text-sm text-red-600">{errors.studentId.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="academicYearId">{tx("screens.common.anneeAcademique3")}</Label>
                <Select
                  value={watch('academicYearId') || ''}
                  onValueChange={(value) => setValue('academicYearId', value)}
                  disabled={isLoadingYears}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={tx("screens.common.selectionnerUneAnneeAcademique")} />
                  </SelectTrigger>
                  <SelectContent>
                    {academicYears.map((year: any) => (
                      <SelectItem key={year.id} value={year.id}>
                        {year.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.academicYearId && (
                  <p className="text-sm text-red-600">{errors.academicYearId.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="reportPeriod">{tx("screens.anneeAcademique.rapportsDePresence.page.periodeDuRapport")}</Label>
                <Input
                  id="reportPeriod"
                  type="text"
                  {...register('reportPeriod')}
                  placeholder={tx("screens.anneeAcademique.rapportsDePresence.page.exQ12024Semestre1Janvier")}
                />
                {errors.reportPeriod && (
                  <p className="text-sm text-red-600">{errors.reportPeriod.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="reportDate">{tx("screens.anneeAcademique.rapportsDePresence.page.dateDuRapport")}</Label>
                <Input
                  id="reportDate"
                  type="date"
                  {...register('reportDate')}
                />
                {errors.reportDate && (
                  <p className="text-sm text-red-600">{errors.reportDate.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="totalDays">{tx("screens.anneeAcademique.rapportsDePresence.page.nombreTotalDeJours")}</Label>
                <Input
                  id="totalDays"
                  type="number"
                  min="0"
                  {...register('totalDays', { valueAsNumber: true })}
                  placeholder={tx("screens.anneeAcademique.rapportsDePresence.page.ex30")}
                />
                {errors.totalDays && (
                  <p className="text-sm text-red-600">{errors.totalDays.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="attendanceRate">{tx("screens.anneeAcademique.rapportsDePresence.page.tauxDePresence")}</Label>
                <Input
                  id="attendanceRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  {...register('attendanceRate', { valueAsNumber: true })}
                  placeholder={tx("screens.anneeAcademique.rapportsDePresence.page.ex955")}
                />
                {errors.attendanceRate && (
                  <p className="text-sm text-red-600">{errors.attendanceRate.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="presentDays">{tx("screens.anneeAcademique.rapportsDePresence.page.joursPresents")}</Label>
                <Input
                  id="presentDays"
                  type="number"
                  min="0"
                  {...register('presentDays', { valueAsNumber: true })}
                  placeholder={tx("screens.anneeAcademique.rapportsDePresence.page.ex28")}
                />
                {errors.presentDays && (
                  <p className="text-sm text-red-600">{errors.presentDays.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="absentDays">{tx("screens.anneeAcademique.rapportsDePresence.page.joursAbsents")}</Label>
                <Input
                  id="absentDays"
                  type="number"
                  min="0"
                  {...register('absentDays', { valueAsNumber: true })}
                  placeholder={tx("screens.anneeAcademique.rapportsDePresence.page.ex2")}
                />
                {errors.absentDays && (
                  <p className="text-sm text-red-600">{errors.absentDays.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reportFile">{tx("screens.anneeAcademique.rapportsDePresence.page.fichierDuRapportPdf")}</Label>
              <div className="space-y-2">
                <Input
                  id="reportFile"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      // Validate file type
                      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
                        toast.error(tx("screens.common.seulsLesFichiersPdfSontAcceptes"));
                        e.target.value = '';
                        return;
                      }
                      // Validate file size (max 10MB)
                      const maxSize = 10 * 1024 * 1024; // 10MB
                      if (file.size > maxSize) {
                        toast.error(tx("screens.common.leFichierEstTropVolumineuxMax"));
                        e.target.value = '';
                        return;
                      }
                      setSelectedFile(file);
                      // Clear the URL field when a new file is selected
                      setValue('reportUrl', '');
                    }
                  }}
                  disabled={uploadingFile || submitting}
                />
                {selectedFile && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <FileText className="h-4 w-4" />
                    <span>{selectedFile.name}</span>
                    <span className="text-gray-400">
                      ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                    </span>
                  </div>
                )}
                {editReport && editReport.reportUrl && !selectedFile && (
                  <div className="flex items-center gap-2 text-sm text-emerald-600">
                    <FileText className="h-4 w-4" />
                    <span>{tx("screens.common.fichierActuel")} </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const { downloadFileWithAuth } = await import('@/lib/file-download-utils');
                          await downloadFileWithAuth(editReport.reportUrl!);
                        } catch (error) {
                          console.error('Error viewing attendance report:', error);
                          toast.error(tx("screens.anneeAcademique.rapportsDePresence.page.erreurLorsDeLOuvertureDu"));
                        }
                      }}
                      className="underline hover:text-emerald-700 cursor-pointer"
                    >
                      {tx("screens.anneeAcademique.rapportsDePresence.page.voirLeRapport")}
                    </button>
                  </div>
                )}
                {uploadingFile && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{txn("screens.common.telechargementEnCours", { uploadProgress })}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-emerald-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
              <p className="text-xs text-gray-500">
                {tx("screens.anneeAcademique.rapportsDePresence.page.telechargezUnFichierPdfDuRapport")}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="downloadable"
                  {...register('downloadable')}
                  className="rounded border-gray-300"
                />
                <Label htmlFor="downloadable" className="cursor-pointer">
                  {tx("screens.common.telechargeable")}
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="viewable"
                  {...register('viewable')}
                  className="rounded border-gray-300"
                />
                <Label htmlFor="viewable" className="cursor-pointer">
                  {tx("screens.common.visualisable")}
                </Label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowForm(false);
                  setEditReport(null);
                  setSelectedFile(null);
                  reset();
                }}
                disabled={submitting || uploadingFile}
              >
                {tx("screens.common.annuler")}
              </Button>
              <Button type="submit" disabled={submitting || uploadingFile}>
                {submitting || uploadingFile ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {uploadingFile ? tx("screens.common.telechargement") : editReport ? tx("screens.common.modification") : tx("screens.common.creation")}
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    {editReport ? tx("screens.common.modifier") : tx("screens.common.creer")}
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Attendance Reports List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{tx("screens.common.rapportsDePresence")}</CardTitle>
              <CardDescription>
                {tx("screens.anneeAcademique.rapportsDePresence.page.listeDeTousLesRapportsDe")}
              </CardDescription>
            </div>
            <Button onClick={() => {
              reset();
              setEditReport(null);
              setSelectedFile(null);
              setShowForm(true);
            }}>
              <Plus className="h-4 w-4 mr-2" />
              {tx("screens.anneeAcademique.rapportsDePresence.page.ajouterUnRapport")}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
              <span className="ml-2">{tx("screens.common.chargement2")}</span>
            </div>
          ) : attendanceReports.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">{tx("screens.anneeAcademique.rapportsDePresence.page.aucunRapportDePresence")}</p>
              <Button onClick={() => {
                reset();
                setEditReport(null);
                setSelectedFile(null);
                setShowForm(true);
              }}>
                <Plus className="h-4 w-4 mr-2" />
                {tx("screens.anneeAcademique.rapportsDePresence.page.creerLePremierRapport")}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {attendanceReports.map((report) => {
                const rateBadge = getAttendanceRateBadge(report.attendanceRate);
                return (
                  <Card key={report.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold text-lg">
                              {report.studentName}
                            </h3>
                            <Badge variant={rateBadge.variant}>{rateBadge.label}</Badge>
                            <Badge variant="outline">{report.attendanceRate.toFixed(1)}%</Badge>
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600 mb-2">
                            <div className="flex items-center gap-1">
                              <User className="h-4 w-4" />
                              <span>{report.studentName}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Calendar className="h-4 w-4" />
                              <span>{report.reportPeriod || 'N/A'}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <FileText className="h-4 w-4" />
                              {new Date(report.reportDate).toLocaleDateString(formatLocale(), {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric'
                              })}
                            </div>
                            <div className="flex items-center gap-1">
                              <span>{report.academicYearName}</span>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-4 text-sm text-gray-600 mb-2">
                            <div>
                              <span className="font-medium">{tx("screens.common.total2")}</span> {txn("screens.anneeAcademique.rapportsDePresence.page.jours", { totalDays: report.totalDays })}
                            </div>
                            <div>
                              <span className="font-medium text-green-600">{tx("screens.common.presents")}</span> {txn("screens.anneeAcademique.rapportsDePresence.page.jours2", { presentDays: report.presentDays })}
                            </div>
                            <div>
                              <span className="font-medium text-red-600">{tx("screens.common.absents")}</span> {txn("screens.anneeAcademique.rapportsDePresence.page.jours3", { absentDays: report.absentDays })}
                            </div>
                          </div>
                          {report.reportUrl && (
                            <div className="text-sm text-gray-500">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const { downloadFileWithAuth } = await import('@/lib/file-download-utils');
                                    await downloadFileWithAuth(report.reportUrl!);
                                  } catch (error) {
                                    console.error('Error viewing attendance report:', error);
                                    toast.error(tx("screens.anneeAcademique.rapportsDePresence.page.erreurLorsDeLOuvertureDu"));
                                  }
                                }}
                                className="text-emerald-600 hover:underline cursor-pointer"
                              >
                                {tx("screens.anneeAcademique.rapportsDePresence.page.voirLeRapport")}
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(report)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDelete(report.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

