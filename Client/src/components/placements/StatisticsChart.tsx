import { useEffect, useState } from "react";
import Chart from "react-apexcharts";
import { ApexOptions } from "apexcharts";
import { useTheme } from "../../context/ThemeContext";
import apiClient from "../../api/client";

interface BatchTrend {
  batch: string;
  total: number;
  placed: number;
}

interface TrendsResponse {
  byBatch: BatchTrend[];
  funnel: {
    applied: number;
    interview: number;
    hired: number;
    rejected: number;
  };
}

export default function StatisticsChart() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const axisColor = isDark ? "#98A2B3" : "#6B7280";

  const [trends, setTrends] = useState<TrendsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get("/metrics/trends")
      .then((res) => setTrends(res.data))
      .catch((err) => console.error("Failed to fetch placement trends:", err))
      .finally(() => setLoading(false));
  }, []);

  const categories = trends?.byBatch.map((b) => b.batch) || [];
  const totalSeries = trends?.byBatch.map((b) => b.total) || [];
  const placedSeries = trends?.byBatch.map((b) => b.placed) || [];

  const options: ApexOptions = {
    legend: {
      show: true,
      position: "top",
      horizontalAlign: "left",
      labels: { colors: axisColor },
    },
    colors: isDark ? ["#E5E7EB", "#9EE600"] : ["#171717", "#84CC16"],
    chart: {
      fontFamily: "Outfit, sans-serif",
      height: 310,
      type: "bar",
      toolbar: { show: false },
    },
    plotOptions: {
      bar: {
        horizontal: false,
        columnWidth: "45%",
        borderRadius: 4,
      },
    },
    dataLabels: { enabled: false },
    stroke: { show: true, width: 2, colors: ["transparent"] },
    grid: {
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
    },
    tooltip: { enabled: true },
    xaxis: {
      categories,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { fontSize: "12px", colors: axisColor } },
    },
    yaxis: {
      labels: {
        style: { fontSize: "12px", colors: [axisColor] },
      },
    },
  };

  const series = [
    { name: "Total Students", data: totalSeries },
    { name: "Placed Students", data: placedSeries },
  ];

  const funnel = trends?.funnel;

  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-5 pb-5 pt-5 dark:border-gray-800 dark:bg-white/[0.03] sm:px-6 sm:pt-6">
      <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Placement Trends
          </h3>
          <p className="mt-1 text-gray-500 text-theme-sm dark:text-gray-400">
            Students vs. placements by batch
          </p>
        </div>

        {funnel && (
          <div className="flex flex-wrap gap-3 text-xs">
            <span className="px-2.5 py-1 rounded bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300 font-semibold">
              Applied: {funnel.applied}
            </span>
            <span className="px-2.5 py-1 rounded bg-lime-100 text-lime-800 dark:bg-lime-500/15 dark:text-lime-300 font-semibold">
              Interview: {funnel.interview}
            </span>
            <span className="px-2.5 py-1 rounded bg-gray-900 text-lime-400 dark:bg-lime-500 dark:text-gray-900 font-semibold">
              Hired: {funnel.hired}
            </span>
            <span className="px-2.5 py-1 rounded bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300 font-semibold">
              Rejected: {funnel.rejected}
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-[310px] rounded bg-gray-100 dark:bg-white/[0.05] animate-pulse" />
      ) : categories.length === 0 ? (
        <div className="h-[200px] flex items-center justify-center text-sm text-gray-500 dark:text-gray-400">
          No batch placement data available yet.
        </div>
      ) : (
        <div className="max-w-full overflow-x-auto custom-scrollbar">
          <div className="min-w-[500px] xl:min-w-full">
            <Chart options={options} series={series} type="bar" height={310} />
          </div>
        </div>
      )}
    </div>
  );
}
