import React from "react";
import Image from "next/image";
import { Trash2 } from "lucide-react";

interface AdminImageDropzoneProps {
  previewUrl: string | null;
  inputRef: React.MutableRefObject<HTMLInputElement | null>;
  isDragging: boolean;
  setIsDragging: (isDragging: boolean) => void;
  onFileSelect: (file: File) => void;
  onRemove: () => void;
  aspectRatio?: string;
  helperText?: string;
  description?: string;
  inputId: string;
}

export function AdminImageDropzone({
  previewUrl,
  inputRef,
  isDragging,
  setIsDragging,
  onFileSelect,
  onRemove,
  aspectRatio = "aspect-video",
  helperText = "Drag and drop image here, or click to browse.",
  description,
  inputId,
}: AdminImageDropzoneProps) {
  return (
    <div className="space-y-1.5">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setIsDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          const file = event.dataTransfer.files?.[0];
          if (file) {
            onFileSelect(file);
          }
        }}
        className={`relative w-full ${aspectRatio} border border-dashed rounded-none cursor-pointer transition-colors overflow-hidden group ${
          isDragging
            ? "border-purple-500 bg-neutral-800"
            : "border-neutral-700 bg-neutral-900 hover:border-neutral-500"
        }`}
      >
        {previewUrl ? (
          <>
            <Image
              src={previewUrl}
              alt="Image preview"
              fill
              unoptimized
              className="object-cover"
            />
            {/* Hover overlay instruction */}
            <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-sm text-white text-center p-4">
              {helperText}
            </div>
            
            {/* Absolute Remove Button - top right corner */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
              className="absolute top-2 right-2 p-2 bg-black/60 hover:bg-red-600 text-white opacity-0 group-hover:opacity-100 transition-all rounded-sm z-10"
              title="Remove image"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        ) : (
          <div className="h-full w-full p-4 flex flex-col items-center justify-center text-center gap-3">
            <p className="text-sm text-neutral-400">
              {helperText}
            </p>
          </div>
        )}
      </div>

      {description && (
        <p className="text-xs text-neutral-500">
          {description}
        </p>
      )}

      <input
        id={inputId}
        name={inputId}
        type="file"
        accept="image/*"
        className="hidden"
        ref={inputRef}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            onFileSelect(file);
          }
        }}
      />
    </div>
  );
}
