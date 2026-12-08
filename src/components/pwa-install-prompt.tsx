import { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const DISMISS_KEY = "muqaranat-install-prompt-dismissed";

export function PwaInstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone) return;
    if (sessionStorage.getItem(DISMISS_KEY) === "1") return;

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIos(isIos);

    const timer = window.setTimeout(() => {
      if (isIos) setShow(true);
    }, 1800);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
      setShow(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const dismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, "1");
    setShow(false);
  };

  const install = async () => {
    if (!installEvent || busy) return;
    setBusy(true);
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted") setShow(false);
      setInstallEvent(null);
    } finally {
      setBusy(false);
    }
  };

  if (!show) return null;

  return (
    <aside
      dir="rtl"
      role="dialog"
      aria-label="تثبيت تطبيق قارِن"
      className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-lg rounded-2xl border border-white/15 bg-[#24265f] p-4 text-white shadow-2xl shadow-black/30"
    >
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
          {ios ? <Smartphone className="size-5" /> : <Download className="size-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold">ثبّت قارِن على هاتفك</p>
          {ios ? (
            <p className="mt-1 text-sm leading-6 text-white/80">
              اضغط على «مشاركة» في المتصفح، ثم اختر «إضافة إلى الشاشة الرئيسية».
            </p>
          ) : (
            <p className="mt-1 text-sm leading-6 text-white/80">
              افتح قارِن كتطبيق مستقل من شاشتك الرئيسية، ووصل إليه بسهولة في أي وقت.
            </p>
          )}
          <div className="mt-3 flex items-center gap-2">
            {!ios && installEvent && (
              <button
                type="button"
                onClick={install}
                disabled={busy}
                className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#24265f] transition hover:bg-white/90 disabled:opacity-60"
              >
                {busy ? "جارٍ التثبيت…" : "تثبيت التطبيق"}
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold text-white/90 transition hover:bg-white/10"
            >
              لاحقًا
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="إغلاق"
          className="rounded-lg p-1 text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>
    </aside>
  );
}
