'use client';

import { tx } from "@/platform/i18n/tx";
import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Building2, GraduationCap, Loader2, Send } from 'lucide-react';
import {
  useTeacherMessageToEstablishment,
  useTeacherMessagesToStudents,
} from '@/lib/hooks/use-teacher-messages';
import { useTeacherStudentsByClass } from '@/lib/hooks/use-teachers';
import { MessageChannelsField, type MessageChannels } from '@/components/messaging/MessageChannelSelector';
import { toast } from 'sonner';

export function TeacherEstablishmentForm() {
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [channels, setChannels] = useState<MessageChannels>({ whatsapp: false, email: false });
  const mut = useTeacherMessageToEstablishment();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !content.trim()) return;
    try {
      await mut.mutateAsync({ subject: subject.trim(), content: content.trim(), sendWhatsapp: channels.whatsapp, sendEmail: channels.email });
      toast.success(tx("screens.teacher.components.communications.teacherExtraMessagingPanels.messageTransmisALEtablissement"));
      setSubject('');
      setContent('');
      setChannels({ whatsapp: false, email: false });
    } catch (err: any) {
      toast.error(err?.message || tx("screens.common.erreur"));
    }
  };

  return (
    <Card className="border-indigo-200 bg-indigo-50/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Building2 className="h-5 w-5 text-indigo-600" />
          {tx("screens.common.ecrireALEtablissement")}
        </CardTitle>
        <CardDescription>{tx("screens.teacher.components.communications.teacherExtraMessagingPanels.messageAdresseALAdministrationBoite")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label>{tx("screens.common.sujet2")}</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} disabled={mut.isPending} />
          </div>
          <div>
            <Label>{tx("screens.common.message")}</Label>
            <Textarea rows={4} value={content} onChange={(e) => setContent(e.target.value)} disabled={mut.isPending} />
          </div>
          <MessageChannelsField
            idPrefix="teacher-establishment"
            channels={channels}
            onChange={setChannels}
            disabled={mut.isPending}
            templateKind="teacher_establishment"
          />
          <Button type="submit" disabled={mut.isPending} className="gap-2">
            {mut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {tx("screens.common.envoyer")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function TeacherStudentBroadcastForm() {
  const [mode, setMode] = useState<'class' | 'multi'>('class');
  const [classId, setClassId] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [channels, setChannels] = useState<MessageChannels>({ whatsapp: false, email: false });

  const { data: studentsData, isLoading } = useTeacherStudentsByClass(selectedClassFilter, false);
  const students = studentsData?.students || [];
  const classes = studentsData?.classes || [];
  const mut = useTeacherMessagesToStudents();

  const toggle = (id: string) => {
    setSelectedIds((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !content.trim()) {
      toast.error(tx("screens.common.sujetEtMessageRequis"));
      return;
    }
    try {
      if (mode === 'class') {
        if (!classId) {
          toast.error(tx("screens.common.choisissezUneClasse"));
          return;
        }
        await mut.mutateAsync({
          classId,
          subject: subject.trim(),
          content: content.trim(),
          sendWhatsapp: channels.whatsapp,
          sendEmail: channels.email,
        });
      } else {
        if (selectedIds.length === 0) {
          toast.error(tx("screens.common.selectionnezAuMoinsUnEleve"));
          return;
        }
        await mut.mutateAsync({
          studentProfileIds: selectedIds,
          subject: subject.trim(),
          content: content.trim(),
          sendWhatsapp: channels.whatsapp,
          sendEmail: channels.email,
        });
      }
      toast.success(tx("screens.teacher.components.communications.teacherExtraMessagingPanels.messagesElevesEnvoyes"));
      setSubject('');
      setContent('');
      setSelectedIds([]);
      setChannels({ whatsapp: false, email: false });
    } catch (err: any) {
      toast.error(err?.message || tx("screens.common.erreur"));
    }
  };

  const list =
    selectedClassFilter === 'all' ? students : students.filter((s: { classId?: string }) => s.classId === selectedClassFilter);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-purple-600" />
          {tx("screens.common.messagesAuxEleves")}
        </CardTitle>
        <CardDescription>{tx("screens.teacher.components.communications.teacherExtraMessagingPanels.classeEntiereOuPlusieursElevesVos")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <RadioGroup value={mode} onValueChange={(v) => setMode(v as 'class' | 'multi')} className="flex gap-6">
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="class" id="ts1" />
              <Label htmlFor="ts1" className="cursor-pointer font-normal">
                {tx("screens.common.touteUneClasse")}
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="multi" id="ts2" />
              <Label htmlFor="ts2" className="cursor-pointer font-normal">
                {tx("screens.common.plusieursEleves")}
              </Label>
            </div>
          </RadioGroup>

          {mode === 'class' ? (
            <div>
              <Label>{tx("screens.common.classe")}</Label>
              <Select value={classId} onValueChange={setClassId}>
                <SelectTrigger>
                  <SelectValue placeholder={tx("screens.common.classe")} />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((c: { id: string; name: string }) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <>
              <div>
                <Label>{tx("screens.common.filtrerParClasse")}</Label>
                <Select value={selectedClassFilter} onValueChange={(v) => { setSelectedClassFilter(v); setSelectedIds([]); }}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tx("screens.common.toutes")}</SelectItem>
                    {classes.map((c: { id: string; name: string }) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-between items-center">
                <Label>{tx("screens.common.eleves")}</Label>
                <Button type="button" variant="outline" size="sm" onClick={() => setSelectedIds(list.map((s: { id: string }) => s.id))}>
                  {tx("screens.teacher.components.communications.teacherExtraMessagingPanels.toutSelectionnerFiltre")}
                </Button>
              </div>
              <div className="max-h-48 overflow-y-auto border rounded-md p-2 space-y-2">
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  list.map((s: { id: string; firstName: string; lastName: string }) => (
                    <label key={s.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox checked={selectedIds.includes(s.id)} onCheckedChange={() => toggle(s.id)} />
                      {s.firstName} {s.lastName}
                    </label>
                  ))
                )}
              </div>
            </>
          )}

          <div>
            <Label>{tx("screens.common.sujet2")}</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} disabled={mut.isPending} />
          </div>
          <div>
            <Label>{tx("screens.common.message")}</Label>
            <Textarea rows={5} value={content} onChange={(e) => setContent(e.target.value)} disabled={mut.isPending} />
          </div>
          <MessageChannelsField
            idPrefix="teacher-students"
            channels={channels}
            onChange={setChannels}
            disabled={mut.isPending}
            templateKind="teacher_student"
          />
          <Button type="submit" disabled={mut.isPending} className="gap-2">
            {mut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {tx("screens.teacher.components.communications.teacherExtraMessagingPanels.envoyerAuxEleves")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
