import React, { useState } from "react";
import { printerService } from "../services/api";
import { 
  Layers, Plus, Box, Trash2, CheckSquare, X, Search, Info, 
  Package, Tag, Building2, TrendingUp, History, Hash, Sparkles
} from "lucide-react";
import { format } from "date-fns";

export default function Models({ models = [], serials = [], onRefresh, isAdmin }) {

  const [newModel, setNewModel] = useState({
    name: "", company: "HP", category: "Laser", description: "", mrp: ""
  });

  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewingModel, setViewingModel] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // --- LOGIC ---
  const toggleSelectionMode = () => {
    setIsSelectionMode(!isSelectionMode);
    setSelectedIds([]);
  };

  const handleSelectOne = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const filteredModels = models.filter(m => 
    m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleBulkDelete = async () => {
    if (!isAdmin) { alert("🚫 Access Denied: Admin Only."); return; }
    if (window.confirm(`Delete ${selectedIds.length} models?`)) {
      try {
        for (const id of selectedIds) { await printerService.deleteModel(id); }
        onRefresh();
        setSelectedIds([]);
        setIsSelectionMode(false);
      } catch (error) { alert("Failed to delete some models."); }
    }
  };

  const handleDelete = async (id) => {
    if (!isAdmin) { alert("🚫 Access Denied."); return; }
    if (window.confirm("Are you sure?")) {
      try { await printerService.deleteModel(id); onRefresh(); } 
      catch (error) { alert("Failed to delete model"); }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newModel.name || !newModel.company) return;
    await printerService.addModel(newModel);
    onRefresh();
    setNewModel({ name: "", company: "HP", category: "Laser", description: "", mrp: "" });
    setShowAddForm(false);
  };
  
  const getModelDetails = (model) => {
    if (!model) return { serials: [], stock: 0, priceHistory: [], latestPrice: 0, averagePrice: 0 };

    const modelSerials = serials.filter(s => s.modelId === model.id);
    
    const history = modelSerials
        .filter(s => s.landingPrice > 0)
        .map(s => ({
            price: s.landingPrice,
            date: s.createdAt || new Date().toISOString() 
        }))
        .sort((a,b) => new Date(b.date) - new Date(a.date));

    const inStockItems = modelSerials.filter(s => s.status === "Available");
    
    const totalValue = inStockItems.reduce((sum, item) => sum + (Number(item.landingPrice) || 0), 0);
    const avgPrice = inStockItems.length > 0 ? Math.round(totalValue / inStockItems.length) : 0;

    return {
      serials: modelSerials,
      stock: inStockItems.length,
      dispatched: modelSerials.filter(s => s.status === "Dispatched").length,
      damaged: modelSerials.filter(s => s.status === "Damaged").length,
      priceHistory: history,
      latestPrice: history[0]?.price || 0,
      averagePrice: avgPrice
    };
  };

  const viewDetails = viewingModel ? getModelDetails(viewingModel) : null;

  // Company color mapping
  const getCompanyColor = (company) => {
    const colors = {
      'HP': { bg: 'from-blue-500 to-blue-600', light: 'bg-blue-50 text-blue-600 border-blue-100' },
      'Canon': { bg: 'from-red-500 to-red-600', light: 'bg-red-50 text-red-600 border-red-100' },
      'Epson': { bg: 'from-indigo-500 to-indigo-600', light: 'bg-indigo-50 text-indigo-600 border-indigo-100' },
      'Brother': { bg: 'from-emerald-500 to-emerald-600', light: 'bg-emerald-50 text-emerald-600 border-emerald-100' },
    };
    return colors[company] || { bg: 'from-slate-500 to-slate-600', light: 'bg-slate-50 text-slate-600 border-slate-100' };
  };

  // Category icons
  const getCategoryIcon = (category) => {
    const icons = {
      'Laser': '⚡',
      'Inkjet': '💧',
      'Thermal': '🔥',
      '3D Printer': '🎲'
    };
    return icons[category] || '🖨️';
  };

  return (
    <div className="space-y-5 relative pb-20">

      {/* ✅ Header Section */}
      <div className="relative">
        <div className="absolute -top-4 -left-4 w-48 h-48 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 rounded-full blur-3xl -z-10" />
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="p-1.5 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg shadow-md shadow-indigo-500/25">
                <Box size={14} className="text-white" />
              </div>
              <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                {models.length} Models
              </span>
            </div>
            <h1 className="text-xl font-extrabold text-slate-800 tracking-tight">Printer Models</h1>
            <p className="text-xs text-slate-500">Manage your printer catalog</p>
          </div>

          {/* Actions */}
          <div className="flex gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-56 group">
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl blur opacity-0 group-hover:opacity-20 transition-opacity" />
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  className="w-full border border-slate-200 pl-9 pr-4 py-2 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white shadow-sm" 
                  placeholder="Search models..." 
                  value={searchTerm} 
                  onChange={(e) => setSearchTerm(e.target.value)} 
                />
              </div>
            </div>
            <button 
              onClick={toggleSelectionMode} 
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                isSelectionMode 
                  ? "bg-slate-800 text-white shadow-lg" 
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-sm"
              }`}
            >
              {isSelectionMode ? <X size={14} /> : <CheckSquare size={14} />} 
              {isSelectionMode ? "Cancel" : "Select"}
            </button>
            <button 
              onClick={() => setShowAddForm(!showAddForm)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap shadow-sm ${
                showAddForm 
                  ? "bg-slate-100 text-slate-600" 
                  : "bg-gradient-to-r from-indigo-500 to-indigo-600 text-white hover:from-indigo-600 hover:to-indigo-700 shadow-indigo-500/25"
              }`}
            >
              {showAddForm ? <X size={14} /> : <Plus size={14} />}
              {showAddForm ? "Close" : "Add"}
            </button>
          </div>
        </div>
      </div>

      {/* ✅ Add Model Form - Collapsible */}
      {showAddForm && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden animate-in slide-in-from-top duration-300">
          <div className="bg-gradient-to-r from-indigo-500 to-purple-600 px-5 py-3 flex items-center gap-2">
            <div className="p-1.5 bg-white/20 rounded-lg">
              <Plus size={16} className="text-white" />
            </div>
            <h3 className="text-sm font-bold text-white">Add New Model</h3>
          </div>
          <form onSubmit={handleSubmit} className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Model Name */}
              <div className="md:col-span-3 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Tag size={10} /> Model Name
                </label>
                <input 
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all" 
                  placeholder="e.g. LaserJet Pro"
                  value={newModel.name} 
                  onChange={(e) => setNewModel({ ...newModel, name: e.target.value })} 
                  required 
                />
              </div>
              
              {/* MRP */}
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <span>₹</span> MRP
                </label>
                <input 
                  type="number" 
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all" 
                  placeholder="15000"
                  value={newModel.mrp} 
                  onChange={(e) => setNewModel({ ...newModel, mrp: e.target.value })} 
                />
              </div>
              
              {/* Company */}
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Building2 size={10} /> Company
                </label>
                <select 
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all cursor-pointer" 
                  value={newModel.company} 
                  onChange={(e) => setNewModel({ ...newModel, company: e.target.value })}
                >
                  <option value="HP">HP</option>
                  <option value="Canon">Canon</option>
                  <option value="Epson">Epson</option>
                  <option value="Brother">Brother</option>
                </select>
              </div>
              
              {/* Category */}
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Layers size={10} /> Category
                </label>
                <select 
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all cursor-pointer" 
                  value={newModel.category} 
                  onChange={(e) => setNewModel({ ...newModel, category: e.target.value })}
                >
                  <option>Laser</option>
                  <option>Inkjet</option>
                  <option>Thermal</option>
                  <option>3D Printer</option>
                </select>
              </div>
              
              {/* Description */}
              <div className="md:col-span-3 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Info size={10} /> Description
                </label>
                <input 
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all" 
                  placeholder="Optional details..." 
                  value={newModel.description} 
                  onChange={(e) => setNewModel({ ...newModel, description: e.target.value })} 
                />
              </div>
            </div>
            
            {/* Submit Button */}
            <div className="flex justify-end mt-4 pt-4 border-t border-slate-100">
              <button 
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl mr-2 transition-all"
              >
                Cancel
              </button>
              <button 
                type="submit"
                className="bg-gradient-to-r from-indigo-500 to-indigo-600 text-white px-5 py-2 rounded-xl text-sm font-medium hover:from-indigo-600 hover:to-indigo-700 flex items-center gap-2 shadow-lg shadow-indigo-500/25 transition-all active:scale-95"
              >
                <Sparkles size={14} /> Add Model
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ✅ Stats Bar */}
      <div className="flex gap-3 overflow-x-auto pb-1">
        <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm">
          <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
          <span className="text-xs text-slate-500">Total:</span>
          <span className="text-sm font-bold text-slate-700">{models.length}</span>
        </div>
        <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm">
          <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
          <span className="text-xs text-slate-500">In Stock:</span>
          <span className="text-sm font-bold text-emerald-600">{serials.filter(s => s.status === 'Available').length}</span>
        </div>
        <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm">
          <div className="w-2 h-2 rounded-full bg-amber-500"></div>
          <span className="text-xs text-slate-500">Dispatched:</span>
          <span className="text-sm font-bold text-amber-600">{serials.filter(s => s.status === 'Dispatched').length}</span>
        </div>
      </div>

      {/* ✅ Models Grid - Compact Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredModels.map((m) => {
          const isSelected = selectedIds.includes(m.id);
          const details = getModelDetails(m);
          const companyColor = getCompanyColor(m.company);

          return (
            <div 
              key={m.id} 
              onClick={() => isSelectionMode ? handleSelectOne(m.id) : setViewingModel(m)} 
              className={`group relative bg-white rounded-xl border transition-all duration-300 cursor-pointer overflow-hidden ${
                isSelected 
                  ? 'border-indigo-500 ring-2 ring-indigo-100 shadow-lg' 
                  : 'border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-indigo-200'
              }`}
            >
              {/* Selection Checkbox */}
              {isSelectionMode && (
                <div className="absolute top-3 left-3 z-10">
                  <input 
                    type="checkbox" 
                    checked={isSelected} 
                    onChange={() => handleSelectOne(m.id)} 
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer" 
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              )}
              
              {/* Delete Button */}
              {!isSelectionMode && isAdmin && (
                <button 
                  onClick={(e) => { e.stopPropagation(); handleDelete(m.id); }} 
                  className="absolute top-2 right-2 p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 z-10" 
                  title="Delete Model"
                >
                  <Trash2 size={14} />
                </button>
              )}

              {/* Company Color Bar */}
              <div className={`h-1 bg-gradient-to-r ${companyColor.bg}`}></div>

              {/* Card Content */}
              <div className="p-4">
                {/* Header */}
                <div className={`flex items-start gap-3 mb-3 ${isSelectionMode ? 'pl-6' : ''}`}>
                  <div className={`p-2 bg-gradient-to-br ${companyColor.bg} text-white rounded-lg shadow-md`}>
                    <Box size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-slate-800 text-sm leading-tight truncate" title={m.name}>
                      {m.name}
                    </h3>
                    <p className="text-[11px] font-medium text-slate-400 mt-0.5">{m.company}</p>
                  </div>
                </div>

                {/* Tags */}
                <div className={`flex flex-wrap gap-1.5 mb-3 ${isSelectionMode ? 'pl-6' : ''}`}>
                  <span className={`px-2 py-0.5 text-[9px] rounded-md font-bold border ${companyColor.light}`}>
                    {getCategoryIcon(m.category)} {m.category}
                  </span>
                  {m.mrp > 0 && (
                    <span className="px-2 py-0.5 text-[9px] bg-slate-100 text-slate-600 rounded-md font-bold">
                      MRP ₹{m.mrp.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className={`text-[11px] text-slate-500 mb-3 h-7 line-clamp-2 leading-relaxed ${isSelectionMode ? 'pl-6' : ''}`}>
                  {m.description || <span className="text-slate-300 italic">No description</span>}
                </p>

                {/* Footer Stats */}
                <div className={`flex justify-between items-center pt-3 border-t border-slate-100 ${isSelectionMode ? 'pl-6' : ''}`}>
                  <div className="flex items-center gap-3 text-[10px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <Package size={10} className="text-emerald-500" />
                      {details.stock}
                    </span>
                    <span className="flex items-center gap-1">
                      <Hash size={10} />
                      {details.serials.length}
                    </span>
                  </div>
                  <div className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                    details.stock > 0 
                      ? "bg-emerald-50 text-emerald-600 border border-emerald-100" 
                      : "bg-slate-100 text-slate-400"
                  }`}>
                    {details.stock > 0 ? `${details.stock} In Stock` : 'Out of Stock'}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Empty State */}
        {filteredModels.length === 0 && (
          <div className="col-span-full py-12 text-center bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200">
            <div className="w-16 h-16 mx-auto mb-4 bg-slate-100 rounded-full flex items-center justify-center">
              <Layers size={32} className="text-slate-300" />
            </div>
            <p className="text-sm font-medium text-slate-500">No models found</p>
            <p className="text-xs text-slate-400 mt-1">Try a different search or add a new model</p>
          </div>
        )}
      </div>
      
      {/* ✅ Details Modal - Compact & Modern */}
      {viewingModel && viewDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className={`bg-gradient-to-r ${getCompanyColor(viewingModel.company).bg} p-4 relative overflow-hidden`}>
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="relative flex justify-between items-start">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-white/20 rounded-xl">
                    <Box size={20} className="text-white" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-lg leading-tight">{viewingModel.name}</h3>
                    <p className="text-white/80 text-xs mt-0.5">{viewingModel.company} • {viewingModel.category}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setViewingModel(null)} 
                  className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                >
                  <X size={16} className="text-white" />
                </button>
              </div>
            </div>
            
            {/* Modal Content */}
            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              
              {/* Description */}
              {viewingModel.description && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">Description:</span> {viewingModel.description}
                </div>
              )}

              {/* Key Metrics - Compact Grid */}
              <div className="grid grid-cols-4 gap-2">
                <div className="bg-slate-50 p-2.5 rounded-xl text-center border border-slate-100">
                  <p className="text-[9px] text-slate-400 uppercase font-bold">MRP</p>
                  <p className="text-sm font-bold text-slate-700">₹{viewingModel.mrp?.toLocaleString('en-IN') || 0}</p>
                </div>
                <div className="bg-emerald-50 p-2.5 rounded-xl text-center border border-emerald-100">
                  <p className="text-[9px] text-emerald-500 uppercase font-bold">In Stock</p>
                  <p className="text-sm font-bold text-emerald-700">{viewDetails.stock}</p>
                </div>
                <div className="bg-blue-50 p-2.5 rounded-xl text-center border border-blue-100">
                  <p className="text-[9px] text-blue-500 uppercase font-bold">Latest</p>
                  <p className="text-sm font-bold text-blue-700">₹{viewDetails.latestPrice?.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-purple-50 p-2.5 rounded-xl text-center border border-purple-100">
                  <p className="text-[9px] text-purple-500 uppercase font-bold">Avg</p>
                  <p className="text-sm font-bold text-purple-700">₹{viewDetails.averagePrice?.toLocaleString('en-IN')}</p>
                </div>
              </div>

              {/* Stock Status Bar */}
              <div className="flex gap-2">
                <div className="flex-1 bg-emerald-50 p-2 rounded-lg border border-emerald-100 flex items-center justify-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                  <span className="text-[10px] font-bold text-emerald-700">{viewDetails.stock} Available</span>
                </div>
                <div className="flex-1 bg-amber-50 p-2 rounded-lg border border-amber-100 flex items-center justify-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                  <span className="text-[10px] font-bold text-amber-700">{viewDetails.dispatched} Dispatched</span>
                </div>
                <div className="flex-1 bg-red-50 p-2 rounded-lg border border-red-100 flex items-center justify-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500"></div>
                  <span className="text-[10px] font-bold text-red-700">{viewDetails.damaged} Damaged</span>
                </div>
              </div>
              
              {/* Price History */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <History size={14} className="text-slate-400" />
                  <h4 className="text-xs font-bold text-slate-600">Purchase History</h4>
                  <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">Last 5</span>
                </div>
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-28 overflow-y-auto">
                  {viewDetails.priceHistory.length > 0 ? (
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 sticky top-0">
                        <tr className="border-b border-slate-100">
                          <th className="p-2 text-left text-[10px] font-bold text-slate-400 uppercase">Date</th>
                          <th className="p-2 text-right text-[10px] font-bold text-slate-400 uppercase">Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {viewDetails.priceHistory.slice(0, 5).map((p, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="p-2 text-slate-500">{format(new Date(p.date), 'dd MMM yyyy')}</td>
                            <td className="p-2 text-right font-semibold text-slate-700">₹{p.price.toLocaleString('en-IN')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="p-4 text-center text-xs text-slate-400">No purchase history</p>
                  )}
                </div>
              </div>

              {/* Serial Numbers */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Hash size={14} className="text-slate-400" />
                    <h4 className="text-xs font-bold text-slate-600">Serial Numbers</h4>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    {viewDetails.serials.length} Total
                  </span>
                </div>
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-32 overflow-y-auto">
                  {viewDetails.serials.length > 0 ? (
                    <ul className="divide-y divide-slate-50">
                      {viewDetails.serials.map(s => (
                        <li key={s.id} className="px-3 py-2 flex justify-between items-center hover:bg-slate-50">
                          <span className="font-mono text-xs text-slate-700">{s.value}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            s.status === 'Available' 
                              ? 'bg-emerald-100 text-emerald-700' 
                              : s.status === 'Dispatched'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-red-100 text-red-700'
                          }`}>
                            {s.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="p-4 text-center text-xs text-slate-400">No serials for this model</p>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-slate-50 border-t flex justify-end">
              <button 
                onClick={() => setViewingModel(null)} 
                className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ✅ Floating Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-4 z-50 animate-in slide-in-from-bottom duration-300">
          <span className="font-bold text-xs bg-slate-800 px-3 py-1 rounded-full border border-slate-700">
            {selectedIds.length} Selected
          </span>
          <div className="h-4 w-px bg-slate-700"></div>
          <button 
            onClick={handleBulkDelete} 
            className={`flex items-center gap-1.5 text-xs transition font-medium ${
              isAdmin ? "hover:text-red-400 cursor-pointer" : "text-slate-500 cursor-not-allowed"
            }`} 
            title={isAdmin ? "Delete Selected" : "Admin Only"}
          >
            <Trash2 size={14} /> Delete
          </button>
          <button 
            onClick={() => { setSelectedIds([]); setIsSelectionMode(false); }} 
            className="text-slate-400 hover:text-white transition"
          >
            <X size={16} />
          </button>
        </div>
      )}

    </div>
  );
}