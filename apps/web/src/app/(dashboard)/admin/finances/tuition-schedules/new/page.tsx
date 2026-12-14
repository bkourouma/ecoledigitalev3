"use client";

import { tx } from "@/platform/i18n/tx";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button } from "@ecoledigitale/ui";
import { ArrowLeft } from "lucide-react";
import { CreateScheduleForm } from "../components/CreateScheduleForm";

export default function NewTuitionSchedulePage() {
  const router = useRouter();

  const handleSuccess = () => {
    router.push("/admin/finances/tuition-schedules");
  };

  const handleCancel = () => {
    router.push("/admin/finances/tuition-schedules");
  };

  return (
    <div className="container mx-auto px-6 py-8 max-w-4xl">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/admin/finances/tuition-schedules")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div>
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.gDashboard.admin.finances.tuitionSchedules.new.page.nouvelEcheancier")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {tx("screens.gDashboard.admin.finances.tuitionSchedules.new.page.creezUnNouvelEcheancierDePaiement")}
          </p>
        </div>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>{tx("screens.gDashboard.admin.finances.tuitionSchedules.new.page.informationsDeLEcheancier")}</CardTitle>
          <CardDescription>
            {tx("screens.gDashboard.admin.finances.tuitionSchedules.new.page.remplissezLesInformationsPourCreerUn")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateScheduleForm
            onSuccess={handleSuccess}
            onCancel={handleCancel}
          />
        </CardContent>
      </Card>
    </div>
  );
}

