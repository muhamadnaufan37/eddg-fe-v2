import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchLogsData } from "@/services/logsServoces";
import { handleApiError } from "@/utils/errorUtils";
import {
  ArrowLeft,
  Calendar,
  Globe,
  Monitor,
  User,
  FileText,
  Activity,
  Info,
} from "lucide-react";
import { Button, Card } from "@/components/global";
import { formatDistanceToNow } from "date-fns";
import { id } from "date-fns/locale";
import { BASE_TITLE } from "@/store/actions";
import { motion } from "framer-motion";
import StatusTableBadge from "@/components/features/StatusTableBadge";
import RenderValue from "./RenderValue";

const LogDetailPage = () => {
  const { id: logId } = useParams();
  const navigate = useNavigate();
  const [logDetail, setLogDetail] = useState<any>(null);

  const { data: dataListLogs, isLoading } = useQuery({
    queryKey: ["dataListLogsDetail"],
    queryFn: async () => {
      try {
        return await fetchLogsData({
          page: 1,
          rows: 1000, // Fetch banyak untuk cari by ID
          filterInput: "",
        });
      } catch (error: any) {
        handleApiError(error, {});
      }
    },
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (dataListLogs?.data && logId) {
      const foundLog = dataListLogs.data.find(
        (item: any) => item.id === parseInt(logId),
      );
      setLogDetail(foundLog);
    }
  }, [dataListLogs, logId]);

  const formatDateString = (date: any) => {
    return formatDistanceToNow(new Date(date), { addSuffix: true, locale: id });
  };

  const getActivityBadge = (type: string) => {
    const map: Record<string, { text: string; color: any }> = {
      view: { text: "View", color: "blue" },
      update: { text: "Update", color: "yellow" },
      delete: { text: "Delete", color: "red" },
      create: { text: "Create", color: "green" },
    };
    return map[type] || { text: type || "-", color: "gray" };
  };

  useEffect(() => {
    document.title = BASE_TITLE + "Detail Logs";
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-3">
          <svg
            className="animate-spin h-8 w-8 text-blue-600"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Memuat data...
          </p>
        </div>
      </div>
    );
  }

  if (!logDetail) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div className="text-6xl">🔍</div>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
          Log Tidak Ditemukan
        </h2>
        <p className="text-gray-500 dark:text-gray-400">
          Log dengan ID {logId} tidak ditemukan
        </p>
        <Button onClick={() => navigate("/logs")} className="mt-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Kembali ke Daftar Logs
        </Button>
      </div>
    );
  }

  const formatLabel = (key: string) => {
    return key
      .replace(/_/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const activity = getActivityBadge(logDetail.activity_type);

  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {/* Header */}
        <div className="mb-6">
          <Button
            variant="outline"
            onClick={() => navigate("/auth/logs")}
            className="mb-4"
          >
            Kembali
          </Button>

          <div className="rounded-lg bg-linear-to-r from-emerald-800 to-teal-700 p-4 shadow-lg dark:from-emerald-950 dark:to-teal-900 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-white/15 backdrop-blur-sm sm:h-12 sm:w-12">
                  <Activity className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-white sm:text-2xl">
                    Detail Log Aktivitas
                  </h1>
                  <p className="mt-1 text-sm text-emerald-100">
                    ID: {logDetail.id}
                  </p>
                </div>
              </div>
              <StatusTableBadge label={activity.text} color={activity.color} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Main Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* User Information */}
            <Card className="p-4 sm:p-6">
              <div className="flex items-center gap-2 mb-4">
                <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Informasi User
                </h2>
              </div>
              <div className="space-y-3">
                <div className="flex flex-col gap-1 border-b border-gray-100 py-2 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700">
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    Nama Lengkap
                  </span>
                  <span className="break-all text-sm font-semibold text-gray-900 dark:text-white sm:text-right">
                    {logDetail.user?.nama_lengkap || "-"}
                  </span>
                </div>
                <div className="flex flex-col gap-1 border-b border-gray-100 py-2 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700">
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    Username
                  </span>
                  <span className="break-all text-sm font-semibold text-gray-900 dark:text-white sm:text-right">
                    @{logDetail.user?.username || "-"}
                  </span>
                </div>
                <div className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    User ID
                  </span>
                  <span className="break-all text-sm font-semibold text-gray-900 dark:text-white sm:text-right">
                    {logDetail.user?.id || "-"}
                  </span>
                </div>
              </div>
            </Card>

            {/* Activity Information */}
            <Card className="p-4 sm:p-6">
              <div className="flex items-center gap-2 mb-4">
                <FileText className="w-5 h-5 text-green-600 dark:text-green-400" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Detail Aktivitas
                </h2>
              </div>
              <div className="space-y-3">
                <div className="flex flex-col gap-1 border-b border-gray-100 py-2 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700">
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    Tipe Aktivitas
                  </span>
                  <StatusTableBadge
                    label={activity.text}
                    color={activity.color}
                  />
                </div>
                <div className="flex flex-col gap-1 border-b border-gray-100 py-2 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700">
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    Model Type
                  </span>
                  <span className="break-all text-sm font-semibold text-gray-900 dark:text-white sm:text-right">
                    {logDetail.model_type || "-"}
                  </span>
                </div>
                <div className="flex flex-col gap-1 border-b border-gray-100 py-2 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700">
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    Model ID
                  </span>
                  <span className="break-all text-sm font-semibold text-gray-900 dark:text-white sm:text-right">
                    {logDetail.model_id || "-"}
                  </span>
                </div>
                <div className="py-2">
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400 block mb-2">
                    Deskripsi
                  </span>
                  <p className="text-sm text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                    {logDetail.description || "-"}
                  </p>
                </div>
              </div>
            </Card>

            {/* Properties - Conditional Rendering */}
            {logDetail.properties && (
              <Card className="p-4 sm:p-6">
                <div className="flex items-center gap-2 mb-6">
                  <Info className="w-5 h-5 text-purple-600 dark:text-purple-400" />

                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Detail Perubahan
                  </h2>
                </div>

                {/* Update */}
                {logDetail.properties.old && logDetail.properties.new && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-semibold mb-3 text-red-600 dark:text-red-400">
                        <span className="w-2 h-2 rounded-full bg-red-500"></span>
                        Data Lama
                      </h3>

                      <div className="bg-red-50 dark:bg-red-900/10 rounded-xl p-4 border border-red-100 dark:border-red-800">
                        <RenderValue value={logDetail.properties.old} />
                      </div>
                    </div>

                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-semibold mb-3 text-green-600 dark:text-green-400">
                        <span className="w-2 h-2 rounded-full bg-green-500"></span>
                        Data Baru
                      </h3>

                      <div className="bg-green-50 dark:bg-green-900/10 rounded-xl p-4 border border-green-100 dark:border-green-800">
                        <RenderValue value={logDetail.properties.new} />
                      </div>
                    </div>
                  </div>
                )}

                {/* Deleted */}
                {logDetail.properties.deleted_data && (
                  <div className="bg-red-50 dark:bg-red-900/10 rounded-xl p-4 border border-red-100 dark:border-red-800">
                    <h3 className="text-sm font-semibold text-red-700 dark:text-red-300 mb-4">
                      Data Yang Dihapus
                    </h3>

                    <RenderValue value={logDetail.properties.deleted_data} />
                  </div>
                )}

                {/* Other Properties */}
                {!logDetail.properties.old &&
                  !logDetail.properties.deleted_data && (
                    <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800">
                      <RenderValue value={logDetail.properties} />
                    </div>
                  )}
              </Card>
            )}
          </div>

          {/* Right Column - Meta Info */}
          <div className="space-y-6">
            {/* System Information */}
            <Card className="p-4 sm:p-6">
              <div className="flex items-center gap-2 mb-4">
                <Monitor className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Informasi Sistem
                </h2>
              </div>
              <div className="space-y-3">
                <div className="py-2 border-b border-gray-100 dark:border-gray-700">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400 block mb-1">
                    IP Address
                  </span>
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">
                      {logDetail.ip_address || "-"}
                    </span>
                  </div>
                </div>
                <div className="py-2">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400 block mb-1">
                    User Agent
                  </span>
                  <p className="text-xs text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800 p-2 rounded break-all">
                    {logDetail.user_agent || "-"}
                  </p>
                </div>
              </div>
            </Card>

            {/* Timestamp */}
            <Card className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Waktu
                </h2>
              </div>
              <div className="space-y-3">
                <div className="py-2 border-b border-gray-100 dark:border-gray-700">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400 block mb-1">
                    Dibuat
                  </span>
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                    {new Date(logDetail.created_at).toLocaleString("id-ID", {
                      dateStyle: "full",
                      timeStyle: "medium",
                    })}
                  </span>
                </div>
                <div className="py-2">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400 block mb-1">
                    Relatif
                  </span>
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                    {formatDateString(logDetail.created_at)}
                  </span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default LogDetailPage;
