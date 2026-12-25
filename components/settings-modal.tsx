"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookHeart,
  Camera,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Trash2,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { changePasswordAction } from "@/lib/actions/auth";
import {
  createAvatarUploadUrlAction,
  refreshMyAvatarUrlAction,
  removeMyAvatarAction,
} from "@/lib/actions/avatars";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import {
  useAvatars,
  useCoupleProfile,
  useUpdateAvatar,
} from "@/components/avatar-context";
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

/**
 * Center-crops and compresses any image file to a crisp 512x512 square JPEG blob.
 */
async function cropToAvatarBlob(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image"));
      el.src = url;
    });
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const side = Math.min(iw, ih);
    const sx = (iw - side) / 2;
    const sy = (ih - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88)
    );
    if (!blob) throw new Error("Could not encode avatar");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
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
  const router = useRouter();
  const { lang, dict } = useLanguage();
  const isId = lang === "id";
  const isTl = lang === "tl";
  const profile = useCoupleProfile();
  const avatars = useAvatars();
  const updateAvatar = useUpdateAvatar();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [settingsTab, setSettingsTab] = useState<"av" | "backup" | "security">("av");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const myName =
    currentPerson === "ririn" ? profile.wifeName : profile.husbandName;
  const myAvatar = avatars[currentPerson] ?? "";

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

  const handleAvatarSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const mime = (file.type || "").toLowerCase();
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!mime.startsWith("image/") || mime === "image/svg+xml" || ext === "svg" || ext === "svgz") {
      toast.error(
        isId
          ? "Pilih file gambar raster saja ya (JPG/PNG/WebP)."
          : isTl
          ? "Pumili ng larawang JPG/PNG/WebP lamang."
          : "Please choose a JPG, PNG, or WebP image file."
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error(
        isId
          ? "Ukuran foto maksimal 10 MB ya."
          : isTl
          ? "Hanggang 10 MB lamang ang larawan."
          : "Avatar image must be 10 MB or smaller."
      );
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const blob = await cropToAvatarBlob(file);
      const tokenRes = await createAvatarUploadUrlAction();
      if (tokenRes.error || !tokenRes.path || !tokenRes.token) {
        throw new Error(tokenRes.error ?? "Upload token failed");
      }

      const supabase = createBrowserClient();
      const { error: upErr } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(tokenRes.path, tokenRes.token, blob, {
          contentType: "image/jpeg",
          upsert: true,
        });
      if (upErr) throw upErr;

      const refreshed = await refreshMyAvatarUrlAction();
      if (refreshed.url && refreshed.slot) {
        updateAvatar(refreshed.slot, refreshed.url);
      }
      router.refresh();
      toast.success(
        isId
          ? "Foto profil berhasil diperbarui 💛"
          : isTl
          ? "Na-update na ang profile photo mo 💛"
          : "Profile picture updated 💛"
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      toast.error(msg);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (isUploadingAvatar || !myAvatar) return;
    setIsUploadingAvatar(true);
    try {
      const res = await removeMyAvatarAction();
      if (res.error) throw new Error(res.error);
      updateAvatar(currentPerson, "");
      router.refresh();
      toast.success(
        isId
          ? "Foto profil dihapus."
          : isTl
          ? "Natanggal ang profile photo."
          : "Profile picture removed."
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove photo");
    } finally {
      setIsUploadingAvatar(false);
    }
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

        {/* Account Identity & Profile Picture Uploader */}
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-paper-cream/75 px-3.5 py-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handleAvatarSelected(e)}
          />
          <button
            type="button"
            disabled={isUploadingAvatar}
            onClick={() => fileInputRef.current?.click()}
            aria-label={isId ? "Ganti foto profil" : isTl ? "Palitan ang larawan" : "Change profile photo"}
            className="group relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-gold/75 bg-ink-fixed text-base font-bold text-cream-fixed shadow-sm cursor-pointer"
          >
            {myAvatar ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={myAvatar}
                alt={myName}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <span>{myName[0]}</span>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
              {isUploadingAvatar ? (
                <Loader2 className="h-4 w-4 animate-spin text-white" />
              ) : (
                <Camera className="h-4 w-4 text-white" />
              )}
            </span>
          </button>

          <div className="min-w-0 flex-1 text-xs">
            <p className="text-muted-foreground">
              {dict.settings.signedInAs}:{" "}
              <strong className="text-foreground">
                {myName} {profile.hobbyEmoji ?? "💛"}
              </strong>
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isUploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="h-7 rounded-full px-2.5 text-[11px]"
              >
                {isUploadingAvatar ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Camera className="h-3 w-3" />
                )}
                {myAvatar
                  ? isId
                    ? "Ganti Foto"
                    : isTl
                    ? "Palitan"
                    : "Change Photo"
                  : isId
                  ? "Tambah Foto"
                  : isTl
                  ? "Magdagdag ng Foto"
                  : "Add Photo"}
              </Button>
              {myAvatar && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isUploadingAvatar}
                  onClick={() => void handleRemoveAvatar()}
                  className="h-7 rounded-full px-2 text-[11px] text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              )}
            </div>
          </div>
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
            <span className="truncate">{isId ? "Buku/Backup" : "Backup"}</span>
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
