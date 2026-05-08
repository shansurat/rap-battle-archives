import { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  FileText, 
  ExternalLink, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  Search,
  ArrowLeft,
  ChevronRight,
  Target
} from "lucide-react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";

export const metadata: Metadata = {
  title: "Transcriptions | Admin",
  description: "Manage and monitor all video transcriptions.",
};

export default async function TranscriptionsPage() {
  const supabase = createAdminClient();
  
  const { data: transcriptions, error } = await supabase
    .from("youtube_video_transcriptions")
    .select(`
      id,
      video_id,
      assembly_id,
      confidence,
      language_code,
      created_at,
      youtube_videos (
        title,
        youtube_id,
        thumbnail_url
      )
    `)
    .order("created_at", { ascending: false });

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-6 md:p-10">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-zinc-500 mb-2">
              <Link href="/admin/youtube-videos" className="hover:text-white transition-colors flex items-center gap-1">
                <ArrowLeft className="w-4 h-4" />
                Videos
              </Link>
              <ChevronRight className="w-3 h-3" />
              <span className="text-zinc-300">Transcriptions</span>
            </div>
            <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-white to-zinc-500 bg-clip-text text-transparent">
              Transcription Hub
            </h1>
            <p className="text-zinc-400 mt-2">
              Monitoring {transcriptions?.length || 0} active battle transcripts
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <Input 
                placeholder="Search transcripts..." 
                className="pl-10 bg-zinc-900/50 border-zinc-800 w-full md:w-[300px] focus:ring-zinc-700 focus:border-zinc-700 transition-all"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="max-w-7xl mx-auto">
        {error ? (
          <div className="flex flex-col items-center justify-center p-20 border border-red-900/20 bg-red-900/5 rounded-3xl">
            <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
            <h2 className="text-xl font-semibold">Failed to load transcriptions</h2>
            <p className="text-zinc-500 mt-2">{error.message}</p>
          </div>
        ) : !transcriptions || transcriptions.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-20 border border-zinc-800 bg-zinc-900/20 rounded-3xl border-dashed">
            <FileText className="w-12 h-12 text-zinc-700 mb-4" />
            <h2 className="text-xl font-semibold text-zinc-400">No transcriptions found</h2>
            <p className="text-zinc-600 mt-2 text-center max-w-sm">
              Transcribe some videos from the main videos list to see them here.
            </p>
            <Link href="/admin/youtube-videos" className="mt-6">
              <Button variant="outline" className="border-zinc-700 hover:bg-zinc-800">
                Go to Videos
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {transcriptions.map((t: any) => (
              <Card 
                key={t.id} 
                className="group relative overflow-hidden bg-zinc-900/30 border-zinc-800/50 hover:bg-zinc-900/50 hover:border-zinc-700 transition-all duration-300 backdrop-blur-sm"
              >
                <div className="flex flex-col md:flex-row p-5 gap-6">
                  {/* Thumbnail / Video Info */}
                  <div className="flex-shrink-0 w-full md:w-48 aspect-video rounded-xl overflow-hidden bg-zinc-800 border border-zinc-700/50">
                    {t.youtube_videos?.thumbnail_url ? (
                      <img 
                        src={t.youtube_videos.thumbnail_url} 
                        alt={t.youtube_videos.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <FileText className="w-8 h-8 text-zinc-600" />
                      </div>
                    )}
                  </div>

                  {/* Metadata */}
                  <div className="flex-grow min-w-0">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <h3 className="text-lg font-semibold text-zinc-100 truncate group-hover:text-white transition-colors">
                        {t.youtube_videos?.title || "Unknown Video"}
                      </h3>
                      <div className="flex items-center gap-2">
                        {t.confidence ? (
                          <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 flex items-center gap-1 px-2 py-0.5">
                            <Target className="w-3 h-3" />
                            {Math.round(t.confidence * 100)}%
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-zinc-500 border-zinc-800">
                            Processing
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-8 mt-4 text-sm text-zinc-400">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-zinc-600" />
                        <span>{formatDistanceToNow(new Date(t.created_at), { addSuffix: true })}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="capitalize text-[10px] py-0 border-zinc-800 text-zinc-500">
                          {t.language_code || "tl"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500/50" />
                        {t.assembly_id.slice(0, 8)}...
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex md:flex-col items-center justify-center gap-3">
                    <Link href={`/admin/youtube-videos?id=${t.video_id}`}>
                      <Button size="sm" variant="outline" className="w-full md:w-auto border-zinc-800 hover:bg-white hover:text-black transition-all">
                        View Video
                        <ExternalLink className="w-3 h-3 ml-2" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Background Glows */}
      <div className="fixed top-0 right-0 w-[500px] h-[500px] bg-emerald-500/5 blur-[120px] pointer-events-none -z-10" />
      <div className="fixed bottom-0 left-0 w-[500px] h-[500px] bg-blue-500/5 blur-[120px] pointer-events-none -z-10" />
    </div>
  );
}
