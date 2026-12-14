'use client';

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar, AlertCircle, Filter, Clock, DollarSign } from 'lucide-react';
import { TuitionInstallment } from '@ecoledigitale/contracts';

interface TuitionInstallmentsProps {
  installments: TuitionInstallment[] | null;
  isLoading?: boolean;
  error?: Error | null;
  children?: Array<{ id: string; name: string }>;
  selectedChildId?: string;
  onChildChange?: (childId: string | undefined) => void;
}

export function TuitionInstallments({ 
  installments, 
  isLoading, 
  error,
  children,
  selectedChildId,
  onChildChange
}: TuitionInstallmentsProps) {
  // Format date
  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString(formatLocale(), {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  // Format currency
  const formatCurrency = (amount: number, currency: string = 'XOF') => {
    return new Intl.NumberFormat(formatLocale(), {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Get status badge
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <Badge className="bg-green-100 text-green-800">{tx("screens.common.paye")}</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800">{tx("screens.common.enAttente2")}</Badge>;
      case 'overdue':
        return <Badge className="bg-red-100 text-red-800">{tx("screens.common.enRetard2")}</Badge>;
      case 'partial':
        return <Badge className="bg-blue-100 text-blue-800">{tx("screens.common.partiel")}</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  // Check if installment is overdue
  const isOverdue = (dueDate: string | null, status: string) => {
    if (!dueDate || status === 'paid') return false;
    const due = new Date(dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return due < today;
  };

  // Handle child filter change
  const handleChildChange = (value: string) => {
    if (onChildChange) {
      onChildChange(value === 'all' ? undefined : value);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-emerald-600" />
            {tx("screens.parent.components.payments.tuitionInstallments.echeancesDeScolarite")}
          </CardTitle>
          <CardDescription>
            {tx("screens.parent.components.payments.tuitionInstallments.listeDesEcheancesDeScolaritePour")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-12" role="status" aria-label={tx("screens.parent.components.payments.tuitionInstallments.chargementDesEcheances")}>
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
            {tx("screens.parent.components.payments.tuitionInstallments.echeancesDeScolarite")}
          </CardTitle>
          <CardDescription>
            {tx("screens.parent.components.payments.tuitionInstallments.listeDesEcheancesDeScolaritePour")}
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-emerald-600" />
          {tx("screens.parent.components.payments.tuitionInstallments.echeancesDeScolarite")}
        </CardTitle>
        <CardDescription>
          {tx("screens.parent.components.payments.tuitionInstallments.listeDesEcheancesDeScolaritePour")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* Child Filter */}
          {children && children.length > 0 && (
            <div className="border border-gray-300 rounded-lg p-4 bg-white">
              <div className="flex items-center gap-2 mb-4">
                <Filter className="h-5 w-5 text-gray-600" />
                <h3 className="text-lg font-semibold text-gray-900">{tx("screens.common.filtre")}</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="child-filter" className="block text-sm font-medium text-gray-700 mb-1">
                    {tx("screens.common.enfant2")}
                  </label>
                  <Select
                    value={selectedChildId || 'all'}
                    onValueChange={handleChildChange}
                  >
                    <SelectTrigger id="child-filter" className="w-full" aria-label={tx("screens.common.filtrerParEnfant")}>
                      <SelectValue placeholder={tx("screens.common.tousLesEnfants")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{tx("screens.common.tousLesEnfants")}</SelectItem>
                      {children.map((child, index) => (
                        <SelectItem key={`tuition-installments-child-${index}`} value={child.id}>
                          {child.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {/* Installments List */}
          {!installments || installments.length === 0 ? (
            <div className="text-center py-12 border border-gray-300 rounded-lg bg-white" role="status" aria-live="polite">
              <Calendar className="mx-auto h-16 w-16 text-gray-400 mb-4" aria-hidden="true" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{tx("screens.parent.components.payments.tuitionInstallments.aucuneEcheance")}</h3>
              <p className="text-gray-600">
                {tx("screens.parent.components.payments.tuitionInstallments.aucuneEcheanceDeScolariteNEst")}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {installments.map((installment, index) => {
                const overdue = isOverdue(installment.dueDate, installment.status);
                const remainingAmount = installment.amount - installment.amountPaid;
                
                // Use composite key to ensure uniqueness even if IDs are duplicated
                const uniqueKey = `installment-${installment.id}-${index}`;
                
                return (
                  <div
                    key={uniqueKey}
                    className={`border rounded-lg p-4 bg-white shadow-sm hover:shadow-md transition-shadow ${
                      overdue ? 'border-red-300 bg-red-50' : 'border-gray-300'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        {/* Installment Info */}
                        <div className="flex items-center gap-3 mb-2">
                          <h4 className="text-lg font-semibold text-gray-900">
                            {txn("screens.common.echeance3", { installmentNumber: installment.installmentNumber, installmentLabel: installment.installmentLabel })}
                          </h4>
                          {getStatusBadge(installment.status)}
                          {overdue && (
                            <Badge className="bg-red-100 text-red-800">{tx("screens.common.enRetard2")}</Badge>
                          )}
                        </div>

                        {/* Child Info */}
                        <div className="flex items-center gap-4 mb-2 text-sm text-gray-600">
                          <div className="flex items-center gap-1">
                            <span className="font-medium">{tx("screens.common.enfant")}</span>
                            <span>{installment.childName}</span>
                          </div>
                        </div>

                        {/* Amount and Payment Info */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-2 text-sm">
                          <div className="flex items-center gap-1 text-gray-600">
                            <DollarSign className="h-4 w-4" aria-hidden="true" />
                            <span className="font-medium">{tx("screens.common.montantTotal")}</span>
                            <span>{formatCurrency(installment.amount)}</span>
                          </div>
                          <div className="flex items-center gap-1 text-gray-600">
                            <span className="font-medium">{tx("screens.parent.components.payments.tuitionInstallments.montantPaye")}</span>
                            <span className={installment.amountPaid > 0 ? 'text-green-600 font-bold' : ''}>
                              {formatCurrency(installment.amountPaid)}
                            </span>
                          </div>
                          {remainingAmount > 0 && (
                            <div className="flex items-center gap-1 text-red-600">
                              <span className="font-medium">{tx("screens.common.resteAPayer2")}</span>
                              <span className="font-bold">{formatCurrency(remainingAmount)}</span>
                            </div>
                          )}
                          {installment.lateFee > 0 && (
                            <div className="flex items-center gap-1 text-red-600">
                              <span className="font-medium">{tx("screens.common.fraisDeRetard")}</span>
                              <span className="font-bold">{formatCurrency(installment.lateFee)}</span>
                            </div>
                          )}
                        </div>

                        {/* Due Date */}
                        <div className="flex items-center gap-4 text-sm text-gray-600">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" aria-hidden="true" />
                            <span className="font-medium">{tx("screens.common.dateDEcheance")}</span>
                            <span className={overdue ? 'text-red-600 font-bold' : ''}>
                              {formatDate(installment.dueDate)}
                            </span>
                          </div>
                          {overdue && (
                            <div className="flex items-center gap-1 text-red-600">
                              <Clock className="h-4 w-4" aria-hidden="true" />
                              <span className="font-medium">{tx("screens.common.enRetard2")}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

