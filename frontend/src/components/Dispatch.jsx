import React, { useState, useMemo, useEffect } from "react";
import { format } from "date-fns";
import { 
  Trash2, Edit2, X, CheckSquare, Search, AlertCircle, 
  RotateCcw, AlertTriangle, CheckCircle, XCircle, Truck,
  TrendingUp, TrendingDown, Sparkles, ChevronLeft, ChevronRight
} from "lucide-react"; 

// --- PAGINATION SETTINGS ---
const ITEMS_PER_PAGE = 20;

export default function Dispatch({
  models = [],
  serials = [],
  dispatches = [],
  currentUser = null,
  onNew,
  onUpdate,
  onDelete,
  onRestore,
  isAdmin
}) {
  // ✅ TAB STATE
  const [activeTabView, setActiveTabView] = useState("active");
  
  // ✅ PAGINATION STATE
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedBatch, setSelectedBatch] = useState(null);
  const [editingBatch, setEditingBatch] = useState(null);
  
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIndices, setSelectedIndices] = useState([]); 
  const [searchTerm, setSearchTerm] = useState(""); 

  const [batchItems, setBatchItems] = useState([]); 
  const [editForm, setEditForm] = useState({
    firmName: "",
    customerName: "",
    serialId: ""
  });

  // Modal States
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [itemsToDelete, setItemsToDelete] = useState([]); 
  const [deleteReason, setDeleteReason] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [itemsToRestore, setItemsToRestore] = useState([]);
  const [isRestoring, setIsRestoring] = useState(false);

  // Helper Functions
  const getDetails = (serialId) => {
    const s = serials.find((x) => x.id === serialId);
    const m = s ? models.find((x) => x.id === s.modelId) : null;
    return { 
      serial: s?.value || "N/A", 
      model: m?.name || "-", 
      company: m?.company || "-" 
    };
  };

  const getAvailableSerials = (currentSerialId) => {
    const currentSerialObj = serials.find(s => s.id === currentSerialId);
    const currentModelId = currentSerialObj ? currentSerialObj.modelId : null;
    return serials.filter(s => 
      (s.status === "Available" && s.modelId === currentModelId) || s.id === currentSerialId
    );
  };

  // ✅ FIX 1: Calculate Processed Data FIRST (Before usage)
  const processedData = useMemo(() => {
    // Safety check: ensure dispatches is an array
    if (!dispatches || !Array.isArray(dispatches)) return { active: [], cancelled: [] };
    
    return {
      active: dispatches.filter(d => !d.isDeleted),
      cancelled: dispatches.filter(d => d.isDeleted)
    };
  }, [dispatches]);

  // Extract from memoized object
  const activeDispatches = processedData.active;
  const cancelledDispatches = processedData.cancelled;

  // ✅ FIX 2: Grouping (Now safe to use active/cancelled variables)
  const allGroupedDispatches = useMemo(() => {
    const groups = {};
    const sourceDispatches = activeTabView === "active" ? activeDispatches : cancelledDispatches;
    
    // Filter
    const filtered = sourceDispatches.filter(d => {
      const { serial } = getDetails(d.serialNumberId);
      const term = searchTerm.toLowerCase();
      return (
        (d.firmName || "").toLowerCase().includes(term) ||
        (d.customerName || "").toLowerCase().includes(term) ||
        (serial || "").toLowerCase().includes(term) ||
        (d.cancellationReason || "").toLowerCase().includes(term)
      );
    });

    // Group
    filtered.forEach((d) => {
      const simpleDate = d.dispatchDate ? d.dispatchDate.toString().split('T')[0] : 'no-date';
      const key = d.dispatchGroupId || `${simpleDate}_${d.firmName || 'u'}_${d.customerName || 'u'}`;
      
      if (!groups[key]) groups[key] = [];
      groups[key].push(d);
    });

    // Sort by Date DESC
    return Object.values(groups).sort((a, b) => 
      new Date(b[0].dispatchDate) - new Date(a[0].dispatchDate)
    );
  }, [activeDispatches, cancelledDispatches, activeTabView, searchTerm, serials, models]); // Dependencies fixed

  // ✅ 3. PAGINATE DATA
  const totalPages = Math.max(1, Math.ceil(allGroupedDispatches.length / ITEMS_PER_PAGE));
  
  const currentDispatches = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return allGroupedDispatches.slice(start, start + ITEMS_PER_PAGE);
  }, [allGroupedDispatches, currentPage]);

  // Reset page on tab/search change
  useEffect(() => {
    setCurrentPage(1);
    setSelectedIndices([]);
  }, [activeTabView, searchTerm]);

  // Stats
  const stats = useMemo(() => {
    return {
      active: activeDispatches.length,
      cancelled: cancelledDispatches.length,
      totalRevenue: activeDispatches.reduce((sum, d) => sum + (Number(d.sellingPrice) || 0), 0),
      cancelledRevenue: cancelledDispatches.reduce((sum, d) => sum + (Number(d.sellingPrice) || 0), 0)
    };
  }, [activeDispatches, cancelledDispatches]);

  // Handlers
  const handleTabChange = (tab) => {
    setActiveTabView(tab);
    setIsSelectionMode(false);
    setSearchTerm("");
  };

  const toggleSelectionMode = () => { 
    setIsSelectionMode(!isSelectionMode); 
    setSelectedIndices([]); 
  };
  
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const indices = currentDispatches.map((_, index) => index);
      setSelectedIndices(indices);
    } else {
      setSelectedIndices([]);
    }
  };

  const handleSelectOne = (index) => {
    setSelectedIndices(prev => 
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };

  const getSelectedItems = () => {
    return selectedIndices.flatMap(index => currentDispatches[index]?.map(item => item.id) || []);
  };

  const handleBulkDeleteClick = () => {
    if (!isAdmin) { alert("🚫 Access Denied: Admin Only."); return; }
    const allIds = getSelectedItems();
    if (allIds.length === 0) return;
    setItemsToDelete(allIds); setDeleteReason(""); setShowDeleteModal(true);
  };

  const handleSingleDeleteClick = (group) => {
    if (!isAdmin) { alert("🚫 Access Denied: Admin Only."); return; }
    const ids = group.map(item => item.id);
    setItemsToDelete(ids); setDeleteReason(""); setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteReason.trim()) { alert("⚠️ Reason is required!"); return; }
    setIsDeleting(true);
    try {
      if (onDelete) await onDelete(itemsToDelete, deleteReason, currentUser?.username || 'Admin');
      setShowDeleteModal(false); setSelectedIndices([]); setIsSelectionMode(false);
    } catch (error) { alert("Failed to delete: " + error.message); } 
    finally { setIsDeleting(false); }
  };

  const handleBulkRestoreClick = () => {
    if (!isAdmin) { alert("🚫 Access Denied: Admin Only."); return; }
    const allIds = getSelectedItems();
    if (allIds.length === 0) return;
    setItemsToRestore(allIds); setShowRestoreModal(true);
  };

  const handleSingleRestoreClick = (group) => {
    if (!isAdmin) { alert("🚫 Access Denied: Admin Only."); return; }
    const ids = group.map(item => item.id);
    setItemsToRestore(ids); setShowRestoreModal(true);
  };

  const confirmRestore = async () => {
    setIsRestoring(true);
    try {
      if (onRestore) await onRestore(itemsToRestore);
      setShowRestoreModal(false); setSelectedIndices([]); setIsSelectionMode(false);
    } catch (error) { alert("Failed to restore: " + error.message); } 
    finally { setIsRestoring(false); }
  };

  const handleEditClick = (group) => {
    setEditingBatch(group);
    setBatchItems(group.map(item => ({ id: item.id, serialNumberId: item.serialNumberId })));
    const firstItem = group[0];
    setEditForm({ firmName: firstItem.firmName || "", customerName: firstItem.customerName || "", serialId: group.length === 1 ? firstItem.serialNumberId : "" });
  };

  const handleBatchItemChange = (index, newSerialId) => {
    const newItems = [...batchItems];
    newItems[index].serialNumberId = newSerialId;
    setBatchItems(newItems);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    let payload;
    if (editingBatch.length === 1) {
      payload = [{ id: editingBatch[0].id, firmName: editForm.firmName, customerName: editForm.customerName, serialId: editForm.serialId }];
    } else {
      payload = batchItems.map(item => ({ id: item.id, firmName: editForm.firmName, customerName: editForm.customerName, serialId: item.serialNumberId }));
    }
    if (onUpdate) await onUpdate(null, payload); 
    setEditingBatch(null);
  };

  return (
    <div className="space-y-5 relative pb-20">
      
      {/* Header Section */}
      <div className="relative">
        <div className="absolute -top-4 -left-4 w-48 h-48 bg-gradient-to-br from-amber-500/10 to-orange-500/10 rounded-full blur-3xl -z-10" />
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="p-1.5 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg shadow-md shadow-amber-500/25">
                <Truck size={14} className="text-white" />
              </div>
              <h1 className="text-xl font-extrabold text-slate-800 tracking-tight">Dispatches</h1>
            </div>
            <p className="text-xs text-slate-500">Manage shipments & track orders</p>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-sm min-w-[120px]">
          <div className="p-1.5 bg-emerald-100 rounded-lg"><CheckCircle size={12} className="text-emerald-600" /></div>
          <div><p className="text-[9px] text-slate-400 uppercase font-bold">Active</p><p className="text-sm font-bold text-emerald-700">{stats.active}</p></div>
        </div>
        <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-sm min-w-[120px]">
          <div className="p-1.5 bg-red-100 rounded-lg"><XCircle size={12} className="text-red-600" /></div>
          <div><p className="text-[9px] text-slate-400 uppercase font-bold">Cancelled</p><p className="text-sm font-bold text-red-600">{stats.cancelled}</p></div>
        </div>
        {isAdmin && (
          <>
            <div className="flex items-center gap-2 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-100 shadow-sm min-w-[140px]">
              <div className="p-1.5 bg-emerald-100 rounded-lg"><TrendingUp size={12} className="text-emerald-600" /></div>
              <div><p className="text-[9px] text-emerald-500 uppercase font-bold">Revenue</p><p className="text-sm font-bold text-emerald-700">₹{stats.totalRevenue.toLocaleString('en-IN')}</p></div>
            </div>
            {stats.cancelledRevenue > 0 && (
              <div className="flex items-center gap-2 bg-red-50 px-3 py-2 rounded-xl border border-red-100 shadow-sm min-w-[140px]">
                <div className="p-1.5 bg-red-100 rounded-lg"><TrendingDown size={12} className="text-red-600" /></div>
                <div><p className="text-[9px] text-red-500 uppercase font-bold">Lost</p><p className="text-sm font-bold text-red-600 line-through">₹{stats.cancelledRevenue.toLocaleString('en-IN')}</p></div>
              </div>
            )}
          </>
        )}
      </div>

      {/* TABS & Actions */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div className="flex bg-slate-100 p-1 rounded-xl">
          <button onClick={() => handleTabChange("active")} className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${activeTabView === "active" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}><CheckCircle size={14} /> Active <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${activeTabView === "active" ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"}`}>{stats.active}</span></button>
          <button onClick={() => handleTabChange("cancelled")} className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${activeTabView === "cancelled" ? "bg-white text-red-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}><XCircle size={14} /> Cancelled <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${activeTabView === "cancelled" ? "bg-red-100 text-red-700" : "bg-slate-200 text-slate-500"}`}>{stats.cancelled}</span></button>
        </div>

        <div className="flex gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-56 group">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="w-full border border-slate-200 pl-9 pr-3 py-2 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all shadow-sm" placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            {searchTerm && <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14} /></button>}
          </div>
          <button onClick={toggleSelectionMode} className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all ${isSelectionMode ? "bg-slate-800 text-white shadow-lg" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-sm"}`}>{isSelectionMode ? <X size={14} /> : <CheckSquare size={14} />} {isSelectionMode ? "Cancel" : "Select"}</button>
          {activeTabView === "active" && <button onClick={onNew} className="bg-gradient-to-r from-amber-500 to-orange-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:from-amber-600 hover:to-orange-600 transition-all shadow-lg shadow-amber-500/25 flex items-center gap-1.5"><Sparkles size={14} /> New</button>}
        </div>
      </div>

      {/* TABLE */}
      <div className={`bg-white rounded-2xl border shadow-sm overflow-hidden ${activeTabView === 'active' ? 'border-slate-200' : 'border-red-100'}`}>
        
        {activeTabView === "cancelled" && (
          <div className="bg-gradient-to-r from-red-50 to-orange-50 border-b border-red-100 px-4 py-2.5 flex items-center gap-2">
            <AlertCircle size={14} className="text-red-500" />
            <span className="text-xs font-semibold text-red-700">Cancelled Dispatches</span>
            <span className="text-[10px] text-red-500 bg-red-100 px-2 py-0.5 rounded-full">Returned to stock</span>
          </div>
        )}

        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-sm">
            <thead className={`text-[10px] uppercase font-bold tracking-wider border-b ${activeTabView === 'active' ? 'bg-slate-50 text-slate-500' : 'bg-red-50/50 text-slate-500 border-red-100'}`}>
              <tr>
                {isSelectionMode && <th className="w-10 p-3 text-center"><input type="checkbox" onChange={handleSelectAll} checked={currentDispatches.length > 0 && selectedIndices.length === currentDispatches.length} className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500" /></th>}
                <th className="w-10 p-3 text-center">#</th>
                <th className="p-3 text-left">Platform</th>
                <th className="p-3 text-left">Order ID</th>
                <th className="p-3 text-left">Serial</th>
                <th className="p-3 text-left">Model</th>
                {isAdmin && <th className="w-24 p-3 text-center">Price</th>}
                {activeTabView === "cancelled" && <th className="p-3 text-left text-red-600">Reason</th>}
                <th className="w-24 p-3 text-center">{activeTabView === "cancelled" ? "Cancelled" : "Date"}</th>
                {!isSelectionMode && <th className="w-20 p-3 text-center">Action</th>}
              </tr>
            </thead>
            <tbody className={`divide-y ${activeTabView === 'active' ? 'divide-slate-100' : 'divide-red-50'}`}>
              {currentDispatches.length === 0 ? (
                <tr><td colSpan="100" className="p-12 text-center text-sm font-medium text-slate-400">No records found.</td></tr>
              ) : (
                currentDispatches.map((group, index) => {
                  const item = group[0];
                  const isMultiple = group.length > 1;
                  const { serial, model } = getDetails(item.serialNumberId);
                  const isSelected = selectedIndices.includes(index);
                  const totalSellPrice = group.reduce((sum, i) => sum + (Number(i.sellingPrice) || 0), 0);
                  const isCancelled = item.isDeleted;

                  return (
                    <tr key={index} className={`transition-colors cursor-pointer ${isCancelled ? 'hover:bg-red-50/50' : 'hover:bg-amber-50/30'} ${isSelected ? (isCancelled ? 'bg-red-50' : 'bg-amber-50') : ''}`} onClick={() => isSelectionMode && handleSelectOne(index)}>
                      {isSelectionMode && <td className="p-3 text-center"><input type="checkbox" checked={isSelected} onChange={() => handleSelectOne(index)} onClick={(e) => e.stopPropagation()} className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500" /></td>}
                      <td className="p-3 text-center text-xs font-medium text-slate-400">{(currentPage - 1) * ITEMS_PER_PAGE + index + 1}</td>
                      <td className="p-3"><span className={`text-xs font-semibold text-slate-800 ${isCancelled ? 'line-through text-slate-400' : ''}`}>{item.firmName}</span></td>
                      <td className="p-3"><span className={`text-xs text-slate-600 font-mono ${isCancelled ? 'line-through text-slate-400' : ''}`}>{item.customerName}</span></td>
                      <td className="p-3">
                        {isMultiple ? (
                          <div className="flex items-center gap-1.5 cursor-pointer group" onClick={(e) => { e.stopPropagation(); setSelectedBatch(group); }}>
                            <span className={`font-mono text-xs font-bold group-hover:underline ${isCancelled ? 'text-slate-400 line-through' : 'text-amber-600'}`}>{serial}</span>
                            <span className="text-[9px] font-bold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full">+{group.length - 1}</span>
                          </div>
                        ) : (<span className={`font-mono text-xs font-bold ${isCancelled ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{serial}</span>)}
                      </td>
                      <td className="p-3"><span className="text-xs px-2 py-1 bg-slate-100 text-slate-600 rounded-lg font-medium">{isMultiple ? "Multiple" : model}</span></td>
                      {isAdmin && <td className="p-3 text-center"><span className={`text-xs font-bold ${isCancelled ? 'text-slate-400 line-through' : 'text-emerald-600'}`}>₹{totalSellPrice.toLocaleString('en-IN')}</span></td>}
                      
                      {isCancelled && (
                        <td className="p-3"><div className="max-w-[150px]"><p className="text-xs text-red-600 font-medium line-clamp-2" title={item.cancellationReason}>{item.cancellationReason}</p>{item.cancelledBy && <p className="text-[9px] text-slate-400 mt-0.5">by {item.cancelledBy}</p>}</div></td>
                      )}

                      <td className="p-3 text-center">
                        <span className="text-[10px] text-slate-500 font-medium">
                          {isCancelled 
                            ? (item.cancelledAt ? format(new Date(item.cancelledAt), "dd MMM") : "-")
                            : format(new Date(item.dispatchDate), "dd MMM")
                          }
                        </span>
                      </td>

                      {!isSelectionMode && (
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {isCancelled ? (
                              isAdmin ? <button onClick={(e) => { e.stopPropagation(); handleSingleRestoreClick(group); }} className="flex items-center gap-1 px-2 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 transition text-[10px] font-bold mx-auto"><RotateCcw size={12} /> Restore</button> : <span className="text-[9px] text-slate-400">Admin</span>
                            ) : (
                              <>
                                <button onClick={(e) => { e.stopPropagation(); handleEditClick(group); }} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"><Edit2 size={14} /></button>
                                <button onClick={(e) => { e.stopPropagation(); handleSingleDeleteClick(group); }} className={`p-1.5 rounded-lg transition ${isAdmin ? "text-slate-400 hover:text-red-500 hover:bg-red-50" : "text-slate-200 cursor-not-allowed"}`} disabled={!isAdmin}><Trash2 size={14} /></button>
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ✅ PAGINATION CONTROLS */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50">
            <span className="text-xs text-slate-500">
              Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> ({allGroupedDispatches.length} items)
            </span>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed border border-transparent hover:border-slate-200 transition"
              >
                <ChevronLeft size={16} className="text-slate-600" />
              </button>
              <div className="flex gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let p = i + 1;
                  if (totalPages > 5 && currentPage > 3) p = currentPage - 2 + i;
                  if (p > totalPages) p = totalPages - (4 - i);
                  return (
                    <button
                      key={p}
                      onClick={() => setCurrentPage(p)}
                      className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs font-medium transition ${
                        currentPage === p 
                          ? "bg-indigo-600 text-white shadow-sm" 
                          : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
              <button 
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed border border-transparent hover:border-slate-200 transition"
              >
                <ChevronRight size={16} className="text-slate-600" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Floating Selection Bar */}
      {selectedIndices.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-4 z-50 animate-in slide-in-from-bottom duration-300">
          <span className="font-bold text-xs bg-slate-800 px-3 py-1 rounded-full border border-slate-700">{selectedIndices.length} Selected</span>
          <div className="h-4 w-px bg-slate-700"></div>
          {activeTabView === "active" ? (
            <button onClick={handleBulkDeleteClick} className="flex items-center gap-1.5 text-xs hover:text-red-400 transition font-medium"><Trash2 size={14} /> Cancel</button>
          ) : (
            <button onClick={handleBulkRestoreClick} className="flex items-center gap-1.5 text-xs hover:text-emerald-400 transition font-medium"><RotateCcw size={14} /> Restore</button>
          )}
          <button onClick={() => { setSelectedIndices([]); setIsSelectionMode(false); }} className="text-slate-500 hover:text-white transition"><X size={16} /></button>
        </div>
      )}

      {/* Modals */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5 animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-800 mb-2 text-center">Confirm Cancel</h3>
            <textarea className="w-full border p-3 rounded-xl text-sm mb-4" rows="2" placeholder="Reason..." value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)} autoFocus />
            <div className="flex gap-2"><button onClick={() => setShowDeleteModal(false)} className="flex-1 py-2 bg-slate-100 rounded-xl text-sm font-bold text-slate-600">Keep</button><button onClick={confirmDelete} className="flex-1 py-2 bg-red-600 text-white rounded-xl text-sm font-bold">Cancel Items</button></div>
          </div>
        </div>
      )}
      
      {showRestoreModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5 animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-800 mb-2 text-center">Confirm Restore</h3>
            <p className="text-sm text-slate-500 mb-4 text-center">Item will be marked active and serial returned to dispatched status.</p>
            <div className="flex gap-2"><button onClick={() => setShowRestoreModal(false)} className="flex-1 py-2 bg-slate-100 rounded-xl text-sm font-bold text-slate-600">Cancel</button><button onClick={confirmRestore} className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-sm font-bold">Restore</button></div>
          </div>
        </div>
      )}

      {editingBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-800 mb-4">Edit Dispatch</h3>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div><label className="text-xs font-bold text-slate-500 uppercase">Platform</label><input className="w-full border p-2 rounded-lg mt-1" value={editForm.firmName} onChange={(e) => setEditForm({...editForm, firmName: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-slate-500 uppercase">Order ID</label><input className="w-full border p-2 rounded-lg mt-1" value={editForm.customerName} onChange={(e) => setEditForm({...editForm, customerName: e.target.value})} /></div>
              <div className="flex gap-2 justify-end pt-2"><button type="button" onClick={() => setEditingBatch(null)} className="px-4 py-2 bg-slate-100 rounded-lg text-sm font-bold">Cancel</button><button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold">Save</button></div>
            </form>
          </div>
        </div>
      )}

      {selectedBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[75vh] animate-in zoom-in-95">
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-4 flex justify-between items-center text-white shrink-0">
              <h3 className="font-bold">Batch Details ({selectedBatch.length})</h3>
              <button onClick={() => setSelectedBatch(null)} className="p-1 hover:bg-white/10 rounded-lg"><X size={18} /></button>
            </div>
            <div className="overflow-y-auto p-0">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 sticky top-0"><tr className="text-[10px] uppercase text-slate-500 font-bold"><th className="px-4 py-2">#</th><th className="px-4 py-2">Serial</th><th className="px-4 py-2">Model</th><th className="px-4 py-2 text-right">Price</th></tr></thead>
                <tbody className="divide-y">{selectedBatch.map((d, i) => (<tr key={i} className="hover:bg-slate-50"><td className="px-4 py-2 text-xs text-slate-400">{i+1}</td><td className="px-4 py-2 font-mono text-xs font-bold text-amber-600">{getDetails(d.serialNumberId).serial}</td><td className="px-4 py-2 text-xs text-slate-600">{getDetails(d.serialNumberId).model}</td><td className="px-4 py-2 text-right text-xs font-bold text-slate-700">₹{Number(d.sellingPrice).toLocaleString('en-IN')}</td></tr>))}</tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}