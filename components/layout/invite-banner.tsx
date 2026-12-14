"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// Bandeau temporaire : invitation Claude Pro du fondateur. Pour le retirer,
// supprimer ce fichier et sa ligne dans app/layout.tsx.
const STORAGE_KEY = "ac-invite-claude-pro-2026-12";
const INVITE_URL = "https://claude.ai/referral/JPTvFmH4JQ?s=duet&e=web_card";

export function InviteBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Déféré pour éviter un setState synchrone dans l'effet (lint react-hooks).
    const t = setTimeout(() => {
      try {
        if (!localStorage.getItem(STORAGE_KEY)) setVisible(true);
      } catch {
        setVisible(true);
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  if (!visible || pathname.startsWith("/construction")) return null;

  function dismiss() {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* ignore */
    }
    setVisible(false);
  }

  return (
    <div
      role="region"
      aria-label="Invitation Claude Pro"
      data-invite-banner
      className="relative z-50 border-b border-border bg-primary text-primary-foreground"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-10 py-2 text-center text-sm">
        <p className="font-medium">
          Une semaine de Claude Pro offerte aux deux premiers qui s&apos;inscrivent
        </p>
        <a
          href={INVITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center rounded-md bg-primary-foreground px-3 font-semibold text-primary underline-offset-2 hover:underline"
        >
          Profiter de l&apos;invitation
        </a>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Fermer le bandeau"
        className="absolute right-1 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-lg leading-none hover:bg-primary-foreground/15"
      >
        ×
      </button>
    </div>
  );
}
