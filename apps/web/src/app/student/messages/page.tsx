'use client';

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import React, { useState } from 'react';
import { useSession } from 'next-auth/react';
import { redirect } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { MessageSquare, Megaphone, Loader2, Send } from 'lucide-react';
import { useAdminMessagesForStudent, useTeacherMessagesForStudent } from '@/lib/hooks/use-student-messages';
import { Textarea } from '@/components/ui/textarea';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createApiHeaders } from '@/lib/api-utils';
import { toast } from 'sonner';
import { StudentWriteToSchoolPanel, StudentWriteToTeacherPanel } from '../components/StudentOutgoingPanels';
import { MessageChannelsField, type MessageChannels } from '@/components/messaging/MessageChannelSelector';

export default function StudentMessagesPage() {
  const { data: session, status } = useSession();
  const [activeTab, setActiveTab] = useState<'messages' | 'announcements'>('messages');
  const [messagePage, setMessagePage] = useState(1);
  const [announcementPage, setAnnouncementPage] = useState(1);
  const limit = 20;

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

  // Check if user has student role
  const roles = (session as any)?.roles ?? [];
  const isStudent = Array.isArray(roles) && roles.some((r: string) => ['student', 'Student', 'Étudiant'].includes(r));

  if (!isStudent) {
    redirect('/');
  }

  // Fetch admin messages for student
  const { data: adminMessagesData, isLoading: isLoadingAdminMessages, error: adminMessagesError } = useAdminMessagesForStudent({}, messagePage, limit);
  const adminMessages = adminMessagesData?.data?.messages || [];
  const adminMessagesPagination = adminMessagesData?.data?.pagination || null;

  // Fetch teacher messages for student
  const { data: teacherMessagesData, isLoading: isLoadingTeacherMessages, error: teacherMessagesError } = useTeacherMessagesForStudent({}, announcementPage, limit);
  const teacherMessages = teacherMessagesData?.data?.messages || [];
  const teacherMessagesPagination = teacherMessagesData?.data?.pagination || null;

  // State for reply
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState<{ [key: string]: string }>({});
  const [replyChannels, setReplyChannels] = useState<MessageChannels>({ whatsapp: false, email: false });
  const queryClient = useQueryClient();

  // Mutation for replying to teacher message
  const replyMutation = useMutation({
    mutationFn: async ({
      messageId,
      content,
      channels,
    }: {
      messageId: string;
      content: string;
      channels: MessageChannels;
    }) => {
      const headers = createApiHeaders(session);
      const userId = (session as any)?.userId || (session?.user as any)?.id;
      headers['X-User-Id'] = userId;

      // Get the message to find teacherId
      const message = teacherMessages.find((m) => m.id === messageId);
      if (!message) {
        throw new Error('Message not found');
      }

      // For now, we'll create a simple reply mechanism
      // In a real scenario, you might want to create a conversation thread
      const response = await fetch(`/api/v1/student/messages/reply-to-teacher`, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messageId,
          teacherId: message.teacherId,
          content: content.trim(),
          sendWhatsapp: channels.whatsapp,
          sendEmail: channels.email,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: tx("screens.common.failedToSendReply") }));
        throw new Error(error.message || 'Failed to send reply');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-teacher-messages'] });
      setReplyContent({});
      setReplyChannels({ whatsapp: false, email: false });
      setSelectedMessageId(null);
      toast.success(tx("screens.common.reponseEnvoyeeAvecSucces"));
    },
    onError: (error: Error) => {
      toast.error(error.message || tx("screens.student.messages.page.erreurLorsDeLEnvoiDe"));
    },
  });

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold mb-2">{tx("screens.student.messages.page.messagesInfos")}</h1>
              <p className="text-sm sm:text-base text-emerald-100">
                {tx("screens.student.messages.page.consultezVosMessagesEtLesAnnonces")}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'messages' | 'announcements')} className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 gap-2">
            <TabsTrigger value="messages" className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              {tx("screens.student.messages.page.annoncesDeLEtablissement")}
            </TabsTrigger>
            <TabsTrigger value="announcements" className="flex items-center gap-2">
              <Megaphone className="h-4 w-4" />
              {tx("screens.student.messages.page.annoncesDesEnseignants")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="messages" className="space-y-6">
            <StudentWriteToSchoolPanel />
            {/* Admin Messages Section */}
            <Card>
              <CardHeader>
                <CardTitle>{tx("screens.student.messages.page.annoncesDeLEtablissement")}</CardTitle>
                <CardDescription>
                  {tx("screens.student.messages.page.annoncesEnvoyeesParLAdministrationDe")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingAdminMessages ? (
                  <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500 mx-auto"></div>
                    <p className="text-sm text-gray-500 mt-4">{tx("screens.common.chargementDesMessages")}</p>
                  </div>
                ) : adminMessagesError ? (
                  <div className="text-center py-12 text-red-500">
                    <p>{tx("screens.common.erreurLorsDuChargementDesMessages")}</p>
                    <p className="text-sm mt-2">
                      {adminMessagesError instanceof Error ? adminMessagesError.message : tx("screens.common.uneErreurEstSurvenue")}
                    </p>
                  </div>
                ) : adminMessages.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <MessageSquare className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                    <p>{tx("screens.common.aucunMessage")}</p>
                    <p className="text-sm mt-2">{tx("screens.common.aucunMessageDeLAdministrationPour")}</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {adminMessages.map((message) => (
                      <div
                        key={message.id}
                        className={`border rounded-lg p-4 hover:bg-gray-50 transition-colors ${
                          !message.isRead ? 'border-blue-300 bg-blue-50/50' : 'border-gray-200'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <h3 className="font-semibold text-gray-900">{message.subject}</h3>
                              {!message.isRead && (
                                <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-800">
                                  {tx("screens.common.nouveau")}
                                </span>
                              )}
                              {message.priorityLevel && (
                                <span
                                  className={`text-xs px-2 py-1 rounded-full ${
                                    message.priorityLevel === 'urgent'
                                      ? 'bg-red-100 text-red-800'
                                      : message.priorityLevel === 'high'
                                      ? 'bg-orange-100 text-orange-800'
                                      : message.priorityLevel === 'normal'
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-gray-100 text-gray-800'
                                  }`}
                                >
                                  {message.priorityLevel === 'urgent'
                                    ? tx("screens.common.urgente")
                                    : message.priorityLevel === 'high'
                                    ? tx("screens.common.haute")
                                    : message.priorityLevel === 'normal'
                                    ? tx("screens.common.normale")
                                    : tx("screens.common.basse")}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-600 mb-2 line-clamp-3">{message.content}</p>
                            <div className="flex items-center gap-4 text-xs text-gray-500">
                              <span>{txn("screens.common.de2", { adminName: message.adminName })}</span>
                              <span>•</span>
                              <span>
                                {new Date(message.sentAt).toLocaleDateString(formatLocale(), {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              {message.isRead && (
                                <>
                                  <span>•</span>
                                  <span className="text-green-600">{tx("screens.common.lu")}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Pagination for admin messages */}
                    {adminMessagesPagination && adminMessagesPagination.totalPages > 1 && (
                      <div className="flex items-center justify-between pt-4 border-t">
                        <p className="text-sm text-gray-500">
                          {txn("screens.common.pageSurMessages2", { page: adminMessagesPagination.page, totalPages: adminMessagesPagination.totalPages, adminMessagesPagination: adminMessagesPagination.total })}
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setMessagePage((p) => Math.max(1, p - 1))}
                            disabled={messagePage === 1}
                          >
                            {tx("screens.common.precedent")}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setMessagePage((p) => Math.min(adminMessagesPagination.totalPages, p + 1))}
                            disabled={messagePage === adminMessagesPagination.totalPages}
                          >
                            {tx("screens.common.suivant")}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="announcements" className="space-y-6">
            <StudentWriteToTeacherPanel />
            {/* Teacher Messages Section */}
            <Card>
              <CardHeader>
                <CardTitle>{tx("screens.student.messages.page.annoncesDesEnseignants")}</CardTitle>
                <CardDescription>
                  {tx("screens.student.messages.page.messagesEtAnnoncesEnvoyesParVos")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingTeacherMessages ? (
                  <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500 mx-auto"></div>
                    <p className="text-sm text-gray-500 mt-4">{tx("screens.common.chargementDesMessages")}</p>
                  </div>
                ) : teacherMessagesError ? (
                  <div className="text-center py-12 text-red-500">
                    <p>{tx("screens.common.erreurLorsDuChargementDesMessages")}</p>
                    <p className="text-sm mt-2">
                      {teacherMessagesError instanceof Error ? teacherMessagesError.message : tx("screens.common.uneErreurEstSurvenue")}
                    </p>
                  </div>
                ) : teacherMessages.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <Megaphone className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                    <p>{tx("screens.common.aucunMessage")}</p>
                    <p className="text-sm mt-2">{tx("screens.student.messages.page.aucunMessageDeVosEnseignantsPour")}</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {teacherMessages.map((message) => (
                      <div
                        key={message.id}
                        className={`border rounded-lg p-4 hover:bg-gray-50 transition-colors ${
                          !message.isRead ? 'border-blue-300 bg-blue-50/50' : 'border-gray-200'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <h3 className="font-semibold text-gray-900">{message.subject}</h3>
                              {!message.isRead && (
                                <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-800">
                                  {tx("screens.common.nouveau")}
                                </span>
                              )}
                              {message.priorityLevel && (
                                <span
                                  className={`text-xs px-2 py-1 rounded-full ${
                                    message.priorityLevel === 'urgent'
                                      ? 'bg-red-100 text-red-800'
                                      : message.priorityLevel === 'high'
                                      ? 'bg-orange-100 text-orange-800'
                                      : message.priorityLevel === 'normal'
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-gray-100 text-gray-800'
                                  }`}
                                >
                                  {message.priorityLevel === 'urgent'
                                    ? tx("screens.common.urgente")
                                    : message.priorityLevel === 'high'
                                    ? tx("screens.common.haute")
                                    : message.priorityLevel === 'normal'
                                    ? tx("screens.common.normale")
                                    : tx("screens.common.basse")}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-600 mb-2 whitespace-pre-wrap">{message.content}</p>
                            <div className="flex items-center gap-4 text-xs text-gray-500 mb-3">
                              <span>{txn("screens.common.de", { teacherName: message.teacherName })}</span>
                              <span>•</span>
                              <span>
                                {new Date(message.sentAt).toLocaleDateString(formatLocale(), {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              {message.isRead && (
                                <>
                                  <span>•</span>
                                  <span className="text-green-600">{tx("screens.common.lu")}</span>
                                </>
                              )}
                            </div>

                            {/* Reply Section */}
                            {selectedMessageId === message.id ? (
                              <div className="mt-4 pt-4 border-t">
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    if (replyContent[message.id]?.trim()) {
                                      replyMutation.mutate({
                                        messageId: message.id,
                                        content: replyContent[message.id],
                                        channels: replyChannels,
                                      });
                                    }
                                  }}
                                  className="space-y-2"
                                >
                                  <Textarea
                                    value={replyContent[message.id] || ''}
                                    onChange={(e) =>
                                      setReplyContent({ ...replyContent, [message.id]: e.target.value })
                                    }
                                    placeholder={tx("screens.common.tapezVotreReponse")}
                                    rows={3}
                                    disabled={replyMutation.isPending}
                                    className="resize-none"
                                  />
                                  <MessageChannelsField
                                    idPrefix={`student-reply-${message.id}`}
                                    channels={replyChannels}
                                    onChange={setReplyChannels}
                                    disabled={replyMutation.isPending}
                                    templateKind="student_teacher_reply"
                                  />
                                  <div className="flex items-center justify-end gap-2">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        setSelectedMessageId(null);
                                        setReplyContent({ ...replyContent, [message.id]: '' });
                                      }}
                                      disabled={replyMutation.isPending}
                                    >
                                      {tx("screens.common.annuler")}
                                    </Button>
                                    <Button
                                      type="submit"
                                      size="sm"
                                      disabled={replyMutation.isPending || !replyContent[message.id]?.trim()}
                                      className="bg-emerald-600 hover:bg-emerald-700"
                                    >
                                      {replyMutation.isPending ? (
                                        <>
                                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                          {tx("screens.common.envoi2")}
                                        </>
                                      ) : (
                                        <>
                                          <Send className="h-4 w-4 mr-2" />
                                          {tx("screens.common.envoyer")}
                                        </>
                                      )}
                                    </Button>
                                  </div>
                                </form>
                              </div>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedMessageId(message.id)}
                                className="mt-2"
                              >
                                <Send className="h-4 w-4 mr-2" />
                                {tx("screens.common.repondre")}
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Pagination for teacher messages */}
                    {teacherMessagesPagination && teacherMessagesPagination.totalPages > 1 && (
                      <div className="flex items-center justify-between pt-4 border-t">
                        <p className="text-sm text-gray-500">
                          {txn("screens.student.messages.page.pageSurMessages", { page: teacherMessagesPagination.page, totalPages: teacherMessagesPagination.totalPages, teacherMessagesPagination: teacherMessagesPagination.total })}
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setAnnouncementPage((p) => Math.max(1, p - 1))}
                            disabled={announcementPage === 1}
                          >
                            {tx("screens.common.precedent")}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setAnnouncementPage((p) => Math.min(teacherMessagesPagination.totalPages, p + 1))}
                            disabled={announcementPage === teacherMessagesPagination.totalPages}
                          >
                            {tx("screens.common.suivant")}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

