"use client";

import React, { useState, useEffect } from "react";
import { Loader2, Calendar, Check, AlertCircle } from "@/components/ui/icons";
import { getMissingChannelBattlesAction, importMissingChannelVideoAction, importMultipleMissingChannelVideosAction } from "@/app/admin/youtube-channels/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import Image from "next/image";
import { format } from "date-fns";

interface MissingVideo {
  youtubeId: string;
  title: string;
  description: string | null;
  publishedAt: string | null;
  thumbnailUrl: string | null;
}

interface YoutubeChannelMissingBattlesTabProps {
  dbChannelId: string;       // Database record ID (ytc-...)
  youtubeChannelId: string; // YouTube API channel ID (UC...)
}

export default function YoutubeChannelMissingBattlesTab({
  dbChannelId,
  youtubeChannelId,
}: YoutubeChannelMissingBattlesTabProps) {
  const [videos, setVideos] = useState<MissingVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  
  // Track IDs being imported or already imported in current session
  const [importingIds, setImportingIds] = useState<Set<string>>(new Set());
  const [importedIds, setImportedIds] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBatchImporting, setIsBatchImporting] = useState(false);

  // Fetch initial batch
  useEffect(() => {
    let active = true;

    async function loadInitial() {
      setLoading(true);
      setError(null);
      setSelectedIds(new Set());
      try {
        const res = await getMissingChannelBattlesAction(youtubeChannelId);
        if (!active) return;
        
        if (res.ok) {
          setVideos(res.missingVideos || []);
          setNextPageToken(res.nextPageToken || null);
        } else {
          setError(res.error || "Failed to load missing battles.");
        }
      } catch (err: any) {
        if (!active) return;
        setError(err.message || "An unexpected error occurred.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitial();

    return () => {
      active = false;
    };
  }, [youtubeChannelId]);

  // Load more pagination
  const handleLoadMore = async () => {
    if (loadingMore || !nextPageToken) return;
    setLoadingMore(true);
    setError(null);
    try {
      const res = await getMissingChannelBattlesAction(youtubeChannelId, nextPageToken);
      if (res.ok) {
        setVideos((prev) => [...prev, ...(res.missingVideos || [])]);
        setNextPageToken(res.nextPageToken || null);
      } else {
        setError(res.error || "Failed to load more battles.");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setLoadingMore(false);
    }
  };

  // Import video trigger
  const handleImport = async (youtubeId: string) => {
    if (importingIds.has(youtubeId) || importedIds.has(youtubeId)) return;
    
    setImportingIds((prev) => {
      const next = new Set(prev);
      next.add(youtubeId);
      return next;
    });

    try {
      const res = await importMissingChannelVideoAction(dbChannelId, youtubeChannelId, youtubeId);
      if (res.ok) {
        setImportedIds((prev) => {
          const next = new Set(prev);
          next.add(youtubeId);
          return next;
        });
      } else {
        alert(res.error || `Failed to import video ${youtubeId}`);
      }
    } catch (err: any) {
      alert(err.message || "An error occurred during import.");
    } finally {
      setImportingIds((prev) => {
        const next = new Set(prev);
        next.delete(youtubeId);
        return next;
      });
    }
  };

  const handleBatchImport = async () => {
    const idsToImport = Array.from(selectedIds).filter(
      (id) => !importedIds.has(id) && !importingIds.has(id)
    );
    if (idsToImport.length === 0 || isBatchImporting) return;

    setIsBatchImporting(true);
    setImportingIds((prev) => {
      const next = new Set(prev);
      idsToImport.forEach((id) => next.add(id));
      return next;
    });

    try {
      const res = await importMultipleMissingChannelVideosAction(dbChannelId, idsToImport);
      if (res.ok) {
        const newlyImported = res.importedIds || [];
        setImportedIds((prev) => {
          const next = new Set(prev);
          newlyImported.forEach((id) => next.add(id));
          return next;
        });
        setSelectedIds((prev) => {
          const next = new Set(prev);
          newlyImported.forEach((id) => next.delete(id));
          return next;
        });
      } else {
        alert(res.error || "Failed to batch import videos.");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "An error occurred during batch import.";
      alert(message);
    } finally {
      setIsBatchImporting(false);
      setImportingIds((prev) => {
        const next = new Set(prev);
        idsToImport.forEach((id) => next.delete(id));
        return next;
      });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-grow flex-col items-center justify-center py-20 text-neutral-400">
        <Loader2 className="h-6 w-6 animate-spin text-purple-500 mb-2" />
        <span className="text-xs uppercase tracking-wider font-bold">Scanning channel for missing battles...</span>
      </div>
    );
  }

  if (error && videos.length === 0) {
    return (
      <div className="flex flex-grow flex-col items-center justify-center py-20 px-6 text-center text-neutral-400">
        <AlertCircle className="h-8 w-8 text-red-500 mb-3" />
        <p className="text-sm font-medium text-neutral-200 mb-1">Failed to scan channel</p>
        <p className="text-xs text-neutral-500 max-w-xs mb-4">{error}</p>
        <Button 
          variant="outline"
          size="sm"
          className="border-neutral-800 text-xs text-neutral-300 hover:bg-neutral-900"
          onClick={() => {
            setLoading(true);
            setError(null);
            getMissingChannelBattlesAction(youtubeChannelId).then((res) => {
              if (res.ok) {
                setVideos(res.missingVideos || []);
                setNextPageToken(res.nextPageToken || null);
              } else {
                setError(res.error || "Failed to load missing battles.");
              }
              setLoading(false);
            });
          }}
        >
          Retry Scan
        </Button>
      </div>
    );
  }

  if (videos.length === 0) {
    return (
      <div className="flex flex-grow flex-col items-center justify-center py-20 text-center text-neutral-400 px-6">
        <Check className="h-8 w-8 text-green-500 mb-3" />
        <p className="text-sm font-medium text-neutral-200">All Battle Videos Imported!</p>
        <p className="text-xs text-neutral-500 mt-1 max-w-xs">
          We scanned the recent uploads and all detected matchups are already in your database.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-grow overflow-hidden h-full">
      {/* Scrollable List Container */}
      <div className="flex-grow overflow-y-auto px-6 py-4 space-y-4 min-h-0">
        <div className="flex items-center justify-between border-b border-neutral-900 pb-2 mb-2 min-h-10">
          <div className="flex items-center gap-3">
            {(() => {
              const nonImported = videos.filter((v) => !importedIds.has(v.youtubeId) && !importingIds.has(v.youtubeId));
              const allChecked = nonImported.length > 0 && nonImported.every((v) => selectedIds.has(v.youtubeId));
              const someChecked = nonImported.length > 0 && nonImported.some((v) => selectedIds.has(v.youtubeId)) && !allChecked;
              return (
                <Checkbox
                  checked={allChecked ? true : someChecked ? "indeterminate" : false}
                  onCheckedChange={(checked) => {
                    if (checked === true) {
                      setSelectedIds(new Set(nonImported.map((v) => v.youtubeId)));
                    } else {
                      setSelectedIds(new Set());
                    }
                  }}
                  disabled={isBatchImporting || nonImported.length === 0}
                />
              );
            })()}
            <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">
              Detected Matchups ({videos.length})
            </span>
          </div>

          <div className="flex items-center gap-3">
            {selectedIds.size > 0 && (
              <Button
                size="sm"
                disabled={isBatchImporting}
                onClick={handleBatchImport}
                className="h-7 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-950/40 text-white disabled:text-neutral-500 text-[10px] rounded-none uppercase font-bold tracking-wider px-3"
              >
                {isBatchImporting ? (
                  <>
                    <Loader2 className="mr-1.5 h-3 w-3 animate-spin text-white" />
                    Importing {selectedIds.size}...
                  </>
                ) : (
                  `Import Selected (${selectedIds.size})`
                )}
              </Button>
            )}

            {error && (
              <span className="text-[10px] text-red-400 truncate max-w-[200px]" title={error}>
                Error: {error}
              </span>
            )}
          </div>
        </div>

        <div className="divide-y divide-neutral-900">
          {videos.map((video) => {
            const isImporting = importingIds.has(video.youtubeId);
            const isImported = importedIds.has(video.youtubeId);
            
            return (
              <div 
                key={video.youtubeId} 
                className="flex gap-4 py-4 first:pt-0 last:pb-0 group items-center"
              >
                {/* Selection Checkbox */}
                <div className="flex items-center w-6 justify-center shrink-0">
                  {!isImported && !isImporting && (
                    <Checkbox
                      checked={selectedIds.has(video.youtubeId)}
                      disabled={isBatchImporting}
                      onCheckedChange={(checked) => {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          if (checked === true) {
                            next.add(video.youtubeId);
                          } else {
                            next.delete(video.youtubeId);
                          }
                          return next;
                        });
                      }}
                    />
                  )}
                </div>

                {/* Video Thumbnail */}
                <div className="relative aspect-video w-24 h-[54px] shrink-0 bg-neutral-950 border border-neutral-900 overflow-hidden">
                  {video.thumbnailUrl ? (
                    <Image
                      src={video.thumbnailUrl}
                      alt=""
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      unoptimized
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-neutral-900">
                      <Loader2 className="h-4 w-4 text-neutral-800" />
                    </div>
                  )}
                </div>

                {/* Video Info */}
                <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                  <div className="space-y-1">
                    <h4 
                      className="text-xs font-bold text-neutral-200 line-clamp-2 hover:text-white cursor-pointer transition-colors"
                      onClick={() => window.open(`https://youtube.com/watch?v=${video.youtubeId}`, "_blank")}
                    >
                      {video.title}
                    </h4>
                    {video.publishedAt && (
                      <div className="flex items-center gap-1 text-[10px] text-neutral-500 font-medium">
                        <Calendar size={10} />
                        <span>{format(new Date(video.publishedAt), "MMM d, yyyy")}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Import Controls */}
                <div className="flex items-center pl-2">
                  {isImported ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-green-400 bg-green-950/20 border border-green-900/50">
                      <Check size={11} />
                      Imported
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      disabled={isImporting}
                      onClick={() => handleImport(video.youtubeId)}
                      className="h-8 border-neutral-800 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-white text-xs rounded-none uppercase font-bold tracking-wider"
                    >
                      {isImporting ? (
                        <>
                          <Loader2 className="mr-1.5 h-3 w-3 animate-spin text-purple-500" />
                          Importing
                        </>
                      ) : (
                        "Import"
                      )}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Load More Pagination */}
        {nextPageToken && (
          <div className="pt-4 pb-6 flex justify-center">
            <Button
              variant="outline"
              size="sm"
              disabled={loadingMore}
              onClick={handleLoadMore}
              className="border-neutral-800 bg-neutral-950 hover:bg-neutral-900 text-neutral-300 hover:text-white rounded-none uppercase tracking-widest font-bold text-[10px] h-9 px-6"
            >
              {loadingMore ? (
                <>
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin text-purple-500" />
                  Scanning Next Page
                </>
              ) : (
                "Load More Videos"
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
