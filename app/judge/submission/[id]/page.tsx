"use client";

import JudgeHeader from "@/components/judge/JudgeHeader";
import JudgeSidebar from "@/components/judge/JudgeSidebar";
import NextStudent from "@/components/judge/NextStudent";
import ScoreCard, { type JudgeScore } from "@/components/judge/ScoreCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import VideoPlayer from "@/components/VideoPlayer";
import { byType, typesFor, type ScoreType } from "@/lib/scores";
import { formatStudentId } from "@/lib/utils";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";

interface Submission {
  id: number;
  student_id: number;
  original_video_key: string;
  original_video_url: string;
  created_at: string;
}

/** Each video gets its own fresh page (the key), so nothing typed for one student can carry over to the next. */
export default function JudgeSubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <JudgeSubmission key={id} submissionId={id} />;
}

function JudgeSubmission({ submissionId }: { submissionId: string }) {
  const router = useRouter();
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [judge, setJudge] = useState<{ id: number; username: string; fullName: string; scoreType?: ScoreType | null; sequenceFrom?: number | null; sequenceTo?: number | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [scores, setScores] = useState<Record<ScoreType, JudgeScore[]>>(byType(() => []));

  useEffect(() => {
    if (!submissionId) return;

    // Check authentication
    const checkAuth = async () => {
      try {
        const response = await fetch("/api/judge/auth/verify");
        const data = await response.json();

        if (data.success && data.authenticated) {
          setJudge(data.judge);
          // fetchSubmission will be called in useEffect when judge is set
        } else {
          router.push("/judge/login");
        }
      } catch (err) {
        console.error("Auth check error:", err);
        router.push("/judge/login");
      } finally {
        setCheckingAuth(false);
      }
    };

    checkAuth();
  }, [router, submissionId]);

  const fetchSubmission = async () => {
    if (!submissionId || !judge?.id) return;

    try {
      setLoading(true);
      const response = await fetch(`/api/judge/submissions/${submissionId}?judgeId=${judge.id}`);
      const data = await response.json();

      if (data.success && data.submission) {
        setSubmission(data.submission);
        await loadScores(data.submission.id);
      }
    } catch (err) {
      console.error("Error fetching submission:", err);
    } finally {
      setLoading(false);
    }
  };

  /** This judge's own scores for this video, by type. */
  const loadScores = async (id: number) => {
    try {
      const response = await fetch(`/api/judge/submissions/${id}/scores`);
      const data = await response.json();
      if (data.success) setScores(data.scores);
    } catch (err) {
      console.error("Error fetching scores:", err);
    }
  };

  useEffect(() => {
    if (judge?.id && submissionId) {
      fetchSubmission();
    }
  }, [judge, submissionId]);

  if (checkingAuth || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
        <JudgeHeader />
        <JudgeSidebar />
        <div className="lg:ml-64 flex items-center justify-center min-h-screen">
          <div className="text-gray-900 text-xl">Loading...</div>
        </div>
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
        <JudgeHeader />
        <JudgeSidebar />
        <div className="lg:ml-64 container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4 text-gray-900">Submission Not Found</h1>
            <Button onClick={() => router.push("/judge")} className="bg-[#7A1020] hover:bg-[#3A0710] text-white">
              Back to Judge Panel
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <JudgeHeader />
      <JudgeSidebar />
      <div className="lg:ml-64">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header */}
          <div className="mb-6">
            <Button onClick={() => router.push("/judge")} variant="ghost" className="mb-4 text-[#7A1020] hover:text-[#3A0710] hover:bg-gray-100">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Submissions
            </Button>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Evaluate Submission</h1>
            <div className="flex items-center gap-4">
              <p className="text-gray-600">
                Student ID: <span className="font-semibold text-[#7A1020]">{formatStudentId(submission.student_id)}</span>
              </p>
            </div>
            {judge && (
              <p className="text-sm text-[#7A1020] mt-1">
                Logged in as: <span className="font-semibold">{judge.fullName}</span> ({judge.username})
              </p>
            )}
          </div>

          <div className="max-w-5xl mx-auto">
            {/* Video Player Section */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Video Submission</CardTitle>
              </CardHeader>
              <CardContent>{judge && <VideoPlayer submissionId={submission.id} />}</CardContent>
            </Card>

            {/* One card for each mark this judge gives */}
            {judge && (
              <div className={`grid gap-6 ${judge.scoreType ? "grid-cols-1" : "grid-cols-1 md:grid-cols-3"}`}>
                {typesFor(judge.scoreType).map((type) => (
                  <ScoreCard key={type} type={type} submissionId={submission.id} judgeId={judge.id} scores={scores[type] ?? []} onSaved={() => loadScores(submission.id)} />
                ))}
              </div>
            )}
            {judge && <NextStudent submissionId={submission.id} done={typesFor(judge.scoreType).every((type) => scores[type]?.length > 0)} />}
          </div>
        </div>
      </div>
    </div>
  );
}
