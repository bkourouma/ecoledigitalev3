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
import { RSOInstallation } from "@/lib/rso/installations";

interface DeleteInstallationConfirmProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  installation: RSOInstallation | null;
}

export function DeleteInstallationConfirm({ open, onClose, onConfirm, installation }: DeleteInstallationConfirmProps) {
  if (!installation) return null;

  return (
    <AlertDialog open={open} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{tx("screens.common.confirmerLaSuppression")}</AlertDialogTitle>
          <AlertDialogDescription>
            {tx("screens.components.rso.admin.deleteInstallationConfirm.etesVousSurDeVouloirSupprimer")}{" "}
            <strong>
              {installation.nom} ({installation.code})
            </strong>{" "}{tx("screens.components.rso.admin.deleteInstallationConfirm.cetteActionEstIrreversibleSiCette")}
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

