"use client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SCORE_STYLE, SCORE_TYPES, type ScoreType } from "@/lib/scores";
import { ArrowLeft, Plus, Edit, Trash2, X } from "lucide-react";

interface Judge {
  id: number;
  username: string;
  full_name: string;
  is_active: boolean;
  score_type: ScoreType | null;
  sequence_from: number | null;
  sequence_to: number | null;
  created_at: string;
  updated_at: string;
  total_assigned: number;
  total_scored: number;
}

export default function AdminJudges() {
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [judges, setJudges] = useState<Judge[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingJudge, setEditingJudge] = useState<Judge | null>(null);
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    fullName: "",
    isActive: true,
    scoreType: "" as ScoreType | "",
    sequenceFrom: "",
    sequenceTo: "",
  });

  useEffect(() => {
    // Check authentication
    const checkAuth = async () => {
      try {
        const response = await fetch("/api/admin/auth/verify");
        const data = await response.json();

        if (data.success && data.authenticated) {
          fetchJudges();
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
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetchJudges();
  }, []);

  const fetchJudges = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/judges");
      const data = await response.json();

      if (data.success) {
        setJudges(data.judges);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (judge?: Judge) => {
    if (judge) {
      setEditingJudge(judge);
      setFormData({
        username: judge.username,
        password: "",
        fullName: judge.full_name,
        isActive: judge.is_active,
        scoreType: judge.score_type || "",
        sequenceFrom: judge.sequence_from?.toString() || "",
        sequenceTo: judge.sequence_to?.toString() || "",
      });
    } else {
      setEditingJudge(null);
      setFormData({
        username: "",
        password: "",
        fullName: "",
        isActive: true,
        scoreType: "",
        sequenceFrom: "",
        sequenceTo: "",
      });
    }
    setShowModal(true);
    setError("");
    setSuccess("");
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingJudge(null);
    setFormData({
      username: "",
      password: "",
      fullName: "",
      isActive: true,
      scoreType: "",
      sequenceFrom: "",
      sequenceTo: "",
    });
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      const url = editingJudge ? "/api/admin/judges" : "/api/admin/judges";
      const method = editingJudge ? "PUT" : "POST";

      const body: any = {
        username: formData.username,
        fullName: formData.fullName,
        isActive: formData.isActive,
        scoreType: formData.scoreType || null,
        sequenceFrom: formData.sequenceFrom || null,
        sequenceTo: formData.sequenceTo || null,
      };

      if (editingJudge) {
        body.id = editingJudge.id;
        if (formData.password) {
          body.password = formData.password;
        }
      } else {
        body.password = formData.password;
      }

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (data.success) {
        setSuccess(editingJudge ? "Judge updated successfully" : "Judge created successfully");
        fetchJudges();
        setTimeout(() => {
          handleCloseModal();
        }, 1000);
      } else {
        setError(data.error || "Failed to save judge");
      }
    } catch (err) {
      console.error(err);
      setError("An error occurred");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this judge? This action cannot be undone.")) {
      return;
    }

    try {
      const response = await fetch(`/api/admin/judges?id=${id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (data.success) {
        setSuccess("Judge deleted successfully");
        fetchJudges();
      } else {
        setError(data.error || "Failed to delete judge");
      }
    } catch (err) {
      console.error(err);
      setError("An error occurred");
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
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-2 tracking-tight">Judge Management</h1>
              <p className="text-sm sm:text-base text-gray-600">Create and manage judge accounts</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 w-full sm:w-auto">
              <Link href="/admin" className="w-full sm:w-auto">
                <Button variant="outline" className="gap-2 w-full sm:w-auto">
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Back to Dashboard</span>
                  <span className="sm:hidden">Back</span>
                </Button>
            </Link>
              <Button
              onClick={() => handleOpenModal()}
                className="bg-[#7A1020] hover:bg-[#3A0710] text-white gap-2 w-full sm:w-auto"
            >
                <Plus className="h-4 w-4" />
                Add Judge
              </Button>
          </div>
        </div>

        {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-800 text-sm">{error}</p>
          </div>
        )}

        {success && (
            <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-800 text-sm">{success}</p>
          </div>
        )}

        {/* Judges Table */}
          <Card className="border-0 shadow-lg overflow-hidden">
          {loading ? (
              <div className="p-8 text-center text-gray-500">Loading judges...</div>
          ) : judges.length === 0 ? (
              <div className="p-8 text-center text-gray-400">No judges found. Create your first judge account.</div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Username</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Full Name</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Score Type</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Sequence Range</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Progress</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Created</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                  {judges.map((judge) => (
                      <tr key={judge.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{judge.username}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{judge.full_name}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {judge.score_type ? (
                            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${SCORE_STYLE[judge.score_type].pill}`}>
                              Score {judge.score_type}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">All: A, B & C</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {judge.sequence_from !== null && judge.sequence_to !== null ? (
                            <span>S-{String(judge.sequence_from).padStart(2, "0")} to S-{String(judge.sequence_to).padStart(2, "0")}</span>
                          ) : (
                            <span className="text-xs text-gray-400">All</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {judge.sequence_from !== null && judge.sequence_to !== null ? (
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <span className={`text-sm font-semibold ${
                                  judge.total_assigned > 0 && judge.total_scored === judge.total_assigned
                                    ? "text-green-600"
                                    : judge.total_scored > 0
                                    ? "text-blue-600"
                                    : "text-gray-600"
                                }`}>
                                  {judge.total_scored}/{judge.total_assigned}
                                </span>
                              </div>
                              {judge.total_assigned > 0 && (
                                <div className="w-24 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      judge.total_scored === judge.total_assigned
                                        ? "bg-green-500"
                                        : "bg-blue-500"
                                    }`}
                                    style={{ width: `${Math.min(100, (judge.total_scored / judge.total_assigned) * 100)}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">N/A</span>
                          )}
                        </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-1 text-xs font-semibold rounded-full ${
                              judge.is_active ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                          }`}
                        >
                          {judge.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{new Date(judge.created_at).toLocaleDateString()}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <div className="flex gap-2">
                            <Button
                            onClick={() => handleOpenModal(judge)}
                              size="sm"
                              variant="outline"
                              className="gap-1"
                          >
                              <Edit className="h-3 w-3" />
                            Edit
                            </Button>
                            <Button
                            onClick={() => handleDelete(judge.id)}
                              size="sm"
                              variant="outline"
                              className="gap-1 text-red-600 hover:text-red-700 hover:border-red-300"
                          >
                              <Trash2 className="h-3 w-3" />
                            Delete
                            </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-gray-200">
                {judges.map((judge) => (
                  <div key={judge.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="text-sm font-semibold text-gray-900">{judge.full_name}</div>
                        <div className="text-xs text-gray-600 mt-1">@{judge.username}</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {judge.score_type ? (
                            <span className={`px-1.5 py-0.5 rounded ${SCORE_STYLE[judge.score_type].pill}`}>
                              Score {judge.score_type}
                            </span>
                          ) : (
                            <span>All: A, B & C</span>
                          )}
                        </div>
                        {judge.sequence_from !== null && judge.sequence_to !== null && (
                          <>
                            <div className="text-xs text-gray-500 mt-1">
                              Range: S-{String(judge.sequence_from).padStart(2, "0")} to S-{String(judge.sequence_to).padStart(2, "0")}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-xs text-gray-500">Progress:</span>
                              <span className={`text-xs font-semibold ${
                                judge.total_assigned > 0 && judge.total_scored === judge.total_assigned
                                  ? "text-green-600"
                                  : judge.total_scored > 0
                                  ? "text-blue-600"
                                  : "text-gray-600"
                              }`}>
                                {judge.total_scored}/{judge.total_assigned}
                              </span>
                              {judge.total_assigned > 0 && (
                                <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      judge.total_scored === judge.total_assigned
                                        ? "bg-green-500"
                                        : "bg-blue-500"
                                    }`}
                                    style={{ width: `${Math.min(100, (judge.total_scored / judge.total_assigned) * 100)}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          </>
                        )}
                        <div className="text-xs text-gray-500 mt-1">
                          Created: {new Date(judge.created_at).toLocaleDateString()}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${
                          judge.is_active ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                        }`}
                      >
                        {judge.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <div className="flex gap-2 pt-2 border-t border-gray-100">
                      <Button
                        onClick={() => handleOpenModal(judge)}
                        size="sm"
                        variant="outline"
                        className="flex-1 gap-1"
                      >
                        <Edit className="h-3 w-3" />
                        Edit
                      </Button>
                      <Button
                        onClick={() => handleDelete(judge.id)}
                        size="sm"
                        variant="outline"
                        className="flex-1 gap-1 text-red-600 hover:text-red-700 hover:border-red-300"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          </Card>
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4">
          <Card className="w-full max-w-md mx-2 sm:mx-4 border-2 shadow-2xl bg-white">
            <CardContent className="pt-6 bg-white">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">{editingJudge ? "Edit Judge" : "Create Judge"}</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleCloseModal}
                  className="h-8 w-8"
                >
                  <X className="h-5 w-5" />
                </Button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Username *</label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                />
              </div>

              <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password {editingJudge ? "(leave blank to keep current)" : "*"}
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required={!editingJudge}
                  minLength={6}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                />
              </div>

              <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Score Type</label>
                <select
                  value={formData.scoreType}
                  onChange={(e) => setFormData({ ...formData, scoreType: e.target.value as ScoreType | "" })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                >
                  <option value="">All: A, B &amp; C</option>
                  {SCORE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      Score {t} Only
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">Select the score type this judge can evaluate</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sequence From</label>
                  <input
                    type="number"
                    value={formData.sequenceFrom}
                    onChange={(e) => setFormData({ ...formData, sequenceFrom: e.target.value })}
                    min="1"
                    placeholder="e.g., 1"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">Student ID start</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sequence To</label>
                  <input
                    type="number"
                    value={formData.sequenceTo}
                    onChange={(e) => setFormData({ ...formData, sequenceTo: e.target.value })}
                    min="1"
                    placeholder="e.g., 100"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">Student ID end</p>
                </div>
              </div>

              {editingJudge && (
                <div>
                    <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                        className="w-4 h-4 text-[#7A1020] border-gray-300 rounded focus:ring-[#7A1020]"
                    />
                      <span className="text-sm text-gray-700">Active</span>
                  </label>
                </div>
              )}

              <div className="flex gap-2 pt-4">
                  <Button
                  type="submit"
                    className="flex-1 bg-[#7A1020] hover:bg-[#3A0710] text-white"
                >
                  {editingJudge ? "Update" : "Create"}
                  </Button>
                  <Button
                  type="button"
                  onClick={handleCloseModal}
                    variant="outline"
                >
                  Cancel
                  </Button>
              </div>
            </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

