"use client";

import { tx } from "@/platform/i18n/tx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RSOActivity } from "@/lib/rso/activities";

interface DeleteActivityConfirmProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  activity: RSOActivity | null;
}

export function DeleteActivityConfirm({ open, onClose, onConfirm, activity }: DeleteActivityConfirmProps) {
  if (!activity) return null;

  return (
    <AlertDialog open={open} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{tx("screens.common.confirmerLaSuppression")}</AlertDialogTitle>
          <AlertDialogDescription>
            {tx("screens.components.rso.admin.deleteActivityConfirm.etesVousSurDeVouloirSupprimer")}{" "}
            <strong>{activity.titre}</strong> {tx("screens.components.rso.admin.deleteActivityConfirm.cetteActionEstIrreversibleEtSupprimera")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{tx("screens.common.annuler")}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-red-600 hover:bg-red-700">
            {tx("screens.common.supprimer")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

