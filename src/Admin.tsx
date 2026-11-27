import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Link2, MessageCircle } from "lucide-react";
import {
  PREFIXES,
  Prefix,
  WEDDING,
  buildDisplayName,
  buildGreeting,
  buildInviteLink,
  buildInviteMessage,
  cleanName,
} from "./wedding";

type Generated = { displayName: string; link: string; message: string };

export default function Admin() {
  const [prefix, setPrefix] = useState<Prefix>("Mr.");
  const [guestName, setGuestName] = useState("");
  const [generated, setGenerated] = useState<Generated | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const livePreviewName = buildDisplayName(prefix, guestName);
  const isStale = generated !== null && generated.displayName !== livePreviewName;

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanName(guestName)) {
      setError("Please enter a guest name.");
      setGenerated(null);
      return;
    }
    setError("");
    const displayName = buildDisplayName(prefix, guestName);
    const link = buildInviteLink(window.location.origin, displayName);
    setGenerated({ displayName, link, message: buildInviteMessage(displayName, link) });
  };

  const showToast = (text: string) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2000);
  };

  const copy = async (text: string, successText: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for older browsers / non-secure contexts
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (!ok) {
        showToast("Copy failed — please copy manually");
        return;
      }
    }
    showToast(successText);
  };

  const label = "text-xs font-bold text-stone-500 uppercase tracking-widest";
  const field =
    "w-full p-3 border border-theme-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-400 bg-white text-stone-800";
  const copyBtn =
    "flex-1 inline-flex items-center justify-center gap-2 p-3 rounded-lg font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-40 disabled:cursor-not-allowed";

  return (
    <div className="min-h-screen bg-theme-50 flex items-start sm:items-center justify-center p-4 py-10 font-montserrat">
      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-xl border border-theme-100 w-full max-w-xl">
        <p className="text-center text-[10px] uppercase tracking-[0.4em] text-theme-500 font-bold mb-2">
          {WEDDING.groomName} & {WEDDING.brideName}
        </p>
        <h1 className="text-2xl sm:text-3xl font-cinzel text-theme-900 mb-8 text-center font-bold">
          Invitation Link Generator
        </h1>

        <form onSubmit={handleGenerate} className="space-y-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="prefix" className={label}>Select Prefix</label>
            <select
              id="prefix"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value as Prefix)}
              className={field}
            >
              {PREFIXES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="guestName" className={label}>Guest Name</label>
            <input
              id="guestName"
              type="text"
              value={guestName}
              onChange={(e) => { setGuestName(e.target.value); setError(""); }}
              placeholder="e.g. Sanjaya"
              autoComplete="off"
              className={field}
            />
            {livePreviewName && (
              <p className="text-xs text-stone-500">
                Display name: <span className="font-semibold text-theme-700">{livePreviewName}</span>
              </p>
            )}
            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 bg-theme-800 text-white p-4 rounded-full font-bold uppercase tracking-widest text-sm hover:bg-theme-900 transition-colors shadow-md"
          >
            <Link2 className="w-4 h-4" />
            Generate Link
          </button>
        </form>

        <div className="mt-8 pt-8 border-t border-theme-100 space-y-5">
          {generated && isStale && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
              Prefix or name changed — click <b>Generate Link</b> again to update.
            </p>
          )}

          <div className="flex flex-col gap-2">
            <span className={label}>Generated Link</span>
            <div className="p-3 bg-stone-50 border border-stone-200 rounded-lg break-all text-sm font-mono text-stone-700 min-h-[2.75rem]">
              {generated ? (
                <a href={generated.link} target="_blank" rel="noopener noreferrer" className="text-theme-700 hover:underline">
                  {generated.link}
                </a>
              ) : (
                <span className="text-stone-400">Your link will appear here</span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className={label}>Message Preview</span>
            <div className="p-4 bg-stone-50 border border-stone-200 rounded-lg text-sm text-stone-700 whitespace-pre-wrap max-h-80 overflow-y-auto">
              {generated ? (
                <>
                  <span className="font-semibold text-theme-800">{buildGreeting(generated.displayName)}</span>
                  {generated.message.slice(buildGreeting(generated.displayName).length)}
                </>
              ) : (
                <span className="text-stone-400">The personalized message will appear here</span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled={!generated}
              onClick={() => generated && copy(generated.link, "Link copied!")}
              className={`${copyBtn} bg-stone-100 text-stone-800 hover:bg-stone-200`}
            >
              <Copy className="w-4 h-4" />
              Copy Link Only
            </button>
            <button
              type="button"
              disabled={!generated}
              onClick={() => generated && copy(generated.message, "Message copied!")}
              className={`${copyBtn} bg-theme-600 text-white hover:bg-theme-700`}
            >
              <MessageCircle className="w-4 h-4" />
              Copy Full Message
            </button>
          </div>
        </div>
      </div>

      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-6 left-1/2 -translate-x-1/2 transition-all duration-300 ${toast ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"}`}
      >
        <div className="inline-flex items-center gap-2 bg-stone-900 text-white text-sm px-4 py-2.5 rounded-full shadow-lg">
          <Check className="w-4 h-4 text-green-400" />
          {toast}
        </div>
      </div>
    </div>
  );
}
