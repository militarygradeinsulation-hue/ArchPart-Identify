import React from 'react';
import { ScanResult } from '../types';
import { Clock, ChevronRight, Trash2 } from 'lucide-react';

interface HistoryViewProps {
  history: ScanResult[];
  onSelect: (item: ScanResult) => void;
  onClear: () => void;
  onBack: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ history, onSelect, onClear, onBack }) => {
  return (
    <div className="flex flex-col h-full bg-slate-900">
      <div className="p-6 pb-2">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">Scan History</h2>
          {history.length > 0 && (
            <button 
              onClick={onClear}
              className="text-xs text-red-400 hover:text-red-300 font-medium px-3 py-1 bg-red-400/10 rounded-full transition-colors"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-3">
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-500">
            <Clock className="w-12 h-12 mb-3 opacity-20" />
            <p>No scans saved yet.</p>
          </div>
        ) : (
          history.map((item) => (
            <div 
              key={item.id}
              onClick={() => onSelect(item)}
              className="bg-slate-800 hover:bg-slate-750 active:bg-slate-700 border border-slate-700 rounded-xl p-3 flex gap-4 cursor-pointer transition-colors group"
            >
              <div className="w-16 h-16 bg-black rounded-lg overflow-hidden flex-shrink-0 border border-slate-600">
                <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0 flex flex-col justify-center">
                <h3 className="text-white font-medium truncate group-hover:text-cyan-400 transition-colors">{item.title}</h3>
                <p className="text-slate-400 text-xs truncate mb-1">{item.category || 'Unknown Category'}</p>
                <p className="text-slate-500 text-[10px]">{new Date(item.timestamp).toLocaleDateString()} • {new Date(item.timestamp).toLocaleTimeString()}</p>
              </div>
              <div className="flex items-center text-slate-500">
                <ChevronRight className="w-5 h-5" />
              </div>
            </div>
          ))
        )}
      </div>
      
      <div className="p-4 border-t border-slate-800">
          <button 
            onClick={onBack}
            className="w-full py-3 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700 transition-colors font-medium"
          >
            Back to Scanner
          </button>
      </div>
    </div>
  );
};
