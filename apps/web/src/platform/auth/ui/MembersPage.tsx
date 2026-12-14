"use client";

import { tx } from "@/platform/i18n/tx";
import { useCallback, useEffect, useState } from "react";
import { LEGACY_ROLE_COMPOSITION } from "@ecoledigitale/contracts/v2/iam-legacy-roles";
import { Button } from "@/components/ui/button";
import { AuthShell, FormAlert } from "./AuthShell";
import { TextField } from "./fields";
import { explainIamError, iamApi } from "./iam-api";
import { useIamSession } from "./useIamSession";
import { AntSelect } from "@/platform/ui/FormField";

type Member = Awaited<ReturnType<typeof iamApi.listMembers>>["members"][number];

/** Rôles proposables à l'invitation (clés d'accès IAM = vocabulaire des comptes importés ; l'API les valide). */
const INVITABLE_ROLES: ReadonlyArray<{ key: string; label: string }> = [
  { key: "teacher", get label() { return tx("screens.common.enseignant"); } },
  { key: "student", get label() { return tx("screens.platform.auth.ui.membersPage.eleveEtudiant"); } },
  { key: "parent", get label() { return tx("screens.common.parent"); } },
  { key: "admin", get label() { return tx("screens.common.administrateur"); } },
];

const STATUS_LABEL: Record<Member["status"], string> = { get invited() { return tx("screens.platform.auth.ui.membersPage.invite"); }, get active() { return tx("screens.common.actif"); }, get suspended() { return tx("screens.common.suspendu"); }, get revoked() { return tx("screens.common.revoque"); } };

/**
 * Administration des membres de l'établissement (permissions `iam.user.read|invite|manage`, `iam.session.revoke`,
 * `iam.mfa.reset` vérifiées par l'API : un refus est affiché, jamais contourné côté interface).
 */
export function MembersPage() {
  const { status } = useIamSession();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("teacher");

  const load = useCallback(async () => {
    try {
      setMembers((await iamApi.listMembers()).members);
      setError("");
    } catch (e) {
      setError(explainIamError(e));
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") void load();
  }, [status, load]);

  const act = async (key: string, action: () => Promise<string>) => {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      setNotice(await action());
      await load();
    } catch (e) {
      setError(explainIamError(e));
    } finally {
      setBusy(null);
    }
  };

  const invite = (e: React.FormEvent) => {
    e.preventDefault();
    void act("invite", async () => {
      const wanted = email.trim().toLowerCase();
      await iamApi.inviteMember({ email: wanted, roles: [role] });
      setEmail("");
      // Un accès IAM ne donne aucun droit RBAC par lui-même : on attribue les rôles système équivalents (inverse de
      // `legacyRoleToTemplate`) à la personne invitée. Refus de l'API (permission manquante) : signalé, jamais ignoré.
      try {
        const templates = LEGACY_ROLE_COMPOSITION[role] ?? [];
        const [{ members: all }, { roles }] = await Promise.all([iamApi.listMembers(), iamApi.listRbacRoles()]);
        const identityId = all.find((m) => m.email === wanted)?.identityId;
        if (!identityId) throw new Error("introuvable");
        for (const templateKey of templates) {
          const target = roles.find((r) => r.templateKey === templateKey);
          if (target) await iamApi.assignRbacRole(identityId, target.id);
        }
      } catch {
        return tx("screens.platform.auth.ui.membersPage.invitationEnvoyeeMaisLesDroitsN");
      }
      return tx("screens.platform.auth.ui.membersPage.invitationEnvoyeeLaPersonneDefinitSon");
    });
  };

  return (
    <AuthShell title={tx("screens.platform.auth.ui.membersPage.membresDeLEtablissement")} description={tx("screens.platform.auth.ui.membersPage.invitezDesPersonnesSuspendezUnAcces")} wide>
      {error ? <FormAlert>{error}</FormAlert> : null}
      {notice ? <FormAlert kind="success">{notice}</FormAlert> : null}

      <form onSubmit={invite} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_auto_auto] sm:items-end" noValidate>
        <TextField label={tx("screens.platform.auth.ui.membersPage.adresseEMailAInviter")} type="email" autoComplete="off" autoCapitalize="off" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} required />
        <div className="space-y-1.5">
          <label htmlFor="invite-role" className="text-sm font-medium">
            {tx("screens.common.role")}
          </label>
          <AntSelect id="invite-role" className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={role} onChange={(e) => setRole(e.target.value)}>
            {INVITABLE_ROLES.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </AntSelect>
        </div>
        <Button type="submit" className="h-11" disabled={busy !== null || !email}>
          {busy === "invite" ? tx("screens.common.envoi") : tx("screens.platform.auth.ui.membersPage.inviter")}
        </Button>
      </form>

      {members === null && !error ? <p className="text-sm text-muted-foreground">{tx("screens.common.chargement")}</p> : null}
      <ul className="space-y-3" aria-label={tx("screens.platform.auth.ui.membersPage.membres")}>
        {(members ?? []).map((m) => (
          <li key={m.membershipId} className="space-y-2 rounded-lg border p-3 text-sm" data-testid="member-row">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 break-all font-medium">{m.email}</p>
              <span className="rounded bg-muted px-2 py-0.5 text-xs">{STATUS_LABEL[m.status]}</span>
            </div>
            <p className="text-muted-foreground">
              {m.roles.join(", ")}
              {m.mfaEnabled ? (" " + tx("screens.common.n2Etapes")) : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              {m.status === "active" ? (
                <Button type="button" variant="outline" className="h-11" disabled={busy !== null} onClick={() => void act(`s-${m.membershipId}`, async () => { await iamApi.updateMember(m.membershipId, { status: "suspended" }); return tx("screens.platform.auth.ui.membersPage.accesDeSuspendu", { email: m.email }); })}>
                  {tx("screens.platform.auth.ui.membersPage.suspendre")}
                </Button>
              ) : null}
              {m.status === "suspended" ? (
                <Button type="button" variant="outline" className="h-11" disabled={busy !== null} onClick={() => void act(`r-${m.membershipId}`, async () => { await iamApi.updateMember(m.membershipId, { status: "active" }); return tx("screens.platform.auth.ui.membersPage.accesDeRetabli", { email: m.email }); })}>
                  {tx("screens.platform.auth.ui.membersPage.retablir")}
                </Button>
              ) : null}
              <Button type="button" variant="outline" className="h-11" disabled={busy !== null} onClick={() => void act(`x-${m.membershipId}`, async () => { const r = await iamApi.revokeMemberSessions(m.membershipId); return tx("screens.platform.auth.ui.membersPage.sessionSRevoqueeS", { revoked: r.revoked }); })}>
                {tx("screens.platform.auth.ui.membersPage.revoquerLesSessions")}
              </Button>
              {m.mfaEnabled ? (
                <Button type="button" variant="outline" className="h-11" disabled={busy !== null} onClick={() => void act(`m-${m.membershipId}`, async () => { await iamApi.resetMemberMfa(m.membershipId); return tx("screens.platform.auth.ui.membersPage.verificationEnDeuxEtapesDeReinitialisee", { email: m.email }); })}>
                  {tx("screens.platform.auth.ui.membersPage.reinitialiserLaMfa")}
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </AuthShell>
  );
}
