import { tx } from "@/platform/i18n/tx";
import { 
  BarChart3, 
  BookOpen, 
  Users, 
  FileText, 
  Settings, 
  Home, 
  Play, 
  GraduationCap, 
  User, 
  MessageCircle 
} from 'lucide-react';

export interface NavigationItem {
  label: string;
  icon: typeof Home;
  href: string;
  color: string;
  badge?: string | number;
  children?: NavigationItem[];
}

// Navigation configurations for each role
const navigationByRole = {
  admin: [
    { 
      get label() { return tx("screens.common.tableauDeBord2"); }, 
      icon: BarChart3, 
      href: "/dashboard",
      color: "text-blue-500"
    },
    { 
      get label() { return tx("screens.lib.hooks.useNavigation.gestionDesCours"); }, 
      icon: BookOpen, 
      href: "/courses",
      color: "text-blue-500",
      children: [
        { get label() { return tx("screens.common.tousLesCours"); }, icon: BookOpen, href: "/courses", color: "text-blue-400" },
        { get label() { return tx("screens.lib.hooks.useNavigation.creerUnCours"); }, icon: BookOpen, href: "/courses/create", color: "text-blue-400" },
        { get label() { return tx("screens.lib.hooks.useNavigation.categories"); }, icon: BookOpen, href: "/courses/categories", color: "text-blue-400" }
      ]
    },
    { 
      get label() { return tx("screens.common.utilisateurs"); }, 
      icon: Users, 
      href: "/users",
      color: "text-blue-500",
      children: [
        { get label() { return tx("screens.common.etudiants"); }, icon: GraduationCap, href: "/users/students", color: "text-blue-400" },
        { get label() { return tx("screens.common.parents"); }, icon: Users, href: "/users/parents", color: "text-blue-400" },
        { get label() { return tx("screens.common.enseignants"); }, icon: User, href: "/users/teachers", color: "text-blue-400" }
      ]
    },
    { 
      get label() { return tx("screens.common.rapports"); }, 
      icon: FileText, 
      href: "/reports",
      color: "text-blue-500"
    },
    { 
      get label() { return tx("screens.common.parametres"); }, 
      icon: Settings, 
      href: "/settings",
      color: "text-blue-500"
    }
  ],
  student: [
    { 
      get label() { return tx("screens.common.accueil"); }, 
      icon: Home, 
      href: "/dashboard",
      color: "text-emerald-500"
    },
    { 
      get label() { return tx("screens.common.mesCours2"); }, 
      icon: BookOpen, 
      href: "/courses",
      color: "text-emerald-500",
      children: [
        { get label() { return tx("screens.common.coursActifs"); }, icon: Play, href: "/courses/active", color: "text-emerald-400" },
        { get label() { return tx("screens.lib.hooks.useNavigation.coursTermines"); }, icon: BookOpen, href: "/courses/completed", color: "text-emerald-400" },
        { get label() { return tx("screens.lib.hooks.useNavigation.favoris"); }, icon: BookOpen, href: "/courses/favorites", color: "text-emerald-400" }
      ]
    },
    { 
      get label() { return tx("screens.common.eLearning"); }, 
      icon: Play, 
      href: "/elearning",
      color: "text-emerald-500"
    },
    { 
      get label() { return tx("screens.common.mesNotes"); }, 
      icon: GraduationCap, 
      href: "/grades",
      color: "text-emerald-500"
    },
    { 
      get label() { return tx("screens.common.profil"); }, 
      icon: User, 
      href: "/profile",
      color: "text-emerald-500"
    }
  ],
  parent: [
    { 
      get label() { return tx("screens.common.tableauDeBord2"); }, 
      icon: Home, 
      href: "/dashboard",
      color: "text-orange-500"
    },
    { 
      get label() { return tx("screens.lib.hooks.useNavigation.suiviEnfant"); }, 
      icon: Users, 
      href: "/children",
      color: "text-orange-500",
      children: [
        { get label() { return tx("screens.common.progression2"); }, icon: BarChart3, href: "/children/progress", color: "text-orange-400" },
        { get label() { return tx("screens.common.emploiDuTemps"); }, icon: FileText, href: "/children/schedule", color: "text-orange-400" },
        { get label() { return tx("screens.common.absences"); }, icon: FileText, href: "/children/absences", color: "text-orange-400" }
      ]
    },
    { 
      get label() { return tx("screens.lib.hooks.useNavigation.coursDevoirs"); }, 
      icon: BookOpen, 
      href: "/homework",
      color: "text-orange-500"
    },
    { 
      get label() { return tx("screens.common.communications"); }, 
      icon: MessageCircle, 
      href: "/messages",
      color: "text-orange-500",
      badge: 3
    },
    { 
      get label() { return tx("screens.common.parametres"); }, 
      icon: Settings, 
      href: "/settings",
      color: "text-orange-500"
    }
  ]
} as const;

// Role badge configurations
export const roleBadges = {
  admin: {
    get label() { return tx("screens.common.administrateur"); },
    className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
  },
  student: {
    get label() { return tx("screens.common.etudiant"); },
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
  },
  parent: {
    get label() { return tx("screens.common.parent"); },
    className: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"
  }
} as const;

// Hook to get navigation items based on user role
export const useNavigation = (userRole: 'admin' | 'student' | 'parent' | null) => {
  if (!userRole) return [];
  return navigationByRole[userRole] || [];
};

// Hook to get role badge configuration
export const useRoleBadge = (userRole: 'admin' | 'student' | 'parent' | null) => {
  if (!userRole) return null;
  return roleBadges[userRole] || null;
};










