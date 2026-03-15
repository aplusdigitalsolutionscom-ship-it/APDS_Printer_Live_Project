import React, { useState, useRef, useMemo, useEffect } from "react";
import { printerService } from "../services/api";
import { 
  QrCode, Trash2, Search, X, CheckSquare, Filter, Save, 
  Package, Hash, Sparkles, ScanLine, AlertCircle, CheckCircle2,
  Box, TrendingUp, ChevronLeft, ChevronRight
} from "lucide-react"; 

const ITEMS_PER_PAGE = 20; // ⚡ Performance Limit

export default function Serials({
  models = [],
  serials = [],
  onRefresh,
  isAdmin 
}) {
  const [newSerial, setNewSerial] = useState({
    modelId: "",
    value: "",
    landingPrice: "",
    mrp: "" 
  });

  const [filter, setFilter] = useState(""); 
  const [modelFilter, setModelFilter] = useState("");
  const [statusMsg, setStatusMsg] = useState({ type: "", text: "" });
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showForm, setShowForm] = useState(true);
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);

  const inputRef = useRef(null);

  // --- LOGIC ---
  const handleModelChange = (modelId) => {
    const mId = Number(modelId);
    const selectedModel = models.find(m => m.id === mId);
    
    const latestSerial = serials
      .filter(s => s.modelId === mId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]; 

    setNewSerial(prev => ({
      ...prev,
      modelId: mId,
      mrp: selectedModel ? selectedModel.mrp : "",
      landingPrice: latestSerial ? latestSerial.landingPrice : "" 
    }));
    
    if(inputRef.current) inputRef.current.focus();
  };

  const saveSerialToApi = async (serialValue, modelId, landingPrice) => {
    if (!modelId) { setStatusMsg({ type: "error", text: "Please select a Model!" }); return; }
    if (!serialValue || serialValue.trim() === "") { setStatusMsg({ type: "error", text: "Please enter Serial Number!" }); return; }

    const existsLocally = serials.find(s => s.value.toLowerCase() === serialValue.toLowerCase());
    if (existsLocally) {
        setStatusMsg({ type: "error", text: `Serial ${serialValue} already exists!` });
        setNewSerial(prev => ({ ...prev, value: "" })); 
        return;
    }

    try {
      await printerService.addSerial({ 
        modelId, 
        value: serialValue.trim(), 
        landingPrice: Number(landingPrice) || 0 
      });
      
      await onRefresh(); 
      setStatusMsg({ type: "success", text: `Saved: ${serialValue}` });

    } catch (error) { 
      const msg = error.response?.data?.message || "Error adding serial";
      if (msg.toLowerCase().includes("exists")) {
          setStatusMsg({ type: "error", text: `Serial ${serialValue} already exists!` });
      } else {
          setStatusMsg({ type: "error", text: msg });
      }
    } finally {
      setNewSerial(prev => ({ ...prev, value: "" })); 
      setTimeout(() => setStatusMsg({ type: "", text: "" }), 3000); 
      if(inputRef.current) inputRef.current.focus(); 
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    saveSerialToApi(newSerial.value, newSerial.modelId, newSerial.landingPrice);
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setNewSerial(prev => ({ ...prev, value: val }));
    if (val.length === 10) {
       saveSerialToApi(val, newSerial.modelId, newSerial.landingPrice);
    }
  };
  
  const handleDelete = async (ids) => {
    if (!isAdmin) { alert("🚫 Access Denied: Admin Only."); return; }
    if (window.confirm(`Delete ${ids.length} serial(s)?`)) {
      try { 
        for (const id of ids) { await printerService.deleteSerial(id); } 
        onRefresh(); 
        setSelectedIds([]); 
        setIsSelectionMode(false); 
      } catch (error) { alert("Failed to delete"); }
    }
  };

  // ✅ Optimized Filtering (Memoized)
  const filteredSerials = useMemo(() => {
    return serials.filter((s) => {
      if (s.status !== "Available") return false; 
      const matchesSearch = s.value.toLowerCase().includes(filter.toLowerCase());
      const matchesModel = modelFilter ? s.modelId === Number(modelFilter) : true;
      return matchesSearch && matchesModel;
    }).reverse(); // Show newest first
  }, [serials, filter, modelFilter]);

  // ✅ Pagination Logic
  const totalPages = Math.ceil(filteredSerials.length / ITEMS_PER_PAGE);
  const currentSerials = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredSerials.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredSerials, currentPage]);

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, modelFilter]);

  // Stats calculation
  const totalSerials = serials.length;
  const availableSerials = serials.filter(s => s.status === "Available").length;
  const dispatchedSerials = serials.filter(s => s.status === "Dispatched").length;
  const totalValue = serials.filter(s => s.status === "Available").reduce((sum, s) => sum + (Number(s.landingPrice) || 0), 0);

  const handleSelectAll = (e) => { 
    if (e.target.checked) {
      // Select all visible on current page
      const pageIds = currentSerials.map(s => s.id);
      // Combine with already selected, removing duplicates
      setSelectedIds(prev => [...new Set([...prev, ...pageIds])]);
    } else {
      // Deselect all visible on current page
      const pageIds = new Set(currentSerials.map(s => s.id));
      setSelectedIds(prev => prev.filter(id => !pageIds.has(id)));
    } 
  };

  const handleSelectOne = (id) => { 
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]); 
  };
  const toggleSelectionMode = () => { 
    if (isSelectionMode) { 
      setIsSelectionMode(false); 
      setSelectedIds([]); 
    } else { 
      setIsSelectionMode(true); 
    } 
  };

  // Get model name helper
  const getModelName = (modelId) => {
    const model = models.find(m => m.id === modelId);
    return model?.name || "Unknown";
  };

  // Get model color
  const getModelColor = (modelId) => {
    const colors = [
      'bg-indigo-100 text-indigo-700 border-indigo-200',
      'bg-emerald-100 text-emerald-700 border-emerald-200',
      'bg-amber-100 text-amber-700 border-amber-200',
      'bg-rose-100 text-rose-700 border-rose-200',
      'bg-purple-100 text-purple-700 border-purple-200',
      'bg-cyan-100 text-cyan-700 border-cyan-200',
    ];
    return colors[modelId % colors.length];
  };

  // Check if all visible items are selected
  const areAllVisibleSelected = currentSerials.length > 0 && currentSerials.every(s => selectedIds.includes(s.id));

  return (
    <div className="relative pb-20 space-y-5"> 

      {/* Header Section */}
      <div className="relative">
        <div className="absolute -top-4 -left-4 w-48 h-48 bg-gradient-to-br from-emerald-500/10 to-cyan-500/10 rounded-full blur-3xl -z-10" />
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="p-1.5 bg-gradient-to-br from-emerald-500 to-cyan-600 rounded-lg shadow-md shadow-emerald-500/25">
                <QrCode size={14} className="text-white" />
              </div>
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                {availableSerials} Available
              </span>
            </div>
            <h1 className="text-xl font-extrabold text-slate-800 tracking-tight">Serial Numbers</h1>
            <p className="text-xs text-slate-500">Manage registered printer serials</p>
          </div>
          <div className="flex gap-2 w-full md:w-auto">
            <button onClick={toggleSelectionMode} className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${isSelectionMode ? "bg-slate-800 text-white shadow-lg" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-sm"}`}>
              {isSelectionMode ? <X size={14} /> : <CheckSquare size={14} />} {isSelectionMode ? "Cancel" : "Select"}
            </button>
            <button onClick={() => setShowForm(!showForm)} className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap shadow-sm ${showForm ? "bg-slate-100 text-slate-600" : "bg-gradient-to-r from-emerald-500 to-emerald-600 text-white hover:from-emerald-600 hover:to-emerald-700 shadow-emerald-500/25"}`}>
              {showForm ? <X size={14} /> : <ScanLine size={14} />} {showForm ? "Hide" : "Register"}
            </button>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-sm">
          <div className="p-1.5 bg-slate-100 rounded-lg"><Hash size={12} className="text-slate-500" /></div>
          <div><p className="text-[9px] text-slate-400 uppercase font-bold">Total</p><p className="text-sm font-bold text-slate-700">{totalSerials}</p></div>
        </div>
        <div className="flex items-center gap-2 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-100 shadow-sm">
          <div className="p-1.5 bg-emerald-100 rounded-lg"><Package size={12} className="text-emerald-600" /></div>
          <div><p className="text-[9px] text-emerald-500 uppercase font-bold">Available</p><p className="text-sm font-bold text-emerald-700">{availableSerials}</p></div>
        </div>
        <div className="flex items-center gap-2 bg-amber-50 px-3 py-2 rounded-xl border border-amber-100 shadow-sm">
          <div className="p-1.5 bg-amber-100 rounded-lg"><Box size={12} className="text-amber-600" /></div>
          <div><p className="text-[9px] text-amber-500 uppercase font-bold">Dispatched</p><p className="text-sm font-bold text-amber-700">{dispatchedSerials}</p></div>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2 bg-blue-50 px-3 py-2 rounded-xl border border-blue-100 shadow-sm">
            <div className="p-1.5 bg-blue-100 rounded-lg"><TrendingUp size={12} className="text-blue-600" /></div>
            <div><p className="text-[9px] text-blue-500 uppercase font-bold">Stock Value</p><p className="text-sm font-bold text-blue-700">₹{totalValue.toLocaleString('en-IN')}</p></div>
          </div>
        )}
      </div>

      {/* Register Form */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden animate-in slide-in-from-top duration-300">
          <div className="bg-gradient-to-r from-emerald-500 to-cyan-600 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-white/20 rounded-lg"><ScanLine size={14} className="text-white" /></div>
              <div><h3 className="text-sm font-bold text-white">Register Serial</h3><p className="text-[10px] text-white/70">Scan barcode or type manually</p></div>
            </div>
            {newSerial.modelId && <span className="text-[10px] font-bold bg-white/20 text-white px-2 py-1 rounded-full">{getModelName(newSerial.modelId)}</span>}
          </div>
          <form onSubmit={handleSubmit} className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-3 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1"><Box size={10} /> Model</label>
                <select className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition-all cursor-pointer" value={newSerial.modelId} onChange={(e) => handleModelChange(e.target.value)} required>
                  <option value="">Select Model...</option>{models.map((m) => (<option key={m.id} value={m.id}>{m.name}</option>))}
                </select>
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">MRP</label>
                <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">₹</span><input className="w-full border border-slate-200 p-2.5 pl-7 rounded-xl text-sm bg-slate-100 text-slate-500 cursor-not-allowed" value={newSerial.mrp || '-'} readOnly /></div>
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Landing Price</label>
                <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">₹</span><input type="number" className="w-full border border-slate-200 p-2.5 pl-7 rounded-xl text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition-all" value={newSerial.landingPrice} onChange={(e) => setNewSerial(prev => ({ ...prev, landingPrice: e.target.value }))} placeholder="0" required /></div>
              </div>
              <div className="md:col-span-4 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1"><QrCode size={10} /> Serial Number</label>
                <div className="relative">
                  <ScanLine size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500" />
                  <input ref={inputRef} className="w-full border border-emerald-200 p-2.5 pl-10 rounded-xl text-sm bg-emerald-50/50 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none font-mono tracking-wider transition-all" placeholder="Scan or type..." value={newSerial.value} onChange={handleInputChange} required />
                </div>
              </div>
              <div className="md:col-span-1">
                <button type="submit" className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 text-white p-2.5 rounded-xl hover:from-emerald-600 hover:to-emerald-700 flex items-center justify-center transition-all shadow-lg shadow-emerald-500/25 active:scale-95" title="Save"><Save size={18} /></button>
              </div>
            </div>
            {statusMsg.text && (<div className={`mt-3 text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-2 animate-in slide-in-from-top duration-200 ${statusMsg.type === 'error' ? 'text-red-700 bg-red-50 border border-red-100' : 'text-emerald-700 bg-emerald-50 border border-emerald-100'}`}>{statusMsg.type === 'error' ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}{statusMsg.text}</div>)}
          </form>
        </div>
      )}

      {/* Filter Section */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium"><Filter size={14} /><span>Filter:</span></div>
          <div className="flex gap-2 flex-1">
            <div className="relative flex-1 md:max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className="w-full border border-slate-200 pl-9 pr-3 py-2 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all" placeholder="Search serial..." value={filter} onChange={(e) => setFilter(e.target.value)} />
              {filter && <button onClick={() => setFilter('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14} /></button>}
            </div>
            <div className="relative md:w-48">
              <Box size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <select className="w-full border border-slate-200 pl-9 pr-3 py-2 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none appearance-none cursor-pointer transition-all bg-white" value={modelFilter} onChange={(e) => setModelFilter(e.target.value)}>
                <option value="">All Models</option>{models.map((m) => (<option key={m.id} value={m.id}>{m.name}</option>))}
              </select>
            </div>
          </div>
          <div className="text-xs text-slate-400 flex items-center gap-1"><span className="font-bold text-slate-600">{filteredSerials.length}</span> results</div>
        </div>
      </div>

      {/* ✅ Table with Pagination */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase tracking-wider">
              <tr>
                {isSelectionMode && (
                  <th className="p-3 w-10 text-center bg-slate-100 border-r border-slate-200">
                    <input type="checkbox" onChange={handleSelectAll} checked={areAllVisibleSelected} className="w-4 h-4 cursor-pointer rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
                  </th>
                )}
                <th className="p-3 font-bold">Serial Number</th>
                <th className="p-3 font-bold">Model</th>
                {isAdmin && <th className="p-3 font-bold">Landing Price</th>}
                <th className="p-3 font-bold">Status</th>
                {!isSelectionMode && <th className="p-3 font-bold text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentSerials.map((s) => (
                <tr key={s.id} className={`hover:bg-slate-50 transition-colors cursor-pointer ${selectedIds.includes(s.id) ? 'bg-emerald-50/60' : ''}`} onClick={() => isSelectionMode && handleSelectOne(s.id)}>
                  {isSelectionMode && (
                    <td className="p-3 text-center border-r border-slate-100">
                      <input type="checkbox" checked={selectedIds.includes(s.id)} onChange={() => handleSelectOne(s.id)} onClick={(e) => e.stopPropagation()} className="w-4 h-4 cursor-pointer rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
                    </td>
                  )}
                  <td className="p-3"><div className="flex items-center gap-2"><div className="p-1.5 bg-gradient-to-br from-emerald-100 to-cyan-100 rounded-lg"><QrCode size={12} className="text-emerald-600" /></div><span className="font-mono text-sm font-bold text-slate-800 tracking-wide">{s.value}</span></div></td>
                  <td className="p-3"><span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${getModelColor(s.modelId)}`}>{getModelName(s.modelId)}</span></td>
                  {isAdmin && <td className="p-3"><span className="font-semibold text-slate-700">₹{(s.landingPrice || 0).toLocaleString('en-IN')}</span></td>}
                  <td className="p-3"><span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>{s.status}</span></td>
                  {!isSelectionMode && (
                    <td className="p-3 text-right">
                      {isAdmin && <button onClick={(e) => { e.stopPropagation(); handleDelete([s.id]); }} className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all" title="Delete"><Trash2 size={14} /></button>}
                    </td>
                  )}
                </tr>
              ))}
              {currentSerials.length === 0 && <tr><td colSpan="6" className="p-12 text-center text-slate-400">No serials found</td></tr>}
            </tbody>
          </table>
        </div>
        
        {/* ✅ Pagination Controls */}
        {filteredSerials.length > 0 && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex justify-between items-center text-xs text-slate-500">
            <span>
              Showing <strong>{(currentPage - 1) * ITEMS_PER_PAGE + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredSerials.length)}</strong> of <strong>{filteredSerials.length}</strong> items
            </span>
            
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="font-bold text-slate-700">Page {currentPage} of {totalPages}</span>
              <button 
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Floating Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-4 z-50 animate-in slide-in-from-bottom duration-300">
          <span className="font-bold text-xs bg-slate-800 px-3 py-1 rounded-full border border-slate-700">{selectedIds.length} Selected</span>
          <div className="h-4 w-px bg-slate-700"></div>
          {isAdmin ? <button onClick={() => handleDelete(selectedIds)} className="flex items-center gap-1.5 text-xs hover:text-red-400 transition font-medium"><Trash2 size={14} /> Delete</button> : <span className="text-xs text-slate-400 italic">Delete Restricted</span>}
          <button onClick={() => { setSelectedIds([]); setIsSelectionMode(false); }} className="text-slate-400 hover:text-white transition"><X size={16} /></button>
        </div>
      )}

    </div>
  );
}