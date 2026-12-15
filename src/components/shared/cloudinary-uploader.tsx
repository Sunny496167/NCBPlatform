"use client";

import { useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function CloudinaryUploader({
  folder,
  value,
  onUploaded,
  label = "Upload Image",
}: {
  folder: "players" | "teams" | "league";
  value?: string | null;
  onUploaded: (res: { url: string; publicId: string }) => void;
  label?: string;
}) {
  const [uploading, setUploading] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Only JPEG, PNG, or WEBP images are supported");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Image must be smaller than 3 MB");
      return;
    }

    setUploading(true);
    try {
      const sigRes = await fetch("/api/v1/uploads/signature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder, mimeType: file.type, fileSize: file.size }),
      });
      const sigJson = await sigRes.json();
      if (!sigRes.ok || !sigJson.success) {
        throw new Error(sigJson.error?.message ?? "Failed to initialize upload");
      }

      const { signature, timestamp, apiKey, cloudName, folder: targetFolder } = sigJson.data;
      const formData = new FormData();
      formData.append("file", file);
      formData.append("api_key", apiKey);
      formData.append("timestamp", String(timestamp));
      formData.append("signature", signature);
      formData.append("folder", targetFolder);

      const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: "POST",
        body: formData,
      });
      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok || !uploadJson.secure_url) {
        throw new Error(uploadJson.error?.message ?? "Cloudinary upload failed");
      }

      onUploaded({ url: uploadJson.secure_url, publicId: uploadJson.public_id });
      toast.success("Image uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="flex items-center gap-3">
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt="Uploaded preview"
          className="h-12 w-12 rounded-xl border border-slate-700 object-cover"
        />
      ) : (
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900 text-slate-500">
          <ImagePlus className="h-5 w-5" />
        </div>
      )}
      <label className="cursor-pointer">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFile}
          disabled={uploading}
        />
        <Button type="button" variant="outline" size="sm" asChild>
          <span>
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {uploading ? "Uploading..." : label}
          </span>
        </Button>
      </label>
    </div>
  );
}
