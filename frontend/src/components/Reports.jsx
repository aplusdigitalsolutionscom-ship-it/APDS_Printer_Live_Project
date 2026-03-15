import React, { useState, useEffect } from "react";
import { printerService } from "../services/api";
import { 
  Calendar, Download, TrendingUp, TrendingDown, DollarSign, 
  FileText, ArrowRight, Printer 
} from "lucide-react";
import { format, subDays, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfYear, endOfYear } from "date-fns";

export default function Reports() {
  const [dateRange, setDateRange] = useState("today"); // today, week, year, custom
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Load report when range changes
  useEffect(() => {
    if (dateRange !== "custom") {
      fetchReport(dateRange);
    }
  }, [dateRange]);

  const fetchReport = async (range) => {
    setLoading(true);
    let start, end;
    const now = new Date();

    if (range === "today") {
      start = startOfDay(now);
      end = endOfDay(now);
    } else if (range === "week") {
      start = startOfWeek(now, { weekStartsOn: 1 });
      end = endOfWeek(now, { weekStartsOn: 1 });
    } else if (range === "year") {
      start = startOfYear(now);
      end = endOfYear(now);
    } else if (range === "custom") {
      start = new Date(customStart);
      end = new Date(customEnd);
      // Set end time to end of day
      end.setHours(23, 59, 59, 999);
    }

    if (start && end) {
      const data = await printerService.getReports(start.toISOString(), end.toISOString());
      setReportData(data);
    }
    setLoading(false);
  };

  const handleCustomSearch = (e) => {
    e.preventDefault();
    if (customStart && customEnd) {
      fetchReport("custom");
    }
  };

  // ✅ Download CSV Function
  const downloadCSV = () => {
    if (!reportData || !reportData.transactions) return;

    const headers = ["Date", "Model", "Platform", "Cost", "Selling Price", "Profit"];
    const rows = reportData.transactions.map(t => [
      format(new Date(t.dispatchDate), "yyyy-MM-dd"),
      t.modelName,
      t.firmName,
      t.landingPrice,
      t.sellingPrice,
      Number(t.sellingPrice) - Number(t.landingPrice)
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n" 
      + rows.map(e => e.join(",")).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `business_report_${dateRange}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ✅ Print/PDF Function
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 pb-20 print:p-0 print:m-0">
      
      {/* Header - Hidden in Print */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <FileText className="text-indigo-600" /> Business Reports
          </h2>
          <p className="text-sm text-slate-500">Analyze profit, revenue & sales performance</p>
        </div>
        <div className="flex gap-2">
          <button onClick={downloadCSV} disabled={!reportData} className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-xl text-sm font-bold hover:bg-slate-50 transition shadow-sm disabled:opacity-50">
            <Download size={16} /> CSV
          </button>
          <button onClick={handlePrint} disabled={!reportData} className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-indigo-700 transition shadow-lg disabled:opacity-50">
            <Printer size={16} /> Print / PDF
          </button>
        </div>
      </div>

      {/* Controls - Hidden in Print */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm print:hidden">
        <div className="flex flex-wrap gap-2 mb-4">
          {["today", "week", "year", "custom"].map((r) => (
            <button
              key={r}
              onClick={() => setDateRange(r)}
              className={`px-4 py-2 rounded-lg text-sm font-bold capitalize transition-all ${
                dateRange === r 
                  ? "bg-indigo-100 text-indigo-700" 
                  : "bg-slate-50 text-slate-500 hover:bg-slate-100"
              }`}
            >
              {r === "year" ? "This Year" : r === "week" ? "This Week" : r}
            </button>
          ))}
        </div>

        {dateRange === "custom" && (
          <form onSubmit={handleCustomSearch} className="flex flex-wrap items-end gap-3 bg-slate-50 p-3 rounded-xl">
            <div>
              <label className="text-xs font-bold text-slate-500 block mb-1">Start Date</label>
              <input type="date" className="border p-2 rounded-lg text-sm" value={customStart} onChange={(e) => setCustomStart(e.target.value)} required />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 block mb-1">End Date</label>
              <input type="date" className="border p-2 rounded-lg text-sm" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} required />
            </div>
            <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 h-10">
              Generate Report
            </button>
          </form>
        )}
      </div>

      {/* ✅ REPORT CONTENT (Visible in Print) */}
      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading report...</div>
      ) : reportData ? (
        <div className="space-y-6 print:space-y-4">
          
          {/* Print Header */}
          <div className="hidden print:block text-center mb-6">
            <h1 className="text-2xl font-bold">Business Performance Report</h1>
            <p className="text-sm text-slate-500">Generated on {format(new Date(), "dd MMM yyyy HH:mm")}</p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 print:grid-cols-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm print:border-slate-800">
              <p className="text-xs font-bold text-slate-400 uppercase">Total Revenue</p>
              <h3 className="text-2xl font-extrabold text-indigo-600 mt-1">₹{reportData.summary.totalRevenue.toLocaleString('en-IN')}</h3>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm print:border-slate-800">
              <p className="text-xs font-bold text-slate-400 uppercase">Total Cost</p>
              <h3 className="text-2xl font-extrabold text-slate-700 mt-1">₹{reportData.summary.totalCost.toLocaleString('en-IN')}</h3>
            </div>
            <div className={`bg-white p-5 rounded-2xl border shadow-sm print:border-slate-800 ${reportData.summary.netProfit >= 0 ? 'border-emerald-100 bg-emerald-50/30' : 'border-red-100 bg-red-50/30'}`}>
              <p className={`text-xs font-bold uppercase ${reportData.summary.netProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>Net Profit/Loss</p>
              <h3 className={`text-2xl font-extrabold mt-1 flex items-center gap-2 ${reportData.summary.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {reportData.summary.netProfit >= 0 ? <TrendingUp size={24} /> : <TrendingDown size={24} />}
                ₹{Math.abs(reportData.summary.netProfit).toLocaleString('en-IN')}
              </h3>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm print:border-slate-800">
              <p className="text-xs font-bold text-slate-400 uppercase">Total Sales</p>
              <h3 className="text-2xl font-extrabold text-amber-600 mt-1">{reportData.summary.totalItems} Items</h3>
            </div>
          </div>

          {/* Detailed Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 print:bg-white print:border-b-2">
              <h3 className="font-bold text-slate-700">Transaction Details</h3>
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase font-bold tracking-wider print:bg-white">
                <tr className="border-b">
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Model</th>
                  <th className="px-6 py-3">Platform</th>
                  <th className="px-6 py-3 text-right">Cost</th>
                  <th className="px-6 py-3 text-right">Sold At</th>
                  <th className="px-6 py-3 text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.transactions.map((t, index) => {
                  const profit = Number(t.sellingPrice) - Number(t.landingPrice);
                  return (
                    <tr key={index} className="hover:bg-slate-50">
                      <td className="px-6 py-3 text-slate-600">{format(new Date(t.dispatchDate), "dd MMM yyyy")}</td>
                      <td className="px-6 py-3 font-medium text-slate-800">{t.modelName}</td>
                      <td className="px-6 py-3 text-slate-500">{t.firmName}</td>
                      <td className="px-6 py-3 text-right text-slate-500">₹{t.landingPrice}</td>
                      <td className="px-6 py-3 text-right font-bold text-slate-700">₹{t.sellingPrice}</td>
                      <td className={`px-6 py-3 text-right font-bold ${profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                        {profit >= 0 ? "+" : "-"}₹{Math.abs(profit)}
                      </td>
                    </tr>
                  )
                })}
                {reportData.transactions.length === 0 && (
                  <tr><td colSpan="6" className="p-8 text-center text-slate-400">No transactions found for this period.</td></tr>
                )}
              </tbody>
            </table>
          </div>

        </div>
      ) : (
        <div className="text-center py-12 text-slate-400">Select a date range to generate report.</div>
      )}
    </div>
  );
}