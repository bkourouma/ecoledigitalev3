"use client";

import { tx } from "@/platform/i18n/tx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Building2,
  Calendar,
  Users,
  Image,
  MessageSquare,
  BarChart3,
  User,
} from "lucide-react";

interface NavigationMenuProps {
  className?: string;
}

export function FormateurNavigationMenu({ className }: NavigationMenuProps) {
  const pathname = usePathname();

  const menuItems = [
    {
      label: tx("screens.components.rso.formateur.navigationMenu.dashboard"),
      href: "/rso/formateur/dashboard",
      icon: BarChart3,
    },
    {
      label: tx("screens.components.rso.formateur.navigationMenu.installations"),
      href: "/rso/formateur/installations",
      icon: Building2,
    },
    {
      label: tx("screens.common.activites"),
      href: "/rso/formateur/activities",
      icon: Calendar,
    },
    {
      label: tx("screens.common.agentsPfso"),
      href: "/rso/formateur/users",
      icon: Users,
    },
    {
      label: tx("screens.common.medias"),
      href: "/rso/formateur/media",
      icon: Image,
    },
    {
      label: "SMS",
      href: "/rso/formateur/sms",
      icon: MessageSquare,
    },
    {
      label: tx("screens.common.statistiques"),
      href: "/rso/formateur/statistics",
      icon: BarChart3,
    },
    {
      label: tx("screens.common.profil"),
      href: "/rso/formateur/profile",
      icon: User,
    },
  ];

  return (
    <nav className={cn("space-y-1", className)}>
      {menuItems.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href || pathname?.startsWith(item.href + "/");
        
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-lg transition-colors",
              isActive
                ? "bg-primary text-primary-foreground"
                : "hover:bg-accent"
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

