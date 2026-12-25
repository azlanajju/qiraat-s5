"use client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import LikeButton from "@/components/admin/LikeButton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import VideoPlayer from "@/components/VideoPlayer";
import { formatIstDateTime } from "@/lib/date-utils";
import { formatStudentId } from "@/lib/utils";
import { Heart, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface LikedVideo {
  id: number;
  student_id: number;
  full_name: string;
  city: string | null;
  state: string | null;
  processing_status: string;
  created_at: string;
}

export default function LikedVideosPage() {
  const router = useRouter();
  // The list stays as it was when the page opened, so a heart tapped by mistake can be tapped again.
  const [videos, setVideos] = useState<LikedVideo[] | null>(null);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState<LikedVideo | null>(null);

  useEffect(() => {
    fetch("/api/admin/likes?details=1")
      .then(async (r) => {
        if (r.status === 401) return router.push("/admin/login");
        const data = await r.json();
        if (!data.success) throw new Error(data.error);
        setVideos(data.videos);
      })
      .catch((e) => setError(e.message || "Failed to load liked videos"));
  }, [router]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <AdminSidebar />
      <div className="lg:ml-64">
        <AdminHeader />
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-2 tracking-tight flex items-center gap-2 sm:gap-3">
            <Heart className="h-6 w-6 sm:h-8 sm:w-8 text-[#7A1020]" />
            My Liked Videos
          </h1>
          <p className="mb-6 text-sm sm:text-base text-gray-600">Only you can see this list. Other admins see just the number of likes on a video, not who liked it.</p>

          {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>}
          {!error && !videos && <p className="text-gray-500">Loading...</p>}
          {videos?.length === 0 && (
            <Card className="border-0 shadow-lg p-8 text-center">
              <p className="text-gray-700">You haven&apos;t liked any videos yet.</p>
              <p className="mt-1 mb-4 text-sm text-gray-500">Tap the heart next to a video, or while watching it.</p>
              <Link href="/admin/submissions" className="font-semibold text-[#7A1020] underline underline-offset-4">
                Go to Submissions
              </Link>
            </Card>
          )}
          {!!videos?.length && (
            <Card className="border-0 shadow-lg overflow-hidden">
              <ul className="divide-y divide-gray-100">
                {videos.map((v) => (
                  <li key={v.id} className="flex items-center gap-2 sm:gap-4 p-3 sm:px-6 sm:py-4">
                    <LikeButton submissionId={v.id} name={v.full_name} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-gray-900 break-words">{v.full_name}</p>
                      <p className="text-sm text-gray-600">
                        <span className="font-semibold text-[#7A1020]">{formatStudentId(v.student_id)}</span>
                        {(v.city || v.state) && ` · ${[v.city, v.state].filter(Boolean).join(", ")}`}
                      </p>
                      <p className="text-xs text-gray-500">Submitted {formatIstDateTime(v.created_at)}</p>
                    </div>
                    {v.processing_status === "completed" ? (
                      <Button onClick={() => setPlaying(v)} size="sm" className="gap-1.5 bg-[#7A1020] hover:bg-[#3A0710] text-white">
                        <Play className="h-3.5 w-3.5" /> Play
                      </Button>
                    ) : (
                      <span className="text-xs text-gray-500">Not ready</span>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
      {playing && <VideoPlayer submissionId={playing.id} studentName={playing.full_name} onClose={() => setPlaying(null)} />}
    </div>
  );
}
