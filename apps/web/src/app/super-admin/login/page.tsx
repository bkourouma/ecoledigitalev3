"use client";

import { tx } from "@/platform/i18n/tx";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function apiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
}

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${apiBaseUrl()}/api/v1/super-admin/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });

      if (!response.ok) {
        setError(tx("screens.superAdmin.login.page.identifiantsSuperAdminInvalides"));
        return;
      }

      const data = await response.json();
      localStorage.setItem("superAdminToken", data.token);
      localStorage.setItem("superAdminEmail", data.superAdmin.email);
      router.push("/super-admin/tenants");
    } catch {
      setError(tx("screens.superAdmin.login.page.impossibleDeJoindreLApi"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card variant="glass" className="w-full max-w-md">
        <CardHeader>
          <CardTitle gradient>{tx("screens.superAdmin.login.page.superAdministration")}</CardTitle>
          <CardDescription>{tx("screens.superAdmin.login.page.connexionGlobaleHorsTenant")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="password">{tx("screens.common.motDePasse")}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? tx("screens.superAdmin.login.page.connexion") : tx("screens.common.seConnecter")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
