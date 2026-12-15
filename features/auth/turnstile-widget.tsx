"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Widget Cloudflare Turnstile. Placé DANS un <form>, il injecte un champ caché
 * `cf-turnstile-response` lu côté serveur. Sans clé publique → rien (dev).
 */
type TurnstileApi = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    theme: string;
    "response-field": boolean;
    callback: (token: string) => void;
    "expired-callback": () => void;
    "error-callback": () => void;
  }) => string;
  remove: (id: string) => void;
  reset: (id: string) => void;
};

export function TurnstileWidget({ onReadyChange }: {
  onReadyChange?: (ready: boolean) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [token, setToken] = useState("");
  const [failed, setFailed] = useState(false);
  const getApi = () => (window as Window & { turnstile?: TurnstileApi }).turnstile;
  const renderWidget = useCallback(() => {
    const api = getApi();
    if (!siteKey || !api || !container.current || widget.current !== null) return;
    widget.current = api.render(container.current, {
      sitekey: siteKey,
      theme: "auto",
      "response-field": false,
      callback: (value) => {
        setToken(value);
        setFailed(false);
        onReadyChange?.(true);
      },
      "expired-callback": () => {
        setToken("");
        onReadyChange?.(false);
        if (widget.current !== null) api.reset(widget.current);
      },
      "error-callback": () => {
        setToken("");
        setFailed(true);
        onReadyChange?.(false);
      },
    });
  }, [onReadyChange]);

  useEffect(() => {
    const timer = setTimeout(renderWidget, 0);
    return () => {
      clearTimeout(timer);
      if (widget.current !== null) getApi()?.remove(widget.current);
      widget.current = null;
    };
  }, [renderWidget]);

  if (!siteKey) return null;
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        async
        defer
        onReady={renderWidget}
        onError={() => {
          setFailed(true);
          onReadyChange?.(false);
        }}
      />
      <div ref={container} />
      <input type="hidden" name="cf-turnstile-response" value={token} readOnly />
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          La vérification Cloudflare n&apos;a pas abouti. Vérifie ta connexion et{" "}
          <button type="button" className="underline" onClick={() => {
            setFailed(false);
            const api = getApi();
            if (api && widget.current !== null) api.reset(widget.current);
            else window.location.reload();
          }}>réessaie</button>.
        </p>
      )}
    </>
  );
}
