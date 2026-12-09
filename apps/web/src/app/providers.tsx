"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { SessionProvider } from "next-auth/react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as HotToaster } from "react-hot-toast";
import { Toaster as SonnerToaster } from "sonner";
import { initChunkErrorHandler } from "@/lib/chunk-error-handler";
// Side-effect import: patches window.fetch with JWT/X-Tenant headers.
// Must be imported from a client module — server-component side-effect imports
// of "use client" modules don't run on the client under Turbopack.
import "@/lib/fetch-interceptor";
// Patch Ant Design v5 pour React 19 (Next 15 embarque React 19 pour l'App Router).
// Même contrainte que ci-dessus : à importer depuis un module client, sinon le
// patch ne s'exécute pas dans le navigateur et l'avertissement « antd: compatible »
// réapparaît au premier effet Wave (clic sur un bouton).
import "@ant-design/v5-patch-for-react-19";
import { AntdConfigProvider } from "@/lib/antd-config";
import { ThemeProvider } from "@/components/ThemeProvider";
import { TenantProvider } from "@/contexts/TenantContext";
import { IntlProvider } from "@/platform/i18n/IntlProvider";
import { TenantTheme } from "@/platform/theme/TenantTheme";
import { RegisterServiceWorker } from "@/platform/pwa/RegisterServiceWorker";
import { saveToken, removeToken } from "@/lib/jwt-storage";
import { IamSessionKeeper } from "@/platform/auth/IamSessionKeeper";

// Initialiser le gestionnaire d'erreurs de chunk immédiatement (avant React)
// Cela garantit qu'il est actif dès le chargement du module
if (typeof window !== 'undefined') {
  initChunkErrorHandler();
}

function SessionAuthSync() {
  const { data: session, status } = useSession();
  const jwtToken = (session as any)?.jwtToken as string | undefined;

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    if (status === "authenticated" && jwtToken) {
      saveToken(jwtToken);
      localStorage.removeItem("superAdminToken");
      localStorage.removeItem("superAdminEmail");
      localStorage.removeItem("superAdminSelectedTenant");
      return;
    }

    if (status === "unauthenticated") {
      removeToken();
    }
  }, [jwtToken, status]);

  return null;
}

export function Providers({ children, locale }: { children: React.ReactNode; locale?: string }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000, // 1 minute
        refetchOnWindowFocus: false,
      },
    },
  }));

  return (
    // SessionProvider AU-DESSUS de TenantProvider : le tenant de la session passe avant le sous-domaine.
    <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>
      <TenantProvider>
        <SessionAuthSync />
        <IamSessionKeeper />
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AntdConfigProvider locale={locale}>
              <IntlProvider locale={locale}>
                <AppLayout>
                  {children}
                </AppLayout>
              </IntlProvider>
              <TenantTheme />
              <RegisterServiceWorker />
              <Toaster />
              <HotToaster
                position="top-right"
                toastOptions={{
                  duration: 4000,
                  style: {
                    background: '#363636',
                    color: '#fff',
                  },
                  success: {
                    duration: 3000,
                    iconTheme: {
                      primary: '#4ade80',
                      secondary: '#fff',
                    },
                  },
                  error: {
                    duration: 5000,
                    iconTheme: {
                      primary: '#ef4444',
                      secondary: '#fff',
                    },
                  },
                }}
              />
              <SonnerToaster position="top-right" />
            </AntdConfigProvider>
            <ReactQueryDevtools initialIsOpen={false} />
          </ThemeProvider>
        </QueryClientProvider>
      </TenantProvider>
    </SessionProvider>
  );
}
