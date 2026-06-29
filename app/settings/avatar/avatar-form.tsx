"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Loader2, ZoomIn, ZoomOut, RotateCw } from "lucide-react";
import Cropper from "react-easy-crop";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import getCroppedImg from "@/lib/canvasUtils";

export function AvatarForm({ user, profile }: { user: any; profile: any }) {
  // Existing states
  const [isUploading, setIsUploading] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  
  // Crop Mode states
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [minZoom, setMinZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [cropSize, setCropSize] = useState({ width: 320, height: 320 });
  const [optimisticAvatarUrl, setOptimisticAvatarUrl] = useState<string | null | undefined>(undefined);

  const previewImgRef = useRef<HTMLImageElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  // Cleanup object URLs on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const updateSize = () => {
      const isMobile = window.innerWidth < 768;
      setCropSize({
        width: isMobile ? 320 : 400,
        height: isMobile ? 320 : 400
      });
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();
  const router = useRouter();

  // Reset optimistic state when the actual server profile updates
  useEffect(() => {
    setOptimisticAvatarUrl(undefined);
  }, [profile?.avatar_url]);

  const avatarUrl = optimisticAvatarUrl !== undefined ? optimisticAvatarUrl : profile?.avatar_url;
  const displayName = profile?.stage_name || profile?.real_name || profile?.username || user?.email || "User";
  const initial = displayName.charAt(0).toUpperCase();

  // 1. Intercept file selection to enter Edit Mode
  function onFileSelect(file: File) {
    if (file.size > 2 * 1024 * 1024) {
      toast.error("File is too large", { description: "Avatar image must be under 2MB." });
      return;
    }
    
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error("Invalid format", { description: "Please upload a JPEG, PNG, or WEBP image." });
      return;
    }

    // Convert file to object URL and set it as selected image
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const imageUrl = URL.createObjectURL(file);
    objectUrlRef.current = imageUrl;
    setSelectedImage(imageUrl);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onFileSelect(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = ""; // reset
    }
  }

  // Drag and Drop handlers
  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelect(file);
  }

  // Crop handlers
  const onMediaLoaded = useCallback((mediaSize: any) => {
    // Calculate the required scale so the image fully covers the cropSize
    const requiredScaleX = cropSize.width / mediaSize.width;
    const requiredScaleY = cropSize.height / mediaSize.height;
    const requiredMinZoom = Math.max(requiredScaleX, requiredScaleY);
    
    setMinZoom(requiredMinZoom);
    setZoom(requiredMinZoom); // Always start exactly at the perfect crop fit
  }, [cropSize]);

  const onCropComplete = useCallback((croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  // 60FPS Render Optimization: Update DOM directly instead of React state during drag
  const onCropAreaChange = useCallback((croppedArea: any, croppedAreaPixels: any) => {
    if (previewImgRef.current) {
      previewImgRef.current.style.width = `${100 / (croppedArea.width / 100)}%`;
      previewImgRef.current.style.height = `${100 / (croppedArea.height / 100)}%`;
      previewImgRef.current.style.transform = `translate(-${croppedArea.x}%, -${croppedArea.y}%)`;
    }
  }, []);

  async function handleSaveAvatar() {
    if (!selectedImage || !croppedAreaPixels) return;
    
    // Cache variables for upload
    const imageToUpload = selectedImage;
    const cropData = croppedAreaPixels;
    const currentRotation = rotation;

    // Instantly close cropper and show loading state on main view
    setIsUploading(true);
    setSelectedImage(null);
    setZoom(1);
    setMinZoom(1);
    setRotation(0);
    
    try {
      // 1. Generate cropped image file from canvas
      const croppedFile = await getCroppedImg(imageToUpload, cropData, currentRotation);
      
      if (!croppedFile) throw new Error("Failed to crop image.");

      // 2. Cleanup old avatars to prevent bucket bloat
      const { data: oldFiles } = await supabase.storage.from("avatars").list(user.id);
      if (oldFiles && oldFiles.length > 0) {
        const filesToRemove = oldFiles.map((x) => `${user.id}/${x.name}`);
        await supabase.storage.from("avatars").remove(filesToRemove);
      }

      // 3. Upload to storage
      const fileExt = "webp"; // getCroppedImg returns webp blob
      const fileName = `${user.id}/avatar_${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, croppedFile, { upsert: true });

      if (uploadError) throw uploadError;

      // 4. Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from("avatars")
        .getPublicUrl(fileName);

      // 5. Update profile
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user.id);

      if (updateError) throw updateError;

      // 6. Update UI Optimistically BEFORE refreshing
      setOptimisticAvatarUrl(publicUrl);
      toast.success("Avatar updated successfully");
      router.refresh();
      
    } catch (error: any) {
      toast.error("Failed to save avatar", { description: error.message });
    } finally {
      setIsUploading(false);
    }
  }

  function handleCancelCrop() {
    setSelectedImage(null);
    setZoom(1);
    setMinZoom(1);
    setRotation(0);
  }

  async function handleRemove() {
    setIsRemoving(true);
    try {
      // 1. Cleanup old avatars in storage
      const { data: oldFiles } = await supabase.storage.from("avatars").list(user.id);
      if (oldFiles && oldFiles.length > 0) {
        const filesToRemove = oldFiles.map((x) => `${user.id}/${x.name}`);
        await supabase.storage.from("avatars").remove(filesToRemove);
      }

      // 2. Update profile
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: null })
        .eq("id", user.id);

      if (updateError) throw updateError;
      
      setOptimisticAvatarUrl(null); // Optimistic UI update
      toast.success("Avatar removed");
      router.refresh();
    } catch (error: any) {
      toast.error("Failed to remove avatar", { description: error.message });
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <div className="w-full">
      <h2 className="text-xl text-neutral-300 font-sans mb-6">Avatar</h2>

      {/* Main Container */}
      <div className="rounded-none border border-neutral-900 overflow-hidden bg-black">
        
        {!selectedImage ? (
          // NORMAL MODE (Drop Zone & Preview)
          <>
            {/* Dotted Grid Display Area */}
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`relative w-full h-[320px] md:h-[500px] flex items-center justify-center transition-all duration-300 cursor-pointer group border-2 ${
                isDragging ? "border-white/80 bg-[#111111]" : "border-transparent bg-[#050505] hover:bg-[#0a0a0a]"
              }`}
              style={{
                backgroundImage: 'radial-gradient(#262626 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            >
              {isDragging && (
                <div className="absolute inset-0 bg-black/60 z-20 flex items-center justify-center backdrop-blur-sm transition-all duration-200 pointer-events-none">
                  <span className="text-2xl font-bold text-white tracking-widest uppercase">Drop Image to Upload</span>
                </div>
              )}
              {/* Avatar Circle */}
              <div className={`pointer-events-none relative z-10 w-56 h-56 md:w-72 md:h-72 rounded-full border overflow-hidden shadow-2xl bg-black flex items-center justify-center transition-all duration-300 border-neutral-800 group-hover:border-neutral-600 ${
                isDragging ? "border-white scale-105" : ""
              }`}>
                {isUploading || isRemoving ? (
                  <div className="flex flex-col items-center justify-center text-neutral-400">
                    <Loader2 className="h-8 w-8 animate-spin mb-2" />
                    <span className="text-xs font-semibold uppercase tracking-wider">
                      {isUploading ? "Uploading" : "Removing"}
                    </span>
                  </div>
                ) : avatarUrl ? (
                  <Image 
                    src={avatarUrl} 
                    alt="Your Avatar" 
                    fill 
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <span className="text-9xl font-bold text-neutral-700 select-none">
                    {initial}
                  </span>
                )}
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="bg-[#050505] border-t border-neutral-800 p-4 flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <Button 
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading || isRemoving}
                  className="rounded-none font-semibold bg-white text-black hover:bg-neutral-200"
                >
                  Select New Avatar
                </Button>
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/jpeg, image/png, image/webp"
                  className="hidden"
                />
              </div>
              
              {avatarUrl && (
                <button
                  onClick={handleRemove}
                  disabled={isRemoving || isUploading}
                  className="text-[11px] font-black uppercase tracking-widest text-neutral-500 hover:text-red-500 transition-colors"
                >
                  {isRemoving ? "Removing..." : "Remove"}
                </button>
              )}
            </div>
          </>
        ) : (
          // CROP MODE
          <div className="flex flex-col">
            {/* Split Panels */}
            <div className="flex flex-col md:grid md:grid-cols-3 border-b border-neutral-800">
              
              {/* Left Panel: Cropper */}
              <div 
                className="relative h-[300px] md:h-[500px] md:col-span-2 border-b md:border-b-0 md:border-r border-neutral-800 bg-[#050505]"
                style={{
                  backgroundImage: 'radial-gradient(#262626 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              >
                <Cropper
                  image={selectedImage}
                  crop={crop}
                  zoom={zoom}
                  minZoom={minZoom}
                  rotation={rotation}
                  aspect={1}
                  cropShape="round"
                  cropSize={cropSize}
                  showGrid={false}
                  onMediaLoaded={onMediaLoaded}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                  onCropAreaChange={onCropAreaChange}
                  style={{
                    containerStyle: { background: 'transparent' },
                  }}
                />
              </div>

              {/* Right Panel: Preview Context */}
              <div className="flex flex-col items-center justify-center h-24 md:h-[500px] bg-[#080808] p-4 md:p-8 border-b md:border-b-0 border-neutral-800">
                 <div className="flex items-center space-x-3 w-full justify-center">
                    <div className="relative w-12 h-12 rounded-full overflow-hidden border border-neutral-700 bg-black flex-shrink-0 flex items-center justify-center shadow-lg">
                       {selectedImage ? (
                         <img 
                           ref={previewImgRef}
                           src={selectedImage}
                           alt="Live Preview"
                           style={{
                             position: 'absolute',
                             top: 0,
                             left: 0,
                             transformOrigin: 'top left',
                             maxWidth: 'none'
                           }}
                         />
                       ) : (
                         <Loader2 className="w-5 h-5 text-neutral-600 animate-spin" />
                       )}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-base font-bold text-neutral-200 truncate">{displayName}</span>
                      <div className="flex items-center text-[11px] text-neutral-500 mt-0.5 font-medium whitespace-nowrap">
                        <span>25 watched</span>
                        <span className="inline-block w-1 h-1 bg-neutral-600 mx-1.5" />
                        <span>10 reviewed</span>
                      </div>
                    </div>
                 </div>
              </div>
            </div>

            {/* Bottom Toolbar */}
            <div className="bg-[#050505] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              
              {/* Controls */}
              <div className="flex items-center space-x-6 flex-1 max-w-md">
                <div className="flex items-center space-x-3 w-full">
                  <ZoomOut className="w-4 h-4 text-neutral-500" />
                  <Slider
                    value={[zoom]}
                    min={minZoom}
                    max={3}
                    step={0.1}
                    onValueChange={(value) => setZoom(value[0])}
                    className="flex-1 cursor-ew-resize"
                  />
                  <ZoomIn className="w-4 h-4 text-neutral-500" />
                </div>
                
                <button 
                  onClick={() => setRotation((prev) => prev + 90)}
                  className="p-2 text-neutral-400 hover:text-white transition-colors outline-none"
                  title="Rotate 90 degrees"
                >
                  <RotateCw className="w-5 h-5" />
                </button>
              </div>

              {/* Actions */}
              <div className="flex flex-row items-center w-full md:w-auto gap-4 md:gap-3 md:space-x-3 self-end md:self-auto">
                <button
                  onClick={handleCancelCrop}
                  disabled={isUploading}
                  className="text-sm font-semibold text-neutral-400 hover:text-white transition-colors flex-1 h-12 md:h-10"
                >
                  Cancel
                </button>
                <Button 
                  onClick={handleSaveAvatar}
                  disabled={isUploading}
                  className="rounded-none font-semibold min-w-[120px] flex-1 md:w-auto md:flex-none h-12 md:h-10 bg-white text-black hover:bg-neutral-200"
                >
                  {isUploading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "Save Avatar"
                  )}
                </Button>
              </div>
            </div>

          </div>
        )}

      </div>

      <div className="mt-6 text-center">
        <p className="text-[13px] text-neutral-400 font-medium max-w-xl mx-auto">
          Avatars must be JPEG, PNG, or WEBP format with a maximum size of 2MB. Your avatar will be displayed publicly on your profile, battles, and crew pages.
        </p>
      </div>
    </div>
  );
}
