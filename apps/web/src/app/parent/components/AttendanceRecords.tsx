'use client';

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar, Clock, AlertCircle, CheckCircle2, XCircle, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import { AttendanceRecord } from '@/lib/hooks/use-parent-children';

interface AttendanceRecordsProps {
  attendanceRecords: AttendanceRecord[] | null;
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
    hasMore: boolean;
  } | null;
  isLoading?: boolean;
  error?: Error | null;
  onPageChange?: (page: number) => void;
}

export function AttendanceRecords({ 
  attendanceRecords, 
  pagination, 
  isLoading, 
  error,
  onPageChange 
}: AttendanceRecordsProps) {

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(formatLocale(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  // Format time (HH:MM)
  const formatTime = (time: string) => {
    if (!time) return '';
    // Handle both HH:MM:SS and HH:MM formats
    return time.substring(0, 5);
  };

  // Get status badge
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'present':
        return <Badge className="bg-green-100 text-green-800">{tx("screens.common.present")}</Badge>;
      case 'absent':
        return <Badge className="bg-red-100 text-red-800">{tx("screens.common.absent")}</Badge>;
      case 'late':
        return <Badge className="bg-yellow-100 text-yellow-800">{tx("screens.common.enRetard2")}</Badge>;
      case 'excused':
        return <Badge className="bg-blue-100 text-blue-800">{tx("screens.common.excuse")}</Badge>;
      case 'medical_leave':
        return <Badge className="bg-purple-100 text-purple-800">{tx("screens.common.congeMedical")}</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  // Get status icon
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'present':
        return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      case 'absent':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'late':
        return <Clock className="h-5 w-5 text-yellow-600" />;
      case 'excused':
        return <FileText className="h-5 w-5 text-blue-600" />;
      case 'medical_leave':
        return <FileText className="h-5 w-5 text-purple-600" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-600" />;
    }
  };

  // Handle page change
  const handlePageChange = (newPage: number) => {
    if (onPageChange) {
      onPageChange(newPage);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-emerald-600" />
            {tx("screens.parent.components.attendanceRecords.historiqueDePresence")}
          </CardTitle>
          <CardDescription>
            {tx("screens.parent.components.attendanceRecords.enregistrementsDePresenceAvecPagination20")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-12" role="status" aria-label={tx("screens.parent.components.attendanceRecords.chargementDeLHistoriqueDePresence")}>
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500" aria-hidden="true"></div>
            <span className="sr-only">{tx("screens.common.chargementEnCours")}</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-emerald-600" />
            {tx("screens.parent.components.attendanceRecords.historiqueDePresence")}
          </CardTitle>
          <CardDescription>
            {tx("screens.parent.components.attendanceRecords.enregistrementsDePresenceAvecPagination20")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <AlertCircle className="mx-auto h-12 w-12 text-red-500 mb-4" />
            <p className="text-red-600 font-medium">{tx("screens.common.erreurLorsDuChargement2")}</p>
            <p className="text-gray-600 text-sm mt-2">{error.message}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Empty state
  if (!attendanceRecords || attendanceRecords.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-emerald-600" />
            {tx("screens.parent.components.attendanceRecords.historiqueDePresence")}
          </CardTitle>
          <CardDescription>
            {tx("screens.parent.components.attendanceRecords.enregistrementsDePresenceAvecPagination20")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <Calendar className="mx-auto h-16 w-16 text-gray-400 mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">{tx("screens.parent.components.attendanceRecords.aucunEnregistrement")}</h3>
            <p className="text-gray-600">
              {tx("screens.parent.components.attendanceRecords.aucunEnregistrementDePresenceNEst")}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-emerald-600" />
          {tx("screens.parent.components.attendanceRecords.historiqueDePresence")}
        </CardTitle>
        <CardDescription>
          {pagination && (
            <span>
              {txn("screens.parent.components.attendanceRecords.enregistrementAuTotal", { pagination: pagination.total, value: pagination.total !== 1 ? 's' : '' })}
              {pagination.pages > 1 && (" " + tx("screens.parent.components.attendanceRecords.pageSur", { page: pagination.page, pages: pagination.pages }))}
            </span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Attendance Records List */}
          <div className="space-y-3">
            {attendanceRecords.map((record) => (
              <div
                key={record.id}
                className="border border-gray-300 rounded-lg p-4 bg-white shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    {/* Date and Status */}
                    <div className="flex items-center gap-3 mb-2">
                      <Calendar className="h-4 w-4 text-gray-600" />
                      <span className="text-sm font-semibold text-gray-700">
                        {formatDate(record.date)}
                      </span>
                      {getStatusBadge(record.status)}
                    </div>

                    {/* Course Name */}
                    <div className="flex items-center gap-2 mb-2">
                      {getStatusIcon(record.status)}
                      <h4 className="text-lg font-semibold text-gray-900">
                        {record.courseName}
                      </h4>
                      {record.courseCode && (
                        <Badge variant="outline" className="text-xs text-purple-600 border-purple-300">
                          {record.courseCode}
                        </Badge>
                      )}
                    </div>

                    {/* Additional Information */}
                    <div className="space-y-1 mt-3">
                      {/* Arrival Time (if late) */}
                      {record.status === 'late' && record.arrivalTime && (
                        <div className="flex items-center gap-2 text-sm text-gray-700">
                          <Clock className="h-4 w-4 text-yellow-600" />
                          <span>{txn("screens.parent.components.attendanceRecords.heureDArrivee", { arrivalTime: formatTime(record.arrivalTime) })}</span>
                        </div>
                      )}

                      {/* Excuse Reason (if excused or medical leave) */}
                      {(record.status === 'excused' || record.status === 'medical_leave') && record.excuseReason && (
                        <div className="flex items-start gap-2 text-sm text-gray-700">
                          <FileText className="h-4 w-4 text-blue-600 mt-0.5" />
                          <span>
                            <span className="font-medium">{tx("screens.common.raison")}</span> {record.excuseReason}
                          </span>
                        </div>
                      )}

                      {/* Notes */}
                      {record.notes && (
                        <div className="flex items-start gap-2 text-sm text-gray-600">
                          <FileText className="h-4 w-4 text-gray-500 mt-0.5" />
                          <span>{record.notes}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Controls */}
          {pagination && pagination.pages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-gray-200">
              <div className="text-sm text-gray-600">
                {txn("screens.parent.components.attendanceRecords.pageSur2", { page: pagination.page, pages: pagination.pages })}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page <= 1}
                  className="flex items-center gap-2"
                >
                  <ChevronLeft className="h-4 w-4" />
                  {tx("screens.common.precedent")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={!pagination.hasMore}
                  className="flex items-center gap-2"
                >
                  {tx("screens.common.suivant")}
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

