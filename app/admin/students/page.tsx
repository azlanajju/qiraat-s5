"use client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import VideoPlayer from "@/components/VideoPlayer";
import { formatStudentId } from "@/lib/utils";
import { PreviousBadge } from "@/components/admin/PreviousBadge";
import type { PreviousMatch } from "@/lib/previous-participants";
import { ArrowLeft, Calendar, Download, Eye, FileText, History, Play, Upload, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { heardFromLabel, srcLabel } from "@/lib/referral";
import { useEffect, useState } from "react";

interface Student {
  id: number;
  full_name: string;
  phone: string;
  date_of_birth: string;
  city: string;
  state: string;
  status: string;
  created_at: string;
  video_count: number;
  last_video_date: string | null;
  uploaded_by_admin_name?: string | null;
  latest_submission_id: number | null;
  id_card_key: string | null;
  id_card_url: string | null;
  src?: string | null;
  heard_from?: string | null;
  previous?: PreviousMatch | null;
}

export default function AdminStudents() {
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [noSubmissionsFilter, setNoSubmissionsFilter] = useState(false);
  const [availableStates, setAvailableStates] = useState<string[]>([]);
  const [availableCities, setAvailableCities] = useState<string[]>([]);
  const [selectedIdCard, setSelectedIdCard] = useState<{ studentId: number; signedUrl: string; fileName: string } | null>(null);
  const [loadingIdCard, setLoadingIdCard] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<{ submissionId: number; name: string } | null>(null);
  const [isLoadingVideo, setIsLoadingVideo] = useState(false);
  const [preloadVideoUrl, setPreloadVideoUrl] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [lastYear, setLastYear] = useState<{ season: number; count: number } | null>(null);
  const [lastYearBusy, setLastYearBusy] = useState(false);
  const [lastYearNotice, setLastYearNotice] = useState<{ ok: boolean; text: string } | null>(null);
  
  // Video upload state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadingForStudent, setUploadingForStudent] = useState<Student | null>(null);
  const [uploadVideoFile, setUploadVideoFile] = useState<File | null>(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStep, setUploadStep] = useState("");

  useEffect(() => {
    // Check authentication
    const checkAuth = async () => {
      try {
        const response = await fetch("/api/admin/auth/verify");
        const data = await response.json();

        if (data.success && data.authenticated) {
          fetchStudents();
        } else {
          router.push("/admin/login");
        }
      } catch (err) {
        console.error("Auth check error:", err);
        router.push("/admin/login");
      } finally {
        setCheckingAuth(false);
      }
    };

    checkAuth();
  }, [router]);

  const fetchFilterOptions = async (state?: string) => {
    try {
      const url = state ? `/api/admin/students/filter-options?state=${encodeURIComponent(state)}` : "/api/admin/students/filter-options";
      const response = await fetch(url);
      const data = await response.json();
      if (data.success) {
        setAvailableStates(data.states || []);
        setAvailableCities(data.cities || []);
      }
    } catch (err) {
      console.error("Error fetching filter options:", err);
    }
  };

  // Fetch filter options on initial load
  useEffect(() => {
    if (!checkingAuth) {
      fetchFilterOptions();
    }
  }, [checkingAuth]);

  // Fetch cities when state filter changes
  useEffect(() => {
    if (!checkingAuth) {
      fetchFilterOptions(stateFilter || undefined);
      if (!stateFilter) {
        setCityFilter(""); // Clear city filter when state is cleared
      }
    }
  }, [stateFilter, checkingAuth]);

  useEffect(() => {
    if (!checkingAuth) {
      fetchStudents();
    }
  }, [page, statusFilter, search, dateFrom, dateTo, stateFilter, cityFilter, noSubmissionsFilter, checkingAuth]);

  useEffect(() => {
    if (checkingAuth) return;
    fetch("/api/admin/students/previous")
      .then((r) => r.json())
      .then((d) => d.success && setLastYear({ season: d.season, count: d.count }))
      .catch(() => {});
  }, [checkingAuth]);

  const importLastYear = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setLastYearBusy(true);
    setLastYearNotice(null);
    try {
      const res = await fetch("/api/admin/students/previous", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: await file.text() }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.success) throw new Error(d.error || "Could not load the list");
      setLastYear((y) => ({ season: y?.season ?? 4, count: d.count }));
      setLastYearNotice({ ok: true, text: `Last year's list loaded: ${d.count.toLocaleString("en-IN")} children.${d.invalidCount ? ` ${d.invalidCount} lines could not be read, for example: ${d.invalid.slice(0, 3).join(" | ")}` : ""}` });
      fetchStudents();
    } catch (err) {
      setLastYearNotice({ ok: false, text: (err as Error).message });
    } finally {
      setLastYearBusy(false);
    }
  };

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (statusFilter) params.append("status", statusFilter);
      if (search) params.append("search", search);
      if (dateFrom) params.append("dateFrom", dateFrom);
      if (dateTo) params.append("dateTo", dateTo);
      if (stateFilter) params.append("state", stateFilter);
      if (cityFilter) params.append("city", cityFilter);
      if (noSubmissionsFilter) params.append("noSubmissions", "true");

      const response = await fetch(`/api/admin/students?${params}`);
      const data = await response.json();

      if (data.success) {
        setStudents(data.students);
        setTotalPages(data.pagination.totalPages);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (studentId: number, newStatus: string) => {
    try {
      const response = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, status: newStatus }),
      });

      const data = await response.json();
      if (data.success) {
        fetchStudents();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const viewIdCard = async (studentId: number) => {
    try {
      setLoadingIdCard(true);
      const response = await fetch(`/api/admin/students/${studentId}/id-card`);
      const data = await response.json();

      if (data.success && data.signedUrl) {
        const fileName = data.idCardKey.split("/").pop() || "id-card";
        setSelectedIdCard({
          studentId,
          signedUrl: data.signedUrl,
          fileName,
        });
      } else {
        alert(data.error || "Failed to load ID card");
      }
    } catch (err) {
      console.error("Error loading ID card:", err);
      alert("Failed to load ID card");
    } finally {
      setLoadingIdCard(false);
    }
  };

  const openVideo = async (submissionId: number, studentName: string) => {
    setIsLoadingVideo(true);

    try {
      const response = await fetch(`/api/video/signed-url?submissionId=${submissionId}&type=original`);
      const data = await response.json();
      if (data.success && data.signedUrl) {
        setPreloadVideoUrl(data.signedUrl);
      }
      setSelectedVideo({ submissionId, name: studentName });
      setIsLoadingVideo(false);
    } catch (err) {
      console.error("Error fetching video URL:", err);
      setIsLoadingVideo(false);
    }
  };

  const clearDateFilters = () => {
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  // Open upload modal for a student
  const openUploadModal = (student: Student) => {
    setUploadingForStudent(student);
    setUploadVideoFile(null);
    setUploadProgress(0);
    setUploadStep("");
    setShowUploadModal(true);
  };

  // Close upload modal
  const closeUploadModal = () => {
    if (!isUploadingVideo) {
      setShowUploadModal(false);
      setUploadingForStudent(null);
      setUploadVideoFile(null);
      setUploadProgress(0);
      setUploadStep("");
    }
  };

  // Upload video for student
  const handleVideoUpload = async () => {
    if (!uploadingForStudent || !uploadVideoFile) return;

    setIsUploadingVideo(true);
    setUploadProgress(0);
    setUploadStep("Getting upload URL...");

    try {
      // Step 1: Get presigned URL
      const presignedUrlResponse = await fetch("/api/video/presigned-upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: uploadingForStudent.id.toString(),
          fileName: uploadVideoFile.name,
          fileType: uploadVideoFile.type,
          fileSize: uploadVideoFile.size,
        }),
      });

      if (!presignedUrlResponse.ok) {
        const errorData = await presignedUrlResponse.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to get upload URL");
      }

      const { presignedUrl, videoKey } = await presignedUrlResponse.json();
      setUploadStep("Uploading video...");

      // Step 2: Upload to S3
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        xhr.upload.addEventListener("progress", (e) => {
          if (e.lengthComputable && e.total > 0) {
            const progress = Math.min(100, Math.max(0, (e.loaded / e.total) * 100));
            setUploadProgress(Math.round(progress));
          }
        });

        xhr.addEventListener("load", () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        });

        xhr.addEventListener("error", () => reject(new Error("Network error during upload")));
        xhr.addEventListener("abort", () => reject(new Error("Upload aborted")));

        xhr.open("PUT", presignedUrl);
        xhr.setRequestHeader("Content-Type", uploadVideoFile.type || "video/mp4");
        xhr.send(uploadVideoFile);
      });

      setUploadStep("Finalizing...");

      // Step 3: Notify server
      const uploadCompleteResponse = await fetch("/api/video/upload-complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: uploadingForStudent.id.toString(),
          videoKey: videoKey,
        }),
      });

      if (!uploadCompleteResponse.ok) {
        const errorData = await uploadCompleteResponse.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to complete upload");
      }

      setUploadStep("Complete!");
      setUploadProgress(100);

      // Refresh students list
      await fetchStudents();

      // Close modal after short delay
      setTimeout(() => {
        closeUploadModal();
        setIsUploadingVideo(false);
      }, 1500);
    } catch (error) {
      console.error("Upload error:", error);
      alert(error instanceof Error ? error.message : "Failed to upload video");
      setIsUploadingVideo(false);
      setUploadStep("");
      setUploadProgress(0);
    }
  };

  const clearAllFilters = () => {
    setSearch("");
    setStatusFilter("");
    setDateFrom("");
    setDateTo("");
    setStateFilter("");
    setCityFilter("");
    setNoSubmissionsFilter(false);
    setPage(1);
  };

  const exportToExcel = async () => {
    try {
      setIsExporting(true);
      const params = new URLSearchParams({
        limit: "10000", // Get all records for export
      });
      if (statusFilter) params.append("status", statusFilter);
      if (search) params.append("search", search);
      if (dateFrom) params.append("dateFrom", dateFrom);
      if (dateTo) params.append("dateTo", dateTo);
      if (stateFilter) params.append("state", stateFilter);
      if (cityFilter) params.append("city", cityFilter);
      if (noSubmissionsFilter) params.append("noSubmissions", "true");

      const response = await fetch(`/api/admin/students?${params}`);
      const data = await response.json();

      if (data.success && data.students) {
        // Import xlsx dynamically
        const XLSX = await import("xlsx");

        // Prepare data for Excel
        const excelData = data.students.map((student: Student) => ({
          "Student ID": formatStudentId(student.id),
          "Full Name": student.full_name,
          "Phone": student.phone,
          "Date of Birth": new Date(student.date_of_birth).toLocaleDateString(),
          "City": student.city || "",
          "State": student.state || "",
          "Status": student.status,
          "Video Count": student.video_count || 0,
          "Last Video Date": student.last_video_date ? new Date(student.last_video_date).toLocaleDateString() : "",
          "Video Uploaded By": student.video_count > 0 ? (student.uploaded_by_admin_name ? `Admin: ${student.uploaded_by_admin_name}` : "Student") : "",
          "Registered Date": new Date(student.created_at).toLocaleDateString(),
          "Took Part Before": student.previous ? (student.previous.sure ? student.previous.records.map((r) => `Season ${r.season} (S-${String(r.oldId).padStart(2, "0")})`).join(", ") : "Same phone number as last year (check)") : "",
          "Heard About Us": student.heard_from ? heardFromLabel(student.heard_from) : "",
          "Link Tag": student.src ? `${srcLabel(student.src)} (${student.src})` : "",
          "Registered Time": new Date(student.created_at).toLocaleTimeString(),
        }));

        // Create workbook and worksheet
        const worksheet = XLSX.utils.json_to_sheet(excelData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Students");

        // Generate filename with current date
        const dateStr = new Date().toISOString().split("T")[0];
        const filename = `students_${dateStr}.xlsx`;

        // Write file
        XLSX.writeFile(workbook, filename);
      } else {
        alert("Failed to fetch students data for export");
      }
    } catch (err) {
      console.error("Export error:", err);
      alert("Failed to export to Excel");
    } finally {
      setIsExporting(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center">
        <div className="text-gray-900 text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <AdminSidebar />
      <div className="lg:ml-64">
        <AdminHeader />
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
          <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-2 tracking-tight">Student Registrations</h1>
              <p className="text-sm sm:text-base text-gray-600">Manage and review student registrations</p>
            </div>
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <label className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 hover:bg-gray-50 focus-within:ring-2 focus-within:ring-[#7A1020] ${lastYearBusy ? "pointer-events-none opacity-60" : ""}`} title="Upload last year's registrations (CSV) to mark children who took part before">
                <History className="h-4 w-4" />
                {lastYearBusy ? "Loading…" : lastYear?.count ? `Season ${lastYear.season} list: ${lastYear.count.toLocaleString("en-IN")}` : "Add last year's list"}
                <input type="file" accept=".csv,text/csv" className="sr-only" onChange={importLastYear} disabled={lastYearBusy} />
              </label>
              <Button onClick={exportToExcel} disabled={isExporting || loading} variant="default" className="gap-2 w-full sm:w-auto bg-[#7A1020] hover:bg-[#3A0710]">
                <Download className="h-4 w-4" />
                {isExporting ? (
                  <span className="hidden sm:inline">Exporting...</span>
                ) : (
                  <>
                    <span className="hidden sm:inline">Export to Excel</span>
                    <span className="sm:hidden">Export</span>
                  </>
                )}
              </Button>
              <Link href="/admin">
                <Button variant="outline" className="gap-2 w-full sm:w-auto">
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Back to Dashboard</span>
                  <span className="sm:hidden">Back</span>
                </Button>
              </Link>
            </div>
          </div>

          {lastYearNotice && (
            <div role="status" className={`mb-4 rounded-lg border p-3 text-sm break-words ${lastYearNotice.ok ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800"}`}>
              {lastYearNotice.text}
            </div>
          )}

          {/* Filters */}
          <Card className="mb-6 border-0 shadow-md">
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Search</label>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search by name, phone, city, or Student ID (e.g., S-10)..."
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status Filter</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                  >
                    <option value="">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="submitted">Submitted</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">State</label>
                  <select
                    value={stateFilter}
                    onChange={(e) => {
                      setStateFilter(e.target.value);
                      setCityFilter(""); // Clear city filter when state changes
                      setPage(1);
                    }}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                  >
                    <option value="">All States</option>
                    {availableStates
                      .filter((state) => state && state.trim() !== "")
                      .map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">City</label>
                  <select
                    value={cityFilter}
                    onChange={(e) => {
                      setCityFilter(e.target.value);
                      setPage(1);
                    }}
                    disabled={!stateFilter}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                  >
                    <option value="">All Cities</option>
                    {availableCities.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    Date From
                  </label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    Date To
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => {
                        setDateTo(e.target.value);
                        setPage(1);
                      }}
                      className="flex-1 px-4 py-2 border border-gray-200 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                    />
                    {(dateFrom || dateTo) && (
                      <Button onClick={clearDateFilters} variant="outline" size="sm" className="px-3" title="Clear date filters">
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Filter Options</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="noSubmissionsFilter"
                      checked={noSubmissionsFilter}
                      onChange={(e) => {
                        setNoSubmissionsFilter(e.target.checked);
                        setPage(1);
                      }}
                      className="h-4 w-4 text-[#7A1020] focus:ring-[#7A1020] border-gray-300 rounded"
                    />
                    <label htmlFor="noSubmissionsFilter" className="text-sm text-gray-700 cursor-pointer">
                      No Submissions Only
                    </label>
                  </div>
                </div>
                <div className="flex items-end">
                  {(search || statusFilter || stateFilter || cityFilter || dateFrom || dateTo || noSubmissionsFilter) && (
                    <Button onClick={clearAllFilters} variant="outline" className="w-full" title="Clear all filters">
                      <X className="h-4 w-4 mr-2" />
                      Clear All Filters
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Students Table */}
          <Card className="border-0 shadow-lg overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-gray-500">Loading...</div>
            ) : students.length === 0 ? (
              <div className="p-8 text-center text-gray-400">No students found</div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Student ID</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Name</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Contact</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Location</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Videos</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">ID Card</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Registered</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {students.map((student) => (
                        <tr key={student.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-semibold text-[#7A1020]">{formatStudentId(student.id)}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">{student.full_name}</div>
                            <PreviousBadge match={student.previous} />
                            <div className="text-sm text-gray-500">DOB: {new Date(student.date_of_birth).toLocaleDateString()}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{student.phone}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {student.city}, {student.state}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-gray-900">{student.video_count || 0}</span>
                              {student.latest_submission_id && student.video_count > 0 ? (
                                <Button onClick={() => openVideo(student.latest_submission_id!, student.full_name)} disabled={isLoadingVideo} variant="outline" size="sm" className="gap-1.5">
                                  <Play className="h-3.5 w-3.5" />
                                  View Video
                                </Button>
                              ) : (
                                <Button onClick={() => openUploadModal(student)} variant="outline" size="sm" className="gap-1.5 text-orange-600 hover:text-orange-700 hover:border-orange-300">
                                  <Upload className="h-3.5 w-3.5" />
                                  Upload
                                </Button>
                              )}
                            </div>
                            {student.uploaded_by_admin_name ? (
                            <span className="mt-1 inline-flex items-center rounded-full border border-[#7A1020]/30 bg-[#7A1020]/10 px-2 py-0.5 text-[11px] font-medium text-[#7A1020]" title="Uploaded from the admin portal">
                              Uploaded by admin: {student.uploaded_by_admin_name}
                            </span>
                          ) : null}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {student.id_card_key ? (
                              <Button onClick={() => viewIdCard(student.id)} disabled={loadingIdCard} variant="outline" size="sm" className="gap-2">
                                <Eye className="h-4 w-4" />
                                View ID Card
                              </Button>
                            ) : (
                              <span className="text-sm text-gray-400">No ID card</span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {new Date(student.created_at).toLocaleDateString()}
                            <div className="text-xs text-gray-500">{new Date(student.created_at).toLocaleTimeString()}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${student.status === "approved" ? "bg-green-100 text-green-800" : student.status === "rejected" ? "bg-red-100 text-red-800" : student.status === "reviewed" ? "bg-yellow-100 text-yellow-800" : "bg-blue-100 text-blue-800"}`}>{student.status}</span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            <select value={student.status} onChange={(e) => updateStatus(student.id, e.target.value)} className="px-3 py-1.5 border border-gray-300 rounded-lg bg-white text-gray-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent">
                              <option value="pending">Pending</option>
                              <option value="submitted">Submitted</option>
                              <option value="reviewed">Reviewed</option>
                              <option value="approved">Approved</option>
                              <option value="rejected">Rejected</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden divide-y divide-gray-200">
                  {students.map((student) => (
                    <div key={student.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="text-sm font-semibold text-[#7A1020] mb-1">{formatStudentId(student.id)}</div>
                          <div className="text-sm font-semibold text-gray-900">{student.full_name}</div>
                          <PreviousBadge match={student.previous} />
                          <div className="text-xs text-gray-500 mt-1">DOB: {new Date(student.date_of_birth).toLocaleDateString()}</div>
                          <div className="text-xs text-gray-600 mt-1">{student.phone}</div>
                          <div className="text-xs text-gray-500 mt-1">
                            {student.city}, {student.state}
                          </div>
                        </div>
                        <span className={`px-2 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${student.status === "approved" ? "bg-green-100 text-green-800" : student.status === "rejected" ? "bg-red-100 text-red-800" : student.status === "reviewed" ? "bg-yellow-100 text-yellow-800" : "bg-blue-100 text-blue-800"}`}>{student.status}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-gray-100">
                        <div>
                          <span className="text-gray-500">Videos:</span>
                          <span className="ml-1 text-gray-900 font-medium">{student.video_count || 0}</span>
                        </div>
                        {student.uploaded_by_admin_name ? (
                          <div className="col-span-2">
                            <span className="text-gray-500">Uploaded by admin:</span>
                            <span className="ml-1 font-medium text-[#7A1020]">{student.uploaded_by_admin_name}</span>
                          </div>
                        ) : null}
                        <div>
                          <span className="text-gray-500">Registered:</span>
                          <span className="ml-1 text-gray-900">{new Date(student.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 pt-2 border-t border-gray-100">
                        {student.latest_submission_id && student.video_count > 0 ? (
                          <Button onClick={() => openVideo(student.latest_submission_id!, student.full_name)} disabled={isLoadingVideo} variant="outline" size="sm" className="w-full gap-1.5">
                            <Play className="h-3.5 w-3.5" />
                            View Video
                          </Button>
                        ) : (
                          <Button onClick={() => openUploadModal(student)} variant="outline" size="sm" className="w-full gap-1.5 text-orange-600 hover:text-orange-700 hover:border-orange-300">
                            <Upload className="h-3.5 w-3.5" />
                            Upload Video
                          </Button>
                        )}
                        {student.id_card_key ? (
                          <Button onClick={() => viewIdCard(student.id)} disabled={loadingIdCard} variant="outline" size="sm" className="w-full gap-2">
                            <Eye className="h-4 w-4" />
                            View ID Card
                          </Button>
                        ) : (
                          <div className="text-xs text-gray-400 text-center py-2">No ID card</div>
                        )}
                        <select value={student.status} onChange={(e) => updateStatus(student.id, e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent">
                          <option value="pending">Pending</option>
                          <option value="submitted">Submitted</option>
                          <option value="reviewed">Reviewed</option>
                          <option value="approved">Approved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Pagination */}
            <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-sm text-gray-600">
                Page {page} of {totalPages}
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <Button onClick={() => setPage(1)} disabled={page === 1} variant="outline" size="sm">
                    First
                  </Button>
                  <Button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} variant="outline" size="sm">
                    Previous
                  </Button>

                  {/* Page Numbers */}
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (page <= 3) {
                        pageNum = i + 1;
                      } else if (page >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = page - 2 + i;
                      }

                      return (
                        <Button key={pageNum} onClick={() => setPage(pageNum)} variant={page === pageNum ? "default" : "outline"} size="sm" className={page === pageNum ? "bg-[#7A1020] hover:bg-[#3A0710] text-white" : ""}>
                          {pageNum}
                        </Button>
                      );
                    })}
                  </div>

                  <Button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} variant="outline" size="sm">
                    Next
                  </Button>
                  <Button onClick={() => setPage(totalPages)} disabled={page === totalPages} variant="outline" size="sm">
                    Last
                  </Button>
                </div>
              )}
            </div>
          </Card>

          {/* Loading Overlay for Video */}
          {isLoadingVideo && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
              <div className="bg-white rounded-xl p-8 shadow-2xl flex flex-col items-center gap-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7A1020]"></div>
                <div className="text-gray-700 font-medium">Loading video...</div>
                <div className="text-sm text-gray-500">Please wait</div>
              </div>
            </div>
          )}

          {/* Video Player Modal */}
          {selectedVideo && (
            <VideoPlayer
              submissionId={selectedVideo.submissionId}
              studentName={selectedVideo.name}
              signedUrl={preloadVideoUrl || undefined}
              onClose={() => {
                setSelectedVideo(null);
                setPreloadVideoUrl(null);
              }}
            />
          )}

          {/* ID Card Modal */}
          {selectedIdCard && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4">
              <div className="relative w-full max-w-4xl h-[95vh] sm:h-[90vh] max-h-[800px] bg-white rounded-xl border-2 border-gray-200 shadow-2xl overflow-hidden flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-4 bg-gray-50 border-b border-gray-200">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">ID Card - Student ID: {formatStudentId(selectedIdCard.studentId)}</h3>
                    <p className="text-sm text-gray-600">{selectedIdCard.fileName}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => setSelectedIdCard(null)} className="h-8 w-8">
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {/* ID Card Content */}
                <div className="relative bg-gray-100 flex-1 flex items-center justify-center overflow-auto p-4">
                  {selectedIdCard.signedUrl.endsWith(".pdf") ? (
                    <div className="w-full h-full flex items-center justify-center">
                      <iframe src={selectedIdCard.signedUrl} className="w-full h-full min-h-[600px] border-0 rounded-lg" title="ID Card PDF" />
                      <div className="absolute bottom-4 right-4">
                        <Button asChild variant="outline" size="sm" className="gap-2">
                          <a href={selectedIdCard.signedUrl} target="_blank" rel="noopener noreferrer">
                            <FileText className="h-4 w-4" />
                            Open in New Tab
                          </a>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="relative w-full h-full flex items-center justify-center">
                      <img src={selectedIdCard.signedUrl} alt="ID Card" className="max-w-full max-h-full object-contain rounded-lg" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Video Upload Modal */}
          {showUploadModal && uploadingForStudent && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
              <div className="relative w-full max-w-md bg-white rounded-xl border-2 border-gray-200 shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-4 bg-gray-50 border-b border-gray-200">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Upload Video</h3>
                    <p className="text-sm text-gray-600">
                      {formatStudentId(uploadingForStudent.id)} - {uploadingForStudent.full_name}
                    </p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={closeUploadModal} disabled={isUploadingVideo} className="h-8 w-8">
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {/* Content */}
                <div className="p-6">
                  {!isUploadingVideo ? (
                    <>
                      {/* File Input */}
                      <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Select Video File</label>
                        <div className="relative">
                          <input
                            type="file"
                            accept="video/*"
                            onChange={(e) => setUploadVideoFile(e.target.files?.[0] || null)}
                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[#7A1020] file:text-white hover:file:bg-[#3A0710] cursor-pointer"
                          />
                        </div>
                        {uploadVideoFile && (
                          <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                            <p className="text-sm text-gray-700 font-medium">{uploadVideoFile.name}</p>
                            <p className="text-xs text-gray-500">{(uploadVideoFile.size / (1024 * 1024)).toFixed(2)} MB</p>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex gap-3">
                        <Button onClick={handleVideoUpload} disabled={!uploadVideoFile} className="flex-1 bg-[#7A1020] hover:bg-[#3A0710] text-white gap-2">
                          <Upload className="h-4 w-4" />
                          Upload Video
                        </Button>
                        <Button onClick={closeUploadModal} variant="outline">
                          Cancel
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Upload Progress */}
                      <div className="text-center">
                        <div className="mb-4">
                          <div className="text-4xl mb-2">{uploadProgress === 100 ? "✅" : "📤"}</div>
                          <p className="text-sm font-medium text-gray-700">{uploadStep}</p>
                        </div>
                        
                        {/* Progress Bar */}
                        <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden mb-2">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${uploadProgress === 100 ? "bg-green-500" : "bg-[#7A1020]"}`}
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <p className="text-sm text-gray-600">{uploadProgress}%</p>
                        
                        {uploadProgress < 100 && (
                          <p className="text-xs text-gray-500 mt-4">Please do not close this window</p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
