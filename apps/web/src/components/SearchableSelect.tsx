"use client";

import { tx } from "@/platform/i18n/tx";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@ecoledigitale/ui";

export interface SearchableSelectOption {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  icon?: React.ReactNode;
  className?: string;
  /** Placeholder of the inner search field. */
  searchPlaceholder?: string;
  disabled?: boolean;
}

/** Hauteur maximale de la liste déroulante, et minimum en dessous duquel on ne descend pas. */
const LIST_MAX_HEIGHT = 264;
const LIST_MIN_HEIGHT = 160;
/** Champ de recherche + bordures, à déduire de la place disponible. */
const SEARCH_BAR_HEIGHT = 46;

/**
 * Select recherchable (combobox) — bouton + panneau avec champ de recherche et
 * liste filtrée. Autonome (sans dépendance combobox), même style que le Select.
 *
 * Le panneau s'ouvre toujours **vers le bas** : plutôt que de basculer au-dessus
 * du bouton quand la place manque, on borne la hauteur de la liste à l'espace
 * disponible puis on fait défiler le minimum pour amener le panneau à l'écran.
 */
export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = tx("screens.common.selectionner"),
  icon,
  className,
  searchPlaceholder = tx("screens.common.rechercher3"),
  disabled = false,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [maxListHeight, setMaxListHeight] = useState(LIST_MAX_HEIGHT);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);
  const q = query.trim().toLowerCase();
  const filtered = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;

  // Fermeture au clic extérieur.
  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [open]);

  // Réinitialise et focalise la recherche à l'ouverture.
  useEffect(() => {
    if (open) {
      setQuery("");
      const t = setTimeout(() => inputRef.current?.focus(), 0);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Amène le panneau à l'écran (défilement minimal du conteneur le plus proche).
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => panelRef.current?.scrollIntoView({ block: "nearest" }), 0);
    return () => clearTimeout(t);
  }, [open]);

  function toggle() {
    if (disabled) return;
    setOpen((o) => {
      if (!o && containerRef.current) {
        // Borne la liste à la place restante sous le bouton (marge de 8px).
        const rect = containerRef.current.getBoundingClientRect();
        const below = window.innerHeight - rect.bottom - 8;
        setMaxListHeight(
          Math.max(LIST_MIN_HEIGHT, Math.min(LIST_MAX_HEIGHT, below - SEARCH_BAR_HEIGHT))
        );
      }
      return !o;
    });
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={toggle}
        disabled={disabled}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon}
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
      </button>

      {open && (
        <div
          ref={panelRef}
          className="absolute top-full z-50 mt-1 w-full overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md"
        >
          <div className="flex items-center gap-2 border-b px-2">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  setOpen(false);
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (filtered.length > 0) {
                    onChange(filtered[0].value);
                    setOpen(false);
                  }
                }
              }}
            />
          </div>
          <div className="overflow-y-auto p-1" style={{ maxHeight: maxListHeight }}>
            {filtered.length === 0 ? (
              <p className="px-2 py-2 text-sm text-muted-foreground">{tx("screens.components.searchableSelect.aucunResultat")}</p>
            ) : (
              filtered.map((o) => {
                const isSelected = o.value === value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground",
                      isSelected && "bg-accent/50"
                    )}
                  >
                    <Check className={cn("h-4 w-4 shrink-0", isSelected ? "opacity-100" : "opacity-0")} />
                    <span className="truncate">{o.label}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
