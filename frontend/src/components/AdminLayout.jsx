import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Printer, Barcode, Truck, Loader2, RotateCcw, AlertOctagon, FileText
} from 'lucide-react';

import Dashboard from './Dashboard';
import Models from './Models';
import Serials from './Serials';
import Dispatch from './Dispatch';
import NewDispatch from './NewDispatch';
import Returns from './Returns';
import Damaged from './Damaged';
import Reports from './Reports'; // ✅ Import Reports
import { printerService } from '../services/api';

export default function AdminLayout() {
  const [activeTab, setActiveTab] = useState('dashboard');
  
  const [models, setModels] = useState([]);
  const [serials, setSerials] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [returns, setReturns] = useState([]); 

  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  
  const [notification, setNotification] = useState(null);

  const navigate = useNavigate();

  const isAdmin = currentUser?.role?.toLowerCase() === 'admin';

  const showNotification = (message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const refreshData = async () => {
    try {
      const [m, s, d, r] = await Promise.all([
        printerService.getModels(),
        printerService.getSerials(),
        printerService.getDispatches(true),
        printerService.getReturns()
      ]);
      setModels(m);
      setSerials(s);
      setDispatches(d);
      setReturns(r); 
    } catch (err) {
      console.error("Error refreshing data:", err);
      showNotification("Failed to refresh data ❌", "error");
    }
  };

  const handleUpdateDispatch = async (ids, updatedData) => {
    try {
      await printerService.updateDispatch(ids, updatedData);
      await refreshData();
      showNotification("Updated Successfully! ✅", "success");
    } catch (error) {
      console.error(error);
      showNotification("Failed to update ❌", "error");
    }
  };

  const handleDeleteDispatch = async (ids, reason) => {
    try {
      const result = await printerService.deleteDispatch(
        ids, 
        reason, 
        currentUser?.username || 'Unknown'
      );
      await refreshData();
      
      const successCount = result.results?.success?.length || ids.length;
      const failedCount = result.results?.failed?.length || 0;
      
      if (failedCount > 0) {
        showNotification(`Cancelled ${successCount} items. ${failedCount} failed.`, "warning");
      } else {
        showNotification(`✅ Cancelled ${successCount} dispatch(es).`, "success");
      }
    } catch (error) {
      console.error(error);
      showNotification("Failed to cancel ❌", "error");
    }
  };

  const handleRestoreDispatch = async (ids) => {
    try {
      const result = await printerService.restoreDispatch(ids);
      await refreshData();
      
      const successCount = result.results?.success?.length || ids.length;
      if (result.results?.failed?.length > 0) {
        showNotification(`Restored ${successCount}. Some failed.`, "warning");
      } else {
        showNotification(`✅ Restored ${successCount} dispatch(es)!`, "success");
      }
    } catch (error) {
      console.error(error);
      showNotification("Failed to restore ❌", "error");
    }
  };

  const handlePermanentDelete = async (ids) => {
    if (!isAdmin) {
      showNotification("🚫 Admin access required", "error");
      return;
    }
    if (!window.confirm("⚠️ PERMANENT DELETE: This cannot be undone. Continue?")) return;

    try {
      await printerService.permanentDeleteDispatch(ids);
      await refreshData();
      showNotification("🗑️ Permanently deleted", "success");
    } catch (error) {
      console.error(error);
      showNotification("Failed to delete ❌", "error");
    }
  };

  useEffect(() => {
    const userStr = localStorage.getItem('pt_user');
    if (!userStr) {
      navigate('/login');
      return;
    }
    setCurrentUser(JSON.parse(userStr));

    const init = async () => {
      await refreshData();
      setIsLoading(false);
    };
    init();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('pt_user');
    navigate('/login');
  };

  // ✅ Added Reports to Navigation
  const navItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'models', icon: Printer, label: 'Models' },
    { id: 'serials', icon: Barcode, label: 'Serials' },
    { id: 'dispatch', icon: Truck, label: 'Dispatch' },
    { id: 'returns', icon: RotateCcw, label: 'Returns' },
    { id: 'damaged', icon: AlertOctagon, label: 'Damaged' },
    // Only show reports if admin (optional, remove check to show for all)
    ...(isAdmin ? [{ id: 'reports', icon: FileText, label: 'Reports' }] : [])
  ];

  const cancelledCount = dispatches.filter(d => d.isDeleted).length;

  if (!currentUser) return null;

  return (
    <div className="flex h-screen bg-slate-50 relative">
      
      {notification && (
        <div className={`fixed top-5 right-5 px-4 py-3 rounded-lg shadow-lg text-sm font-medium z-50 
          transition-all transform animate-in slide-in-from-right duration-300
          ${notification.type === 'success' ? 'bg-green-100 text-green-800 border-green-200' : 
            notification.type === 'warning' ? 'bg-amber-100 text-amber-800 border-amber-200' : 
            'bg-red-100 text-red-800 border-red-200'}`}
        >
          {notification.message}
        </div>
      )}

      <aside className="w-60 bg-white border-r flex flex-col hidden md:flex print:hidden">
        <div className="p-4 font-bold text-indigo-600 text-lg flex items-center gap-2">
          PrintTrack
        </div>
        <div className="px-4 py-2 text-xs text-slate-400 uppercase">Menu</div>
        <nav className="flex-1 px-2 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const isDamagedTab = item.id === 'damaged';
            const isActive = activeTab === item.id;
            const showBadge = item.id === 'dispatch' && cancelledCount > 0;

            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors relative ${
                  isActive
                    ? (isDamagedTab ? 'bg-red-50 text-red-600' : 'bg-indigo-50 text-indigo-600')
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon size={18} /> 
                {item.label}
                {showBadge && (
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                    {cancelledCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        
        <div className="p-4 border-t border-slate-100">
          <div className='flex items-center gap-3 mb-3'>
            <div className='w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold'>
              {currentUser.username[0].toUpperCase()}
            </div>
            <div className='text-sm'>
              <p className='font-semibold text-slate-700'>{currentUser.username}</p>
              <p className={`text-xs ${isAdmin ? 'text-indigo-500 font-medium' : 'text-slate-400'}`}>
                {currentUser.role || 'User'}
                {isAdmin && ' ⭐'}
              </p>
            </div>
          </div>
          <button onClick={handleLogout} className="w-full text-center text-red-600 text-xs hover:bg-red-50 py-2 rounded transition">
            Sign Out
          </button>
        </div>
      </aside>

      <div className="md:hidden fixed top-0 left-0 right-0 bg-white border-b z-40 px-4 py-3 flex justify-between items-center print:hidden">
        <span className="font-bold text-indigo-600">PrintTrack</span>
        <div className="flex gap-2">
          {navItems.slice(0, 4).map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`p-2 rounded ${activeTab === item.id ? 'bg-indigo-100 text-indigo-600' : 'text-slate-500'}`}
              >
                <Icon size={18} />
              </button>
            );
          })}
        </div>
      </div>

      <main className="flex-1 p-4 md:p-6 overflow-auto md:mt-0 mt-14 print:p-0 print:m-0 print:overflow-visible">
        {isLoading ? (
          <div className="flex justify-center items-center h-full">
            <Loader2 className="animate-spin text-indigo-600" size={32} />
          </div>
        ) : (
          <div className="max-w-6xl mx-auto print:max-w-none">
            
            {activeTab === 'dashboard' && (
              <Dashboard 
                models={models} 
                serials={serials} 
                dispatches={dispatches} 
                returns={returns} 
                onNavigate={setActiveTab} 
                isAdmin={isAdmin} 
              />
            )}
            
            {activeTab === 'models' && (
              <Models models={models} serials={serials} onRefresh={refreshData} isAdmin={isAdmin} />
            )}
            
            {activeTab === 'serials' && (
              <Serials models={models} serials={serials} onRefresh={refreshData} isAdmin={isAdmin} />
            )}
            
            {activeTab === 'dispatch' && (
              <Dispatch 
                models={models} 
                serials={serials} 
                companies={[]} 
                dispatches={dispatches} 
                currentUser={currentUser}
                onNew={() => setActiveTab('newDispatch')} 
                onUpdate={handleUpdateDispatch} 
                onDelete={handleDeleteDispatch}
                onRestore={handleRestoreDispatch}
                onPermanentDelete={handlePermanentDelete}
                isAdmin={isAdmin} 
              />
            )}
            
            {activeTab === 'newDispatch' && (
              <NewDispatch 
                models={models} 
                serials={serials} 
                companies={[]} 
                currentUser={currentUser} 
                onRefresh={refreshData} 
                onBack={() => setActiveTab('dispatch')} 
              />
            )}
            
            {activeTab === 'returns' && <Returns onRefresh={refreshData} isAdmin={isAdmin} />}
            
            {activeTab === 'damaged' && <Damaged returns={returns} isAdmin={isAdmin} onRefresh={refreshData} />}
            
            {/* ✅ Added Reports Tab */}
            {activeTab === 'reports' && isAdmin && <Reports />}
            
          </div>
        )}
      </main>
    </div>
  );
}