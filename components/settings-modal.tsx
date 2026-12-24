"use client";

import React, { useMemo, useState } from "react";
import { BookHeart, Eye, EyeOff, Loader2, ShieldCheck, Video } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { changePasswordAction } from "@/lib/actions/auth";
import { AvCheckPanel } from "@/components/av-check-panel";
import { BackupBookPanel } from "@/components/backup-book-panel";
import { PushSettingsPanel } from "@/components/push-settings-panel";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function getPasswordStrength(pw: string): 0 | 1 | 2 | 3 {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (pw.length >= 14 && score >= 2) return 3;
  return Math.min(3, Math.max(1, score)) as 1 | 2 | 3;
}

export function SettingsModal({
  open,
  onOpenChange,
  currentPerson,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPerson: "vinay" | "ririn";
}) {
  const { lang, dict } = useLanguage();
  const [settingsTab, setSettingsTab] = useState<"av" | "backup" | "security">("av");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(
    () => getPasswordStrength(newPassword),
    [newPassword]
  );

  const reset = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 10) {
      setError(dict.settings.passwordTooShort);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(dict.settings.passwordMismatch);
      return;
    }

    setIsSaving(true);
    const res = await changePasswordAction({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setIsSaving(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    toast.success(dict.settings.passwordUpdated);
    reset();
    onOpenChange(false);
  };

  const strengthLabel =
    strength === 3
      ? dict.settings.strengthStrong
      : strength === 2
      ? dict.settings.strengthMedium
      : dict.settings.strengthWeak;

  const strengthBarClass =
    strength === 3
      ? "bg-emerald-600 w-full"
      : strength === 2
      ? "bg-amber-gold w-2/3"
      : strength === 1
      ? "bg-destructive w-1/3"
      : "w-0";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{dict.settings.title}</DialogTitle>
          <DialogDescription>{dict.settings.subtitle}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 rounded-2xl border border-border bg-paper-cream/75 px-3.5 py-2.5 text-xs">
          <ShieldCheck className="h-4 w-4 shrink-0 text-amber-gold" />
          <span className="text-muted-foreground">
            {dict.settings.signedInAs}:{" "}
            <strong className="text-foreground capitalize">
              {currentPerson === "ririn" ? "Ririn 💛" : "Vinay 🤍"}
            </strong>
          </span>
        </div>

        {/* Settings Tabs: Video & Voice Check | Backup & Book | Security */}
        <div className="grid grid-cols-3 gap-1 rounded-full border border-border bg-paper-cream p-1">
          <button
            type="button"
            onClick={() => setSettingsTab("av")}
            className={cn(
              "inline-flex min-h-[34px] items-center justify-center gap-1 rounded-full px-1 text-[11px] font-semibold transition-colors cursor-pointer",
              settingsTab === "av"
                ? "bg-[#2c2420] text-[#faf6f0] shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Video className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{dict.settings.tabAv}</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsTab("backup")}
            className={cn(
              "inline-flex min-h-[34px] items-center justify-center gap-1 rounded-full px-1 text-[11px] font-semibold transition-colors cursor-pointer",
              settingsTab === "backup"
                ? "bg-[#2c2420] text-[#faf6f0] shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <BookHeart className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{lang === "id" ? "Buku/Backup" : "Backup"}</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsTab("security")}
            className={cn(
              "inline-flex min-h-[34px] items-center justify-center gap-1 rounded-full px-1 text-[11px] font-semibold transition-colors cursor-pointer",
              settingsTab === "security"
                ? "bg-[#2c2420] text-[#faf6f0] shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{dict.settings.tabSecurity}</span>
          </button>
        </div>

        {settingsTab === "av" && open ? (
          <AvCheckPanel />
        ) : settingsTab === "backup" && open ? (
          <BackupBookPanel />
        ) : (
        <div className="space-y-4">
        <PushSettingsPanel />
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-semibold text-foreground">
              {dict.settings.changePasswordTitle}
            </h3>
            <button
              type="button"
              onClick={() => setShowPasswords((p) => !p)}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {showPasswords ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              {showPasswords ? "Hide" : "Show"}
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cp-current">{dict.settings.currentPassword}</Label>
            <Input
              id="cp-current"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cp-new">{dict.settings.newPassword}</Label>
            <Input
              id="cp-new"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            {newPassword && (
              <div className="space-y-1 pt-0.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${strengthBarClass}`}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {strengthLabel}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cp-confirm">{dict.settings.confirmPassword}</Label>
            <Input
              id="cp-confirm"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              minLength={10}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs text-destructive"
            >
              {error}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {dict.common.cancel}
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSaving ? dict.common.saving : dict.settings.savePassword}
            </Button>
          </DialogFooter>
        </form>
        </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
