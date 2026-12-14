"use client";

import { tx } from "@/platform/i18n/tx";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Button,
  Badge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ecoledigitale/ui";
import { Alert, AlertDescription } from "@ecoledigitale/ui";
import { Loader2, AlertCircle, ArrowLeft, Shield, Check, X } from "lucide-react";
import { getRSOToken, getRSOUserFromToken } from "@/lib/rso/auth";
import { listPermissions, type RSOPermission } from "@/lib/rso/permissions-api";

const API_BASE = "/api/v1/rso";


const roleLabels: Record<string, string> = {
  get administrateur() { return tx("screens.common.administrateur"); },
  get rso_formateur() { return tx("screens.rso.admin.permissions.page.rsoFormateur"); },
  get agent_pfso() { return tx("screens.rso.admin.permissions.page.agentPfso"); },
  get agent_surete() { return tx("screens.rso.admin.permissions.page.agentSurete"); },
};

const moduleLabels: Record<string, string> = {
  get gestion_utilisateurs() { return tx("screens.common.gestionUtilisateurs"); },
  get gestion_activites() { return tx("screens.common.gestionActivites"); },
  get gestion_installations() { return tx("screens.common.gestionInstallations"); },
};

export default function RSOAdminPermissionsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [permissions, setPermissions] = useState<RSOPermission[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check authentication and role
    const token = getRSOToken();
    if (!token) {
      router.push("/login");
      return;
    }

    const userInfo = getRSOUserFromToken();
    if (userInfo && userInfo.role !== "administrateur") {
      router.push("/login");
      return;
    }

    loadPermissions();
  }, [router]);

  const loadPermissions = async () => {
    try {
      setLoading(true);
      setError(null);

      const result = await listPermissions();
      setPermissions(result.permissions);
    } catch (err: any) {
      console.error("Error loading permissions:", err);
      setError(err.message || tx("screens.rso.admin.permissions.page.erreurLorsDuChargementDesPermissions"));
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Button variant="outline" size="sm" onClick={() => router.push("/rso/admin/dashboard")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div className="flex-1">
          <h1 className="whitespace-nowrap font-bold flex items-center gap-3 text-2xl leading-tight md:text-3xl">
            <Shield className="h-8 w-8" />
            {tx("screens.rso.admin.permissions.page.gestionDesPermissions")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {tx("screens.rso.admin.permissions.page.visualisezEtGerezLesPermissionsPar")}
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Permissions Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>{tx("screens.rso.admin.permissions.page.matriceDesPermissions")}</CardTitle>
          <CardDescription>
            {tx("screens.rso.admin.permissions.page.lesPermissionsSontConfigureesDansLa")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("screens.common.role")}</TableHead>
                  <TableHead>{tx("screens.rso.admin.permissions.page.module")}</TableHead>
                  <TableHead className="text-center">{tx("screens.common.creer")}</TableHead>
                  <TableHead className="text-center">{tx("screens.common.lire")}</TableHead>
                  <TableHead className="text-center">{tx("screens.common.modifier")}</TableHead>
                  <TableHead className="text-center">{tx("screens.common.supprimer")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {permissions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      {tx("screens.rso.admin.permissions.page.aucunePermissionTrouvee")}
                    </TableCell>
                  </TableRow>
                ) : (
                  permissions.map((perm) => (
                    <TableRow key={perm.id}>
                      <TableCell className="font-medium">{roleLabels[perm.role] || perm.role}</TableCell>
                      <TableCell>{moduleLabels[perm.module] || perm.module}</TableCell>
                      <TableCell className="text-center">
                        {perm.canCreate ? (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            <Check className="h-3 w-3 mr-1" />
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-gray-50 text-gray-500 border-gray-200">
                            <X className="h-3 w-3 mr-1" />
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {perm.canRead ? (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            <Check className="h-3 w-3 mr-1" />
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-gray-50 text-gray-500 border-gray-200">
                            <X className="h-3 w-3 mr-1" />
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {perm.canUpdate ? (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            <Check className="h-3 w-3 mr-1" />
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-gray-50 text-gray-500 border-gray-200">
                            <X className="h-3 w-3 mr-1" />
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {perm.canDelete ? (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            <Check className="h-3 w-3 mr-1" />
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-gray-50 text-gray-500 border-gray-200">
                            <X className="h-3 w-3 mr-1" />
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

