"use client";

import { tx } from "@/platform/i18n/tx";
import { useState } from "react";
import { getSession, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { saveToken } from "@/lib/jwt-storage";
import { routeForRole } from "@/lib/role-landing";
import { isAuthV2 } from "@/platform/auth/iam-config";
import { explainIamCode } from "@/platform/auth/ui/iam-api";

function apiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
}

export default function SelectRolePage() {
  const router = useRouter();
  const { data: session, update } = useSession();
  const [isLoading, setIsLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  const roles = ((session as any)?.availableRoles || (session as any)?.roles || []) as string[];
  const activeRole = (session as any)?.activeRole as string | undefined;

  const chooseRole = async (role: string) => {
    setIsLoading(role);
    setError("");

    try {
      const currentSession = await getSession();
      const jwtToken = (currentSession as any)?.jwtToken;
      if (!jwtToken) {
        router.push("/login");
        return;
      }

      if (isAuthV2()) {
        // Module iam : nouvelle session dans le même établissement avec le rôle choisi, l'ancienne est révoquée. Le
        // renouvellement des jetons se fait côté serveur (platform/auth/iam-token.ts, action `switch-role`).
        const updated = (await update({ action: "switch-role", activeRole: role })) as any;
        if (updated?.iamError) {
          await update({ action: "clear-error" });
          setError(explainIamCode(updated.iamError.code, updated.iamError.retryAfterSec));
          return;
        }
        const fresh = (await getSession()) as any;
        if (fresh?.jwtToken) saveToken(fresh.jwtToken);
        router.replace(routeForRole(fresh?.activeRole ?? role));
        router.refresh();
        return;
      }

      const response = await fetch(`${apiBaseUrl()}/api/v1/auth/switch-role`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtToken}`,
        },
        body: JSON.stringify({ activeRole: role }),
      });

      if (!response.ok) {
        setError(tx("screens.selectRole.page.impossibleDeChangerDeRoleActif"));
        return;
      }

      const data = await response.json();
      saveToken(data.token);
      localStorage.removeItem("superAdminToken");
      localStorage.removeItem("superAdminEmail");
      localStorage.removeItem("superAdminSelectedTenant");
      await update({
        jwtToken: data.token,
        jwtExpiresAt: data.expiresAt,
        activeRole: data.user.activeRole,
        roles: data.user.roles,
        availableRoles: data.user.availableRoles,
        requiresRoleSelection: false,
      });

      router.replace(routeForRole(data.user.activeRole));
      router.refresh();
    } catch {
      setError(tx("screens.selectRole.page.erreurLorsDuChangementDeRole"));
    } finally {
      setIsLoading(null);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card variant="glass" className="w-full max-w-lg">
        <CardHeader>
          <CardTitle gradient>{tx("screens.selectRole.page.choisirVotreRoleActif")}</CardTitle>
          <CardDescription>
            {tx("screens.selectRole.page.vosPermissionsSerontLimiteesAuRole")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {roles.map((role) => (
            <Button
              key={role}
              variant={role === activeRole ? "default" : "outline"}
              className="w-full justify-between"
              disabled={Boolean(isLoading)}
              onClick={() => chooseRole(role)}
            >
              <span>{role}</span>
              <span>{isLoading === role ? tx("screens.selectRole.page.activation") : role === activeRole ? tx("screens.common.actuel") : tx("screens.common.choisir")}</span>
            </Button>
          ))}
          {roles.length === 0 && (
            <p className="text-sm text-muted-foreground">{tx("screens.selectRole.page.aucunRoleDisponiblePourCeCompte")}</p>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
