"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { compressImageFile, isSupportedImageFile } from "@/lib/image-compression";
import { createClient } from "@/lib/supabase/client";
import {
  createPhotoUploadUrlsAction,
  savePhotoRecordsAction,
} from "@/lib/actions/photos";
import type { MilestoneKey, SignedPhoto } from "@/lib/types";
import { todayIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface PendingPhoto {
  localId: string;
  blob: Blob;
  ext: string;
  contentType: string;
  previewUrl: string;
  caption: string;
  taken_on: string;
}

interface PhotoUploaderProps {
  entryId?: string | null;
  milestoneKey?: MilestoneKey | null;
  onUploaded?: (photos: SignedPhoto[]) => void;
  compact?: boolean;
  hideSubmitButton?: boolean;
  submitLabel?: string;
}

export function PhotoUploader({
  entryId = null,
  milestoneKey = null,
  onUploaded,
  compact = false,
  submitLabel,
}: PhotoUploaderProps) {
  const { dict } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<PendingPhoto[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setIsCompressing(true);

    const added: PendingPhoto[] = [];
    for (const file of Array.from(fileList)) {
      if (!isSupportedImageFile(file)) {
        toast.error(dict.uploader.invalidFile);
        continue;
      }
      try {
        const compressed = await compressImageFile(file);
        added.push({
          localId: crypto.randomUUID(),
          blob: compressed.blob,
          ext: compressed.ext,
          contentType: compressed.contentType,
          previewUrl: compressed.previewUrl,
          caption: "",
          taken_on: todayIsoDate(),
        });
      } catch (err) {
        const msg =
          err instanceof Error && err.message === "FILE_TOO_LARGE"
            ? "Max 10 MB per photo, sayang."
            : dict.uploader.invalidFile;
        toast.error(msg);
      }
    }

    setItems((prev) => [...prev, ...added]);
    setIsCompressing(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  const removeItem = (localId: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.localId !== localId);
    });
  };

  const updateItem = (
    localId: string,
    patch: Partial<Pick<PendingPhoto, "caption" | "taken_on">>
  ) => {
    setItems((prev) =>
      prev.map((i) => (i.localId === localId ? { ...i, ...patch } : i))
    );
  };

  const handleUpload = async () => {
    if (items.length === 0) return;
    setIsUploading(true);

    try {
      // 1. Get authenticated one-time signed upload URLs from the server (works with httpOnly cookies!)
      const signedReq = await createPhotoUploadUrlsAction(
        items.map((item) => ({ ext: item.ext }))
      );

      if (signedReq.error || !signedReq.data) {
        toast.error(signedReq.error ?? dict.uploader.uploadError);
        setIsUploading(false);
        return;
      }

      const supabase = createClient();
      const recordsToSave: Array<{
        storage_path: string;
        caption: string;
        taken_on: string | null;
        entry_id: string | null;
        milestone_key: MilestoneKey | null;
      }> = [];

      let failedCount = 0;
      let lastErrorMsg = "";

      // 2. Upload each compressed photo directly using its signed token (no JWT needed in browser)
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const target = signedReq.data[i];
        if (!target) {
          failedCount += 1;
          continue;
        }

        const { error: uploadError } = await supabase.storage
          .from("memories")
          .uploadToSignedUrl(target.path, target.token, item.blob, {
            contentType: item.contentType,
          });

        if (uploadError) {
          failedCount += 1;
          lastErrorMsg = uploadError.message;
          console.error("[PhotoUploader] uploadToSignedUrl failed:", uploadError);
          continue;
        }

        recordsToSave.push({
          storage_path: target.path,
          caption: item.caption.trim(),
          taken_on: item.taken_on || null,
          entry_id: entryId,
          milestone_key: milestoneKey,
        });
      }

      if (recordsToSave.length === 0) {
        toast.error(lastErrorMsg || dict.uploader.uploadError);
        setIsUploading(false);
        return;
      }

      const result = await savePhotoRecordsAction(recordsToSave);
      if (result.error || !result.data) {
        toast.error(result.error ?? dict.uploader.uploadError);
        setIsUploading(false);
        return;
      }

      items.forEach((i) => URL.revokeObjectURL(i.previewUrl));
      setItems([]);

      if (failedCount > 0) {
        toast.error(lastErrorMsg || dict.uploader.uploadError);
      } else {
        toast.success(dict.uploader.uploadDone);
      }

      onUploaded?.(result.data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : dict.uploader.uploadError
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isCompressing || isUploading}
        className={`group flex w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-amber-gold/45 bg-card/55 text-center transition-colors hover:border-amber-gold hover:bg-card cursor-pointer disabled:opacity-60 ${
          compact ? "px-4 py-5" : "px-6 py-8"
        }`}
      >
        <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-ivory text-amber-gold shadow-sm transition-transform group-hover:scale-105">
          {isCompressing ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <ImagePlus className="h-5 w-5" />
          )}
        </div>
        <p className="text-sm font-medium text-foreground">
          {isCompressing ? dict.uploader.compressing : dict.uploader.dropTitle}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {dict.uploader.dropSub}
        </p>
      </button>

      {items.length > 0 && (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.localId}
              className="flex gap-3 rounded-2xl border border-border bg-ivory p-3"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.previewUrl}
                alt={item.caption || dict.gallery.noCaption}
                className="h-20 w-20 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <Input
                  value={item.caption}
                  onChange={(e) =>
                    updateItem(item.localId, { caption: e.target.value })
                  }
                  placeholder={dict.uploader.captionPlaceholder}
                  className="min-h-[40px] text-sm"
                />
                <div className="flex items-center justify-between gap-2">
                  <Input
                    type="date"
                    value={item.taken_on}
                    onChange={(e) =>
                      updateItem(item.localId, { taken_on: e.target.value })
                    }
                    className="min-h-[38px] max-w-[165px] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => removeItem(item.localId)}
                    aria-label={dict.uploader.remove}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-card hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}

          <Button
            type="button"
            onClick={handleUpload}
            disabled={isUploading || isCompressing}
            className="w-full"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {dict.uploader.uploading}
              </>
            ) : (
              <>
                <UploadCloud className="h-4 w-4" />
                {submitLabel ??
                  `${dict.uploader.uploadCount} ${items.length} ${dict.uploader.photoWord} 💛`}
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
