'use client';

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Receipt, AlertCircle, Filter, Download, Eye, ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { PaymentReceipt, PaymentFilter } from '@ecoledigitale/contracts';

interface ReceiptsProps {
  receipts: PaymentReceipt[] | null;
  isLoading?: boolean;
  error?: Error | null;
  children?: Array<{ id: string; name: string }>;
  filters?: { feeType?: 'tuition' | 'inscription' | 'annexes' | 'autres'; startDate?: string; endDate?: string };
  onFiltersChange?: (filters: { feeType?: 'tuition' | 'inscription' | 'annexes' | 'autres'; startDate?: string; endDate?: string }) => void;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  onPageChange?: (page: number) => void;
}

export function Receipts({ 
  receipts, 
  isLoading, 
  error,
  children,
  filters = {},
  onFiltersChange,
  pagination,
  onPageChange
}: ReceiptsProps) {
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

  // Get fee type label
  const getFeeTypeLabel = (feeType: string) => {
    switch (feeType) {
      case 'tuition':
        return tx("screens.common.scolarite");
      case 'inscription':
        return tx("screens.common.inscription");
      case 'annexes':
        return tx("screens.common.annexes");
      case 'autres':
        return tx("screens.common.autres");
      default:
        return feeType;
    }
  };

  // Get payment method label
  const getPaymentMethodLabel = (paymentMethod: string | null) => {
    if (!paymentMethod) return tx("screens.common.nonSpecifie");

    switch (paymentMethod) {
      case 'orange_money':
        return tx("screens.common.orangeMoney");
      case 'mtn_money':
        return tx("screens.common.mtnMobileMoney");
      case 'moov_money':
        return tx("screens.common.moovMoney");
      case 'card':
        return tx("screens.common.carteBancaire");
      case 'bank_transfer':
        return tx("screens.common.virementBancaire2");
      case 'especes':
        return tx("screens.common.especes");
      default:
        return paymentMethod;
    }
  };

  // Handle filter change
  const handleFilterChange = (key: 'feeType' | 'startDate' | 'endDate', value: string | undefined) => {
    const newFilters = { ...filters, [key]: value || undefined };
    if (onFiltersChange) {
      onFiltersChange(newFilters);
    }
  };

  // Handle download
  const handleDownload = (receipt: PaymentReceipt) => {
    if (receipt.receiptUrl) {
      window.open(reipt.receiptUrl, '_blank');
    }
  };

  // Handle view
  const handleView = (receipt: PaymentReceipt) => {
    if (receipt.receiptUrl) {
      window.open(reipt.receiptUrl, '_blank');
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-emerald-600" />
            {tx("screens.common.recusDePaiement")}
          </CardTitle>
          <CardDescription>
            {tx("screens.parent.components.payments.receipts.consultezEtTelechargezLesRecusDe")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-12" role="status" aria-label={tx("screens.parent.components.payments.receipts.chargementDesRecus")}>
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
            <Receipt className="h-5 w-5 text-emerald-600" />
            {tx("screens.common.recusDePaiement")}
          </CardTitle>
          <CardDescription>
            {tx("screens.parent.components.payments.receipts.consultezEtTelechargezLesRecusDe")}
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
          <Receipt className="h-5 w-5 text-emerald-600" />
          {tx("screens.common.recusDePaiement")}
        </CardTitle>
        <CardDescription>
          {tx("screens.parent.components.payments.receipts.consultezEtTelechargezLesRecusDe")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* Filters */}
          <div className="border border-gray-300 rounded-lg p-4 bg-white">
            <div className="flex items-center gap-2 mb-4">
              <Filter className="h-5 w-5 text-gray-600" />
              <h3 className="text-lg font-semibold text-gray-900">{tx("screens.common.filtres")}</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="fee-type-filter" className="block text-sm font-medium text-gray-700 mb-1">
                  {tx("screens.common.typeDeFrais2")}
                </label>
                <Select
                  value={filters.feeType || 'all'}
                  onValueChange={(value) => handleFilterChange('feeType', value === 'all' ? undefined : value as any)}
                >
                  <SelectTrigger id="fee-type-filter" className="w-full" aria-label={tx("screens.common.filtrerParTypeDeFrais")}>
                    <SelectValue placeholder={tx("screens.common.tousLesTypes")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tx("screens.common.tousLesTypes")}</SelectItem>
                    <SelectItem value="tuition">{tx("screens.common.scolarite")}</SelectItem>
                    <SelectItem value="inscription">{tx("screens.common.inscription")}</SelectItem>
                    <SelectItem value="annexes">{tx("screens.common.annexes")}</SelectItem>
                    <SelectItem value="autres">{tx("screens.common.autres")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label htmlFor="start-date-filter" className="block text-sm font-medium text-gray-700 mb-1">
                  {tx("screens.common.dateDeDebut2")}
                </label>
                <Input
                  id="start-date-filter"
                  type="date"
                  value={filters.startDate || ''}
                  onChange={(e) => handleFilterChange('startDate', e.target.value || undefined)}
                  className="w-full"
                  aria-label={tx("screens.parent.components.payments.receipts.filtrerParDateDeDebut")}
                />
              </div>
              <div>
                <label htmlFor="end-date-filter" className="block text-sm font-medium text-gray-700 mb-1">
                  {tx("screens.common.dateDeFin")}
                </label>
                <Input
                  id="end-date-filter"
                  type="date"
                  value={filters.endDate || ''}
                  onChange={(e) => handleFilterChange('endDate', e.target.value || undefined)}
                  className="w-full"
                  aria-label={tx("screens.parent.components.payments.receipts.filtrerParDateDeFin")}
                />
              </div>
            </div>
          </div>

          {/* Receipts List */}
          {!receipts || receipts.length === 0 ? (
            <div className="text-center py-12 border border-gray-300 rounded-lg bg-white" role="status" aria-live="polite">
              <Receipt className="mx-auto h-16 w-16 text-gray-400 mb-4" aria-hidden="true" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{tx("screens.parent.components.payments.receipts.aucunRecu")}</h3>
              <p className="text-gray-600">
                {tx("screens.parent.components.payments.receipts.aucunRecuDePaiementNEst")}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {receipts.map((receipt) => (
                <div
                  key={receipt.id}
                  className="border border-gray-300 rounded-lg p-4 bg-white shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      {/* Receipt Info */}
                      <div className="flex items-center gap-3 mb-2">
                        <h4 className="text-lg font-semibold text-gray-900">
                          {txn("screens.parent.components.payments.receipts.recu", { receiptNumber: receipt.receiptNumber })}
                        </h4>
                        <Badge variant="outline" className="text-xs">
                          {getFeeTypeLabel(receipt.feeType)}
                        </Badge>
                      </div>

                      {/* Child Info */}
                      <div className="flex items-center gap-4 mb-2 text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <span className="font-medium">{tx("screens.common.enfant")}</span>
                          <span>{receipt.childName}</span>
                        </div>
                      </div>

                      {/* Payment Details */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" aria-hidden="true" />
                          <span className="font-medium">{tx("screens.parent.components.payments.receipts.dateDePaiement")}</span>
                          <span>{formatDate(receipt.processedAt || receipt.generatedAt)}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="font-medium">{tx("screens.common.montant2")}</span>
                          <span className="font-bold text-gray-900">{formatCurrency(receipt.amount, receipt.currency || 'XOF')}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="font-medium">{tx("screens.common.methodeDePaiement")}</span>
                          <span>{getPaymentMethodLabel(receipt.paymentMethod)}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="font-medium">{tx("screens.parent.components.payments.receipts.dateDeGeneration")}</span>
                          <span>{formatDate(receipt.generatedAt)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 ml-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleView(receipt)}
                        className="flex items-center gap-1"
                        aria-label={tx("screens.parent.components.payments.receipts.voirLeRecu", { receiptNumber: receipt.receiptNumber })}
                      >
                        <Eye className="h-4 w-4" />
                        {tx("screens.common.voir")}
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => handleDownload(receipt)}
                        className="flex items-center gap-1"
                        aria-label={tx("screens.parent.components.payments.receipts.telechargerLeRecu", { receiptNumber: receipt.receiptNumber })}
                      >
                        <Download className="h-4 w-4" />
                        {tx("screens.common.telecharger")}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-200 pt-4">
              <div className="text-sm text-gray-600">
                {txn("screens.parent.components.payments.receipts.affichageDeASurRecus", { value: ((pagination.page - 1) * pagination.limit) + 1, min: Math.min(pagination.page * pagination.limit, pagination.total), pagination: pagination.total })}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPageChange && onPageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  aria-label={tx("screens.common.pagePrecedente")}
                >
                  <ChevronLeft className="h-4 w-4" />
                  {tx("screens.common.precedent")}
                </Button>
                <div className="text-sm text-gray-600">
                  {txn("screens.common.pageSur", { page: pagination.page, totalPages: pagination.totalPages })}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPageChange && onPageChange(pagination.page + 1)}
                  disabled={pagination.page >= pagination.totalPages}
                  aria-label={tx("screens.common.pageSuivante")}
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

