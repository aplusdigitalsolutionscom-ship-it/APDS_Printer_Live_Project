import React, { useState, useRef, useMemo, useEffect } from "react";
import { printerService } from "../services/api";
import { 
  ArrowLeft, Package, Truck, ScanLine, Hash, Building2, 
  Trash2, CheckCircle, AlertCircle, Sparkles,
  IndianRupee, ShoppingCart, Layers, Zap, Calculator, Edit3
} from "lucide-react";

export default function NewDispatch({
  models = [],
  serials = [],
  companies = [], // Not needed for model.company, kept for compatibility
  currentUser,
  onRefresh,
  onBack,
}) {
  const [activeTab, setActiveTab] = useState("single"); 
  const [batchList, setBatchList] = useState([]);
  const inputRef = useRef(null);
  const debounceRef = useRef(null);

  // Scanner settings
  const [autoSubmitDelay] = useState(300); // ms delay for barcode scanner

  // ✅ Model-wise pricing state (Clean Approach)
  const [modelPrices, setModelPrices] = useState({});
  
  // Toggle for individual item editing in bulk mode
  const [showIndividualEdit, setShowIndividualEdit] = useState(false);

  const [form, setForm] = useState({
    serialInput: "",
    serialId: "",
    modelName: "",
    companyName: "",
    platform: "",  
    orderId: "",   
    sellingPrice: "",
    landingPrice: 0,
    mrp: 0,
    modelId: null
  });

  const platforms = ["Amazon", "Flipkart", "GeM", "Other"];
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // ✅ 1. Process Serial
  const processSerial = (serialValue) => {
    if (!serialValue || serialValue.trim() === "") return;

    const trimmedValue = serialValue.trim();
    setIsProcessing(true);

    const foundSerial = serials.find(s => s.value.toLowerCase() === trimmedValue.toLowerCase());
    
    if (!foundSerial) { 
      setError(`Serial "${trimmedValue}" not found in inventory.`); 
      setIsProcessing(false);
      return; 
    }
    if (foundSerial.status !== "Available") { 
      setError(`Serial "${trimmedValue}" is already dispatched or unavailable.`); 
      setIsProcessing(false);
      return; 
    }
    if (activeTab === "multiple" && batchList.find(b => b.serialId === foundSerial.id)) { 
      setError("This serial is already added to the list."); 
      setIsProcessing(false);
      return; 
    }

    const model = models.find(m => m.id === foundSerial.modelId);
    
    // ✅ FIX: Get company directly from model string, not ID
    const companyName = model?.company || "Unknown";

    if (activeTab === "multiple") {
      // Auto-initialize price for this model if not set yet
      if (modelPrices[foundSerial.modelId] === undefined) {
        setModelPrices(prev => ({ ...prev, [foundSerial.modelId]: model?.mrp || "" }));
      }
      
      // If individual editing is active, we might want to check if a specific item price was set, 
      // but default to model price for new scans
      
      setBatchList(prev => [...prev, { 
        serialId: foundSerial.id, 
        serialValue: foundSerial.value, 
        modelId: foundSerial.modelId,
        modelName: model?.name || "Unknown", 
        companyName: companyName, // ✅ Fixed
        landingPrice: foundSerial.landingPrice || 0,
        mrp: model?.mrp || 0,
        // Individual override (starts undefined/null so it uses model price)
        individualPrice: null 
      }]);
      
      setSuccessMsg(`✓ Added: ${foundSerial.value}`);
      setForm(prev => ({ ...prev, serialInput: "" }));
      setTimeout(() => setSuccessMsg(""), 2000);
      if (inputRef.current) inputRef.current.focus();
    } else {
      setForm(prev => ({ 
        ...prev, 
        serialId: foundSerial.id,
        modelId: foundSerial.modelId,
        modelName: model?.name || "Unknown", 
        companyName: companyName, // ✅ Fixed
        landingPrice: foundSerial.landingPrice || 0,
        mrp: model?.mrp || 0,
        serialInput: foundSerial.value,
        sellingPrice: prev.sellingPrice || (model?.mrp ? String(model.mrp) : "")
      }));
      setSuccessMsg(`✓ Serial found: ${foundSerial.value}`);
      setTimeout(() => setSuccessMsg(""), 2000);
    }

    setIsProcessing(false);
    setError("");
  };

  // ✅ 2. Handle Scanner Input
  const handleSerialChange = (value) => {
    setForm((prev) => ({ ...prev, serialInput: value }));
    setError("");

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!value || value.trim() === "") {
      if (activeTab === "single") {
        setForm((prev) => ({ 
          ...prev, serialId: "", modelName: "", companyName: "", landingPrice: 0, mrp: 0, modelId: null 
        }));
      }
      return;
    }

    if (autoSubmitDelay > 0) {
      debounceRef.current = setTimeout(() => { processSerial(value); }, autoSubmitDelay);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      clearTimeout(debounceRef.current);
      processSerial(form.serialInput);
    }
  };

  const removeFromBatch = (serialId) => {
    setBatchList(batchList.filter(item => item.serialId !== serialId));
  };

  const updateModelPrice = (modelId, price) => {
    setModelPrices(prev => ({ ...prev, [modelId]: price }));
  };

  // Update individual price for a specific item in the batch
  const updateIndividualPrice = (serialId, price) => {
    setBatchList(prev => prev.map(item => {
      if (item.serialId === serialId) {
        return { ...item, individualPrice: price };
      }
      return item;
    }));
  };

  // ✅ 3. Generate Professional Invoice-style Summary
  const batchSummary = useMemo(() => {
    const summary = {};
    batchList.forEach(item => {
      if (!summary[item.modelId]) {
        summary[item.modelId] = {
          modelId: item.modelId,
          modelName: item.modelName,
          companyName: item.companyName,
          mrp: item.mrp,
          count: 0,
        };
      }
      summary[item.modelId].count++;
    });
    return Object.values(summary);
  }, [batchList]);

  // ✅ Calculate overall total
  const batchTotalValue = useMemo(() => {
    return batchList.reduce((sum, item) => {
      // Use individual price if set, otherwise fallback to model price
      const price = item.individualPrice !== null 
        ? Number(item.individualPrice) 
        : Number(modelPrices[item.modelId] || 0);
      return sum + (price || 0);
    }, 0);
  }, [batchList, modelPrices]);

  // ✅ 4. Handle Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      if (!form.platform || !form.orderId) { 
        setError("Please select Platform and enter Order ID."); 
        return; 
      }

      if (activeTab === "single") {
        if (!form.serialId) { setError("Please scan or enter a valid serial number."); return; }
        if (!form.sellingPrice || Number(form.sellingPrice) <= 0) { setError("Please enter a valid selling price."); return; }
        
        setIsSubmitting(true);
        await printerService.addDispatch({
          serialId: form.serialId,
          firmName: form.platform,   
          customer: form.orderId,    
          address: "N/A",            
          user: currentUser.username,
          sellingPrice: Number(form.sellingPrice)
        });

      } else {
        if (batchList.length === 0) { setError("Please add at least one item to the batch."); return; }

        // Validate prices
        // Check if any item ends up with an invalid price (0 or missing)
        const invalidItems = batchList.filter(item => {
           const finalPrice = item.individualPrice !== null 
             ? Number(item.individualPrice) 
             : Number(modelPrices[item.modelId]);
           return !finalPrice || finalPrice <= 0;
        });

        if (invalidItems.length > 0) {
          setError(`Please set a valid selling price for all items. ${invalidItems.length} items have missing prices.`);
          return;
        }
        
        setIsSubmitting(true);
        const promises = batchList.map((item) => {
          const finalPrice = item.individualPrice !== null 
             ? Number(item.individualPrice) 
             : Number(modelPrices[item.modelId]);
             
          return printerService.addDispatch({
            serialId: item.serialId,
            firmName: form.platform,
            customer: form.orderId,
            address: "N/A",
            user: currentUser.username,
            sellingPrice: finalPrice
          });
        });

        await Promise.all(promises);
      }

      await onRefresh();
      onBack();
    } catch (err) {
      console.error(err);
      setError("Failed to save shipment. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const profit = form.sellingPrice && form.landingPrice ? Number(form.sellingPrice) - form.landingPrice : null;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      
      {/* ✅ Header */}
      <div className="flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition">
            <ArrowLeft size={20} />
          </button>
          <div className="h-8 w-px bg-slate-200"></div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
              <Truck size={18} className="text-indigo-600" /> New Dispatch
            </h1>
            <p className="text-xs text-slate-500 font-medium">Create outgoing shipment</p>
          </div>
        </div>
        <span className="text-xs font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-full">
          {currentUser?.username}
        </span>
      </div>

      {/* ✅ Main Form Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        
        {/* Tabs */}
        <div className="flex bg-slate-50 border-b border-slate-200">
          <button 
            type="button" 
            onClick={() => { setActiveTab("single"); setError(""); setForm({...form, serialInput: "", serialId: "", modelName: "", companyName: ""}); }} 
            className={`flex-1 py-3.5 text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              activeTab === "single" ? "bg-white text-indigo-700 border-b-2 border-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <Package size={16} /> Single Item
          </button>
          <button 
            type="button" 
            onClick={() => { setActiveTab("multiple"); setError(""); setForm({...form, serialInput: "", serialId: "", modelName: "", companyName: ""}); }} 
            className={`flex-1 py-3.5 text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              activeTab === "multiple" ? "bg-white text-indigo-700 border-b-2 border-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <Layers size={16} /> Bulk Shipment
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-8">
          
          {/* ✅ Section 1: Order Details */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <ShoppingCart size={14} /> 1. Order Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 flex items-center gap-1"><Building2 size={12} /> Platform <span className="text-red-500">*</span></label>
                <select 
                  className="w-full border border-slate-300 p-2.5 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none" 
                  value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })} required
                >
                  <option value="">Select Platform...</option>
                  {platforms.map((p) => (<option key={p} value={p}>{p}</option>))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 flex items-center gap-1"><Hash size={12} /> Order ID <span className="text-red-500">*</span></label>
                <input 
                  className="w-full border border-slate-300 p-2.5 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none font-mono" 
                  placeholder="e.g. OD-123456" value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })} required 
                />
              </div>

              {/* Selling Price - Only for Single Tab */}
              {activeTab === "single" && (
                <div className="space-y-1.5 md:col-span-2 bg-slate-50 p-4 rounded-xl border border-slate-200 mt-2">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1 mb-2">
                    <IndianRupee size={14} className="text-emerald-600" /> Unit Selling Price <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-bold">₹</span>
                    <input 
                      type="number" 
                      className="w-full border border-slate-300 p-3 pl-8 rounded-xl text-base font-bold focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition shadow-sm"
                      placeholder="0.00" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} required
                    />
                    {form.mrp > 0 && (
                      <button type="button" onClick={() => setForm({ ...form, sellingPrice: String(form.mrp) })} className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold bg-emerald-100 text-emerald-700 px-3 py-1.5 rounded-lg hover:bg-emerald-200 transition">
                        Use MRP (₹{form.mrp})
                      </button>
                    )}
                  </div>
                  {profit !== null && form.landingPrice > 0 && (
                    <div className="flex justify-between items-center mt-2 px-1 text-xs">
                      <span className="text-slate-500 font-medium">Landing: ₹{form.landingPrice.toLocaleString('en-IN')}</span>
                      <span className={`font-bold px-2 py-0.5 rounded-md ${profit >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                        {profit >= 0 ? 'Profit' : 'Loss'}: ₹{Math.abs(profit).toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ✅ Section 2: Scan Barcodes */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="flex items-center gap-1.5"><ScanLine size={14} /> 2. Scan Inventory</span>
              <span className="flex items-center gap-1 text-[9px] font-medium text-amber-500 bg-amber-50 px-2 py-0.5 rounded-full"><Zap size={10}/> Auto-Scanner Ready</span>
            </h3>
            
            <div className="relative group">
              <div className="absolute inset-0 bg-indigo-500 rounded-xl blur opacity-10 group-hover:opacity-20 transition-opacity"></div>
              <div className="relative flex items-center">
                <div className="absolute left-4 p-2 bg-indigo-100 rounded-lg text-indigo-600">
                  <ScanLine size={18} />
                </div>
                <input 
                  ref={inputRef} 
                  className="w-full border-2 border-slate-200 p-4 pl-16 pr-12 rounded-xl text-lg focus:ring-4 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all font-mono tracking-widest text-slate-700 shadow-sm" 
                  placeholder="Click here & scan barcode..." 
                  value={form.serialInput} 
                  onChange={(e) => handleSerialChange(e.target.value.toUpperCase())}
                  onKeyDown={handleKeyDown}
                  autoFocus 
                />
                {isProcessing && (<span className="absolute right-4 w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></span>)}
              </div>
            </div>

            {error && (<div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-xl flex items-center gap-2 animate-in slide-in-from-top"><AlertCircle size={16} />{error}</div>)}
            {successMsg && (<div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm p-3 rounded-xl flex items-center gap-2 animate-in slide-in-from-top"><CheckCircle size={16} />{successMsg}</div>)}
            
            {/* Single Item Preview */}
            {activeTab === "single" && form.serialId && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex justify-between items-center animate-in fade-in">
                <div>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mb-1">Scanned Item</p>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-lg font-bold text-slate-800">{form.serialInput}</span>
                    <span className="text-xs font-semibold bg-white border border-slate-200 px-2 py-1 rounded-lg text-slate-600">{form.companyName} • {form.modelName}</span>
                  </div>
                </div>
                <div className="h-10 w-10 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600"><CheckCircle size={20} /></div>
              </div>
            )}
          </div>

          {/* ✅ Section 3: Bulk Pricing & Summary (Only in Bulk Mode) */}
          {activeTab === "multiple" && batchList.length > 0 && (
            <div className="space-y-4 animate-in fade-in">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="flex items-center gap-1.5"><Calculator size={14} /> 3. Pricing & Summary</span>
                <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-1 rounded-lg">Total Qty: {batchList.length}</span>
              </h3>

              {/* 🌟 Professional Pricing Table (Aggregated by Model) */}
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase font-bold tracking-wider">
                    <tr>
                      <th className="px-6 py-3">Model</th>
                      <th className="px-4 py-3 text-center">Qty</th>
                      <th className="px-4 py-3">Unit Price <span className="text-red-500">*</span></th>
                      <th className="px-6 py-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {batchSummary.map((group) => {
                      // Model-level price
                      const price = modelPrices[group.modelId] || "";
                      
                      // Calculate row total using model price as base
                      // (If individual edits were made, this needs logic adjustment, but keeping it simple for now)
                      const rowTotal = Number(price) * group.count;
                      
                      return (
                        <tr key={group.modelId} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4">
                            <p className="font-bold text-slate-800 text-sm">{group.modelName}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{group.companyName}</span>
                              {group.mrp > 0 && <span className="text-[10px] text-slate-400">MRP: ₹{group.mrp.toLocaleString('en-IN')}</span>}
                            </div>
                          </td>
                          <td className="px-4 py-4 text-center">
                            <span className="bg-blue-50 text-blue-700 font-bold px-3 py-1.5 rounded-lg text-sm">{group.count}</span>
                          </td>
                          <td className="px-4 py-4">
                            <div className="relative max-w-[160px]">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">₹</span>
                              <input
                                type="number"
                                className={`w-full border p-2.5 pl-8 rounded-lg text-sm font-bold focus:ring-2 outline-none transition ${
                                  price ? 'border-emerald-200 bg-emerald-50 focus:ring-emerald-500 text-emerald-800' : 'border-red-300 bg-red-50 focus:ring-red-500'
                                }`}
                                placeholder="0.00"
                                value={price}
                                onChange={(e) => updateModelPrice(group.modelId, e.target.value)}
                              />
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className="font-extrabold text-slate-700 text-base">₹{rowTotal.toLocaleString('en-IN')}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  
                  {/* Footer Total */}
                  <tfoot className="bg-slate-900 text-white">
                    <tr>
                      <td colSpan="3" className="px-6 py-4 text-right text-xs font-bold uppercase tracking-wider opacity-80">
                        Total Payable Amount
                      </td>
                      <td className="px-6 py-4 text-right text-xl font-extrabold text-emerald-400">
                        ₹{batchTotalValue.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Toggle for Individual Edits */}
              <div className="flex justify-center">
                <button 
                  type="button" 
                  onClick={() => setShowIndividualEdit(!showIndividualEdit)}
                  className="text-xs text-indigo-600 font-bold hover:text-indigo-800 flex items-center gap-1.5 transition-colors mt-2"
                >
                  <Edit3 size={12} />
                  {showIndividualEdit ? "Hide Individual Items" : "Edit Individual Items (Advanced)"}
                </button>
              </div>

              {/* Individual Item List (Hidden by default) */}
              {showIndividualEdit && (
                <div className="mt-4 bg-slate-50 border border-slate-200 rounded-xl p-4 animate-in slide-in-from-top">
                  <p className="text-xs font-bold text-slate-500 mb-3 px-1">Individual Item Pricing Override</p>
                  <div className="grid gap-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                    {batchList.slice().reverse().map((item) => {
                      const currentPrice = item.individualPrice !== null ? item.individualPrice : modelPrices[item.modelId] || "";
                      return (
                        <div key={item.serialId} className="bg-white border border-slate-200 rounded-lg p-3 flex items-center justify-between shadow-sm">
                          <div>
                            <p className="font-mono text-xs font-bold text-slate-700">{item.serialValue}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">{item.modelName}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="relative w-24">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs">₹</span>
                              <input
                                type="number"
                                className="w-full border border-slate-200 p-1.5 pl-5 rounded text-xs font-bold focus:ring-1 focus:ring-indigo-500 outline-none"
                                value={currentPrice}
                                placeholder="Override"
                                onChange={(e) => updateIndividualPrice(item.serialId, e.target.value)}
                              />
                            </div>
                            <button type="button" onClick={() => removeFromBatch(item.serialId)} className="text-slate-300 hover:text-red-500 p-1.5 transition">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ✅ Submit Button */}
          <div className="pt-4 border-t border-slate-100 sticky bottom-0 bg-white pb-2">
            <button 
              type="submit" 
              disabled={isSubmitting || (activeTab === "single" && !form.serialId) || (activeTab === "multiple" && batchList.length === 0)}
              className={`w-full py-4 rounded-xl text-base font-extrabold flex items-center justify-center gap-2 transition-all shadow-xl ${
                isSubmitting || (activeTab === "single" && !form.serialId) || (activeTab === "multiple" && batchList.length === 0)
                  ? "bg-slate-100 text-slate-400 cursor-not-allowed shadow-none border border-slate-200"
                  : "bg-indigo-600 text-white hover:bg-indigo-700 hover:-translate-y-0.5 shadow-indigo-600/30"
              }`}
            >
              {isSubmitting ? (
                <><span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span> Processing Order...</>
              ) : (
                <>
                  <Sparkles size={18} />
                  {activeTab === "single" 
                    ? `Confirm Shipment ${form.sellingPrice ? `(₹${Number(form.sellingPrice).toLocaleString('en-IN')})` : ''}`
                    : `Confirm Bulk Order • ₹${batchTotalValue.toLocaleString('en-IN')}`
                  }
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}