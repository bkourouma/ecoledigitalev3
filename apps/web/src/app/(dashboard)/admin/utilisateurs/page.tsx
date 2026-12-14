"use client";

import { tx } from "@/platform/i18n/tx";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Loader2, UserPlus, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useAdminManagedUsers,
  useAdminRoles,
  useCreateAdminUser,
  useSetUserAdminRole,
} from "@/lib/hooks/use-admin-roles";

const NO_ROLE = "__none__";

function hasAdminAccess(roles: unknown): boolean {
  if (!Array.isArray(roles)) return false;
  return roles.some((role) =>
    ["admin", "super_admin", "administrateur", "owner"].includes(String(role).toLowerCase())
  );
}

const EMPTY_FORM = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  adminRoleId: "",
};

export default function AdminUsersPage() {
  const { data: session, status } = useSession();

  const rolesQ = useAdminRoles();
  const usersQ = useAdminManagedUsers();
  const createUser = useCreateAdminUser();
  const setUserRole = useSetUserAdminRole();

  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
        {tx("screens.common.chargement")}
      </div>
    );
  }

  if (!session) redirect("/login");

  if (!hasAdminAccess((session as { roles?: string[] }).roles)) {
    return (
      <div className="p-6">
        <Card className="max-w-lg border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-800 text-base">{tx("screens.common.accesRefuse")}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-red-700">
            {tx("screens.common.cettePageEstReserveeAuxAdministrateurs")}
          </CardContent>
        </Card>
      </div>
    );
  }

  const roles = (rolesQ.data?.roles ?? []).filter((role) => role.isActive);
  const users = usersQ.data?.users ?? [];

  async function submit() {
    setFormError(null);
    setNotice(null);

    if (!form.firstName.trim() || !form.lastName.trim()) {
      setFormError(tx("screens.gDashboard.admin.utilisateurs.page.leNomEtLePrenomSont"));
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      setFormError(tx("screens.gDashboard.admin.utilisateurs.page.adresseEmailInvalide"));
      return;
    }
    if (form.password.length < 6) {
      setFormError(tx("screens.gDashboard.admin.utilisateurs.page.leMotDePasseDoitContenir"));
      return;
    }
    if (!form.adminRoleId) {
      setFormError(tx("screens.gDashboard.admin.utilisateurs.page.selectionnezUnRole"));
      return;
    }

    try {
      await createUser.mutateAsync({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        adminRoleId: form.adminRoleId,
      });
      setNotice(tx("screens.gDashboard.admin.utilisateurs.page.utilisateurCree", { firstName: form.firstName, lastName: form.lastName }));
      setForm(EMPTY_FORM);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : tx("screens.gDashboard.admin.utilisateurs.page.creationImpossible"));
    }
  }

  async function changeRole(userId: string, value: string) {
    setFormError(null);
    setNotice(null);
    try {
      await setUserRole.mutateAsync({
        userId,
        adminRoleId: value === NO_ROLE ? null : value,
      });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : tx("screens.gDashboard.admin.utilisateurs.page.affectationImpossible"));
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Users className="h-6 w-6 text-blue-600" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{tx("screens.common.utilisateurs")}</h1>
          <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
            {tx("screens.gDashboard.admin.utilisateurs.page.creezDesComptesEtAttribuezLeur")}
          </p>
        </div>
      </div>

      {notice ? (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {notice}
        </div>
      ) : null}

      {/* ----------------------------------------------------------------- */}
      {/* Enregistrement d'un utilisateur                                    */}
      {/* ----------------------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.gDashboard.admin.utilisateurs.page.enregistrerUnUtilisateur")}</CardTitle>
          <CardDescription>
            {tx("screens.gDashboard.admin.utilisateurs.page.leCompteRecoitLeRoleSocle")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {roles.length === 0 && !rolesQ.isLoading ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {tx("screens.gDashboard.admin.utilisateurs.page.aucunRoleActifNExiste")}{" "}
              <Link href="/admin/roles" className="underline font-medium">
                {tx("screens.gDashboard.admin.utilisateurs.page.creezDAbordUnRole")}
              </Link>{" "}{tx("screens.gDashboard.admin.utilisateurs.page.pourPouvoirEnregistrerUnUtilisateur")}
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="lastName">{tx("screens.common.nom")}</Label>
              <Input
                id="lastName"
                value={form.lastName}
                onChange={(e) => setForm((prev) => ({ ...prev, lastName: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="firstName">{tx("screens.gDashboard.admin.utilisateurs.page.prenoms")}</Label>
              <Input
                id="firstName"
                value={form.firstName}
                onChange={(e) => setForm((prev) => ({ ...prev, firstName: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">{tx("screens.common.email")}</Label>
              <Input
                id="email"
                type="email"
                autoComplete="off"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{tx("screens.gDashboard.admin.utilisateurs.page.motDePasse")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder={tx("screens.gDashboard.admin.utilisateurs.page.n6CaracteresMinimum")}
                value={form.password}
                onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">{tx("screens.gDashboard.admin.utilisateurs.page.role")}</Label>
              <Select
                value={form.adminRoleId}
                onValueChange={(value) => setForm((prev) => ({ ...prev, adminRoleId: value }))}
              >
                <SelectTrigger id="role">
                  <SelectValue placeholder={tx("screens.gDashboard.admin.utilisateurs.page.selectionnerUnRole")} />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {formError ? <p className="text-sm text-red-600">{formError}</p> : null}

          <Button type="button" onClick={submit} disabled={createUser.isPending}>
            {createUser.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <UserPlus className="h-4 w-4 mr-2" />
            )}
            {tx("screens.common.enregistrer")}
          </Button>
        </CardContent>
      </Card>

      {/* ----------------------------------------------------------------- */}
      {/* Liste des utilisateurs                                             */}
      {/* ----------------------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.gDashboard.admin.utilisateurs.page.utilisateursDeLEtablissement")}</CardTitle>
          <CardDescription>
            {tx("screens.gDashboard.admin.utilisateurs.page.accesCompletSignifieQuAucunRole")}
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {usersQ.isLoading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {tx("screens.gDashboard.admin.utilisateurs.page.chargementDesUtilisateurs")}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("screens.common.utilisateur")}</TableHead>
                  <TableHead>{tx("screens.gDashboard.admin.utilisateurs.page.rolesSocle")}</TableHead>
                  <TableHead className="w-[260px]">{tx("screens.gDashboard.admin.utilisateurs.page.roleAdministratif")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.userId}>
                    <TableCell>
                      <div className="font-medium">
                        {user.lastName} {user.firstName}
                      </div>
                      <div className="text-xs text-muted-foreground">{user.email}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {user.roleKeys.length === 0 ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          user.roleKeys.map((key) => (
                            <Badge key={key} variant="outline" className="text-xs">
                              {key}
                            </Badge>
                          ))
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={user.adminRoleId ?? NO_ROLE}
                        onValueChange={(value) => changeRole(user.userId, value)}
                        disabled={setUserRole.isPending}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NO_ROLE}>{tx("screens.gDashboard.admin.utilisateurs.page.accesCompletAucunRole")}</SelectItem>
                          {roles.map((role) => (
                            <SelectItem key={role.id} value={role.id}>
                              {role.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
