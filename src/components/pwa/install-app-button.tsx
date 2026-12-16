"use client";

import { useState, type ComponentProps } from "react";
import { CheckCircle2, Download, PlusSquare, Share, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePwaInstall } from "./pwa-provider";

interface InstallAppButtonProps {
  label?: string;
  hideWhenInstalled?: boolean;
  variant?: ComponentProps<typeof Button>["variant"];
  size?: ComponentProps<typeof Button>["size"];
  className?: string;
}

export function InstallAppButton({
  label = "Install App",
  hideWhenInstalled = false,
  variant = "secondary",
  size = "lg",
  className,
}: InstallAppButtonProps) {
  const { canNativeInstall, isInstalled, isIos, promptInstall } = usePwaInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled && hideWhenInstalled) {
    return null;
  }

  if (isInstalled) {
    return (
      <Button variant="outline" size={size} disabled className={className}>
        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
        App Installed
      </Button>
    );
  }

  async function handleClick() {
    if (canNativeInstall) {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        toast.success("NCBPL app installed on your device");
      }
      return;
    }
    setGuideOpen(true);
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={handleClick}
        className={className}
      >
        <Download className="h-4 w-4" />
        {label}
      </Button>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-white">
              <Smartphone className="h-5 w-5 text-emerald-400" />
              Install NCBPL Web App
            </DialogTitle>
            <p className="text-sm text-slate-400">
              Add NCB Premier League to your home screen or desktop for instant full-screen access
              to live scores and auctions.
            </p>
          </DialogHeader>

          {isIos ? (
            <ol className="space-y-3 text-sm text-slate-200">
              <li className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <Share className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                <span>
                  Tap the <strong>Share</strong> button in Safari&apos;s bottom or top toolbar.
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <PlusSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>, then confirm{" "}
                  <strong>Add</strong>.
                </span>
              </li>
            </ol>
          ) : (
            <div className="space-y-3 text-sm text-slate-200">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <p className="font-semibold text-white">Chrome / Edge (Desktop & Android)</p>
                <p className="mt-1 text-xs text-slate-400">
                  Click the <strong>Install</strong> icon in the address bar (or open the browser{" "}
                  <strong>⋮</strong> menu and choose <strong>Install NCB Premier League</strong>).
                </p>
              </div>
              <p className="text-xs text-slate-400">
                Note: Browser install prompts require HTTPS (or <code>localhost</code>) and normal
                non-incognito browsing mode.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
