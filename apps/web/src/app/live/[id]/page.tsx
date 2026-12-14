"use client";

import { tx } from "@/platform/i18n/tx";
import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { LiveSessionRoom, type LiveSessionTokenResponse } from "@ecoledigitale/ui";

/**
 * /live/[id] — joining UI for school-side live sessions.
 *
 * Both teachers and students hit this page; moderator vs participant role is decided server-side
 * by the join-token endpoint (creator + tenant admin = moderator). Notification deep-links land
 * here directly via actionUrl in dispatchNotification.
 */
export default function LiveSessionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;
  const isEndingSessionRef = React.useRef(false);

  if (!id) return null;

  const getToken = async (): Promise<LiveSessionTokenResponse> => {
    const res = await fetch(`/api/v1/live-sessions/${id}/join-token`, {
      method: "POST",
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.message ?? `HTTP ${res.status}`);
    }
    const json = await res.json();
    if (!json?.data?.token) throw new Error(tx("screens.live.pId.page.tokenManquantDansLaReponse"));
    return json.data as LiveSessionTokenResponse;
  };

  const onMute = async (identity: string) => {
    await fetch(`/api/v1/live-sessions/${id}/participants/${encodeURIComponent(identity)}/mute`, {
      method: "POST",
    });
  };

  const onKick = async (identity: string) => {
    await fetch(`/api/v1/live-sessions/${id}/participants/${encodeURIComponent(identity)}`, {
      method: "DELETE",
    });
  };

  const onEndSession = async () => {
    const ok = window.confirm(tx("screens.live.pId.page.terminerLaSeancePourTousLes"));
    if (!ok) return;
    isEndingSessionRef.current = true;
    try {
      const res = await fetch(`/api/v1/live-sessions/${id}/end`, { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? `HTTP ${res.status}`);
      }
      router.back();
    } catch (err: any) {
      isEndingSessionRef.current = false;
      window.alert(err?.message ?? tx("screens.live.pId.page.impossibleDeTerminerLaSeance"));
    }
  };

  const onLeave = () => {
    if (isEndingSessionRef.current) return;
    router.back();
  };

  return (
    <main className="fixed inset-0 z-50 overflow-hidden bg-neutral-950">
      <LiveSessionRoom
        title={tx("screens.live.pId.page.coursEnDirect")}
        getToken={getToken}
        onLeave={onLeave}
        onMuteParticipant={onMute}
        onKickParticipant={onKick}
        onEndSession={onEndSession}
      />
    </main>
  );
}
