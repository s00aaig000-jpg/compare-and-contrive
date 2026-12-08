import { useEffect, useState } from "react";
import { Download, Smartphone, X, Share, MoreVertical } from "lucide-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const DISMISS_KEY = "muqaranat-install-prompt-dismissed";

export function PwaInstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [show, setShow] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [ios, setIos] = useState(false);
  const [busy, setBusy] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) {
      setInstalled(true);
      return;
    }

    const isIosDevice = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIos(isIosDevice);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
      if (sessionStorage.getItem(DISMISS_KEY) !== "1") setShow(true);
    };
    const onInstalled = () => {
      setInstalled(true);
      setShow(false);
      setHelpOpen(false);
      setInstallEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, "1");
    setShow(false);
  };

  const install = async () => {
    if (busy) return;
    if (!installEvent) {
      setHelpOpen(true);
      setShow(false);
      return;
    }

    setBusy(true);
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted") {
        setShow(false);
        setHelpOpen(false);
      }
      setInstallEvent(null);
    } catch {
      setHelpOpen(true);
    } finally {
      setBusy(false);
    }
  };

  if (installed) return null;

  return (
    <>
      <button
        type="button"
        onClick={install}
        className="fixed bottom-4 left-4 z-[90] inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#272964] px-4 py-3 text-sm font-extrabold text-white shadow-xl shadow-black/20 transition hover:-translate-y-0.5 hover:bg-[#34377b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        aria-label="تثبيت تطبيق قارن وابتكر"
      >
        <Download className="size-4" />
        تثبيت التطبيق
      </button>

      {show && (
        <aside
          dir="rtl"
          role="dialog"
          aria-label="تثبيت تطبيق قارن وابتكر"
          className="fixed inset-x-3 bottom-20 z-[100] mx-auto max-w-lg rounded-2xl border border-white/15 bg-[#24265f] p-4 text-white shadow-2xl shadow-black/30"
        >
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <Smartphone className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold">ثبّت قارن وابتكر على هاتفك</p>
              <p className="mt-1 text-sm leading-6 text-white/80">
                أضفه إلى الشاشة الرئيسية وافتحه كتطبيق مستقل بأيقونته، دون شريط المتصفح.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button type="button" onClick={install} disabled={busy} className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#24265f] disabled:opacity-60">
                  {busy ? "جارٍ التثبيت…" : "تثبيت الآن"}
                </button>
                <button type="button" onClick={dismiss} className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold text-white/90">
                  لاحقًا
                </button>
              </div>
            </div>
            <button type="button" onClick={dismiss} aria-label="إغلاق" className="rounded-lg p-1 text-white/70 hover:bg-white/10">
              <X className="size-4" />
            </button>
          </div>
        </aside>
      )}

      {helpOpen && (
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/55 p-3 sm:items-center" role="presentation" onClick={() => setHelpOpen(false)}>
          <section dir="rtl" role="dialog" aria-modal="true" aria-labelledby="install-help-title" onClick={(event) => event.stopPropagation()} className="w-full max-w-md rounded-3xl border border-border bg-background p-5 text-foreground shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Smartphone className="size-5" /></div>
              <button type="button" onClick={() => setHelpOpen(false)} aria-label="إغلاق" className="rounded-xl p-2 hover:bg-muted"><X className="size-5" /></button>
            </div>
            <h2 id="install-help-title" className="text-lg font-extrabold">إضافة التطبيق إلى جهازك</h2>
            {ios ? (
              <ol className="mt-3 space-y-3 text-sm leading-7 text-muted-foreground">
                <li className="flex items-start gap-2"><Share className="mt-1 size-4 shrink-0 text-primary" /> اضغط زر «مشاركة» في Safari.</li>
                <li>اختر «إضافة إلى الشاشة الرئيسية» ثم اضغط «إضافة».</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-3 text-sm leading-7 text-muted-foreground">
                <li className="flex items-start gap-2"><MoreVertical className="mt-1 size-4 shrink-0 text-primary" /> افتح قائمة المتصفح ⋮.</li>
                <li>اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» ثم أكّد التثبيت.</li>
                <li>إذا لم يظهر الخيار، افتح الموقع في Chrome وحدّث الصفحة وتأكد من اتصالك بالإنترنت.</li>
              </ol>
            )}
            <p className="mt-4 rounded-xl bg-muted p-3 text-xs leading-6 text-muted-foreground">
              بعد التثبيت ستجد أيقونة التطبيق على الشاشة الرئيسية، ويعمل في نافذة مستقلة. المقارنات المباشرة تحتاج اتصالاً بالإنترنت.
            </p>
            <button type="button" onClick={() => setHelpOpen(false)} className="mt-4 w-full rounded-xl bg-primary px-4 py-3 font-bold text-primary-foreground">حسنًا</button>
          </section>
        </div>
      )}
    </>
  );
}
