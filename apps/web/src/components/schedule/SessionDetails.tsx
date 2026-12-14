"use client";

import { tx } from "@/platform/i18n/tx";
import React, { useEffect, useState } from "react";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, Input, Label } from "@ecoledigitale/ui";
import { AddLiveSessionButton } from "@/components/live-sessions/AddLiveSessionButton";

type Props = {
  id: string;
  initialNotes?: string;
  onUpdated: () => void;
  onDeleted: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
};

export default function SessionDetails({
  id,
  initialNotes,
  onUpdated,
  onDeleted,
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}: Props) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [notes, setNotes] = useState(initialNotes || "");
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  useEffect(() => {
    setNotes(initialNotes || "");
  }, [id, initialNotes]);

  const save = async () => {
    const res = await fetch(`/api/v1/sessions/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'x-tenant': 'default' }, body: JSON.stringify({ notes }) });
    if (res.ok) { setOpen(false); onUpdated(); }
  };

  const del = async () => {
    if (!confirm(tx("screens.components.schedule.sessionDetails.supprimerCetteSession"))) return;
    const res = await fetch(`/api/v1/sessions/${id}`, { method: 'DELETE', headers: { 'x-tenant': 'default' } });
    if (res.status === 204) { setOpen(false); onDeleted(); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          <Button size="sm" variant="secondary">{tx("screens.common.details")}</Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tx("screens.components.schedule.sessionDetails.modifierLaSession")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>{tx("screens.common.notes")}</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
          <div className="rounded-md border border-dashed border-blue-200 bg-blue-50 p-3">
            <p className="mb-2 text-xs font-medium text-blue-900">{tx("screens.components.schedule.sessionDetails.coursEnLigne")}</p>
            <AddLiveSessionButton parentType="instance" parentId={id} />
          </div>
          <div className="flex justify-between">
            <Button variant="destructive" onClick={del}>{tx("screens.common.supprimer")}</Button>
            <div className="space-x-2">
              <Button variant="secondary" onClick={() => setOpen(false)}>{tx("screens.common.annuler")}</Button>
              <Button onClick={save}>{tx("screens.common.enregistrer")}</Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}


