import React, { useState, useEffect } from 'react';
import { Camera, Upload, History, Cpu, Image as ImageIcon, FileText } from 'lucide-react';
import { CameraView } from './components/CameraView';
import { ResultCard } from './components/ResultCard';
import { HistoryView } from './components/HistoryView';
import { CostSheetView } from './components/CostSheetView';
import { CircuitField } from './components/CircuitField';
import { identifyPart } from './services/geminiService';
import { AppView, ScanResult } from './types';

export default function App() {
  const [view, setView] = useState<AppView>(AppView.HOME);
  const [currentResult, setCurrentResult] = useState<ScanResult | null>(null);
  const [history, setHistory] = useState<ScanResult[]>([]);
  const [costSheetItems, setCostSheetItems] = useState<ScanResult[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("Initializing...");

  const addToCostSheet = (item: ScanResult) => {
      setCostSheetItems(prev => [...prev, item]);
      alert("Added to Cost Sheet!");
  };

  // Load history & cost sheet from local storage on mount
  useEffect(() => {
    const savedHistory = localStorage.getItem('partscanner_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to load history", e);
      }
    }

    const savedCostSheet = localStorage.getItem('partscanner_cost_sheet');
    if (savedCostSheet) {
      try {
        setCostSheetItems(JSON.parse(savedCostSheet));
      } catch (e) {
        console.error("Failed to load cost sheet items", e);
      }
    }
  }, []);

  // Save history when updated
  useEffect(() => {
    localStorage.setItem('partscanner_history', JSON.stringify(history));
  }, [history]);

  // Save cost sheet items when updated
  useEffect(() => {
    localStorage.setItem('partscanner_cost_sheet', JSON.stringify(costSheetItems));
  }, [costSheetItems]);

  const handleCapture = async (imageData: string) => {
    // If we were in camera view, close it first visually by showing loading
    setIsAnalyzing(true);
    setLoadingMessage("Identifying component...");
    
    try {
      const result = await identifyPart(imageData);
      setCurrentResult(result);
      setView(AppView.RESULT);
      
      // Auto-save to history logic could go here, but we let user decide or save on view
      // For now, let's just keep it in memory as currentResult until saved explicitly
      // OR explicitly save it to history immediately (optional design choice).
      // Let's add it to history immediately for better UX so they don't lose it.
      setHistory(prev => {
        const newHistory = [result, ...prev];
        return newHistory.slice(0, 50); // Keep last 50
      });
      
    } catch (error) {
      console.error(error);
      alert("Analysis failed. Please try again.");
      setView(AppView.HOME);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Show loading immediately
      setIsAnalyzing(true);
      setLoadingMessage("Processing image...");
      
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        handleCapture(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleHistorySelect = (item: ScanResult) => {
    setCurrentResult(item);
    setView(AppView.RESULT);
  };

  const handleUpdateResult = (updated: ScanResult) => {
    setCurrentResult(updated);
    setHistory(prev => prev.map(item => item.id === updated.id ? updated : item));
  };

  const renderContent = () => {
    if (isAnalyzing) {
      return (
        <div className="flex flex-col items-center justify-center h-full space-y-6 px-8 text-center animate-in fade-in duration-300">
          <div className="relative">
            <div className="w-24 h-24 border-4 border-card rounded-full animate-spin border-t-amber"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Cpu className="w-10 h-10 text-amber animate-pulse" />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground mb-2">{loadingMessage}</h2>
            <p className="text-dim text-sm">Querying Gemini Vision Model...</p>
          </div>
        </div>
      );
    }

    switch (view) {
      case AppView.CAMERA:
        return <CameraView onCapture={handleCapture} onClose={() => setView(AppView.HOME)} />;
      
      case AppView.RESULT:
        return currentResult ? (
          <ResultCard 
            result={currentResult} 
            onBack={() => setView(AppView.HOME)} 
            onSave={() => {
               alert("Scan is saved in history.");
            }}
            onAddToQuote={addToCostSheet}
            onUpdateResult={handleUpdateResult}
          />
        ) : (
           <div className="flex items-center justify-center h-full text-foreground">No result found</div>
        );

      case AppView.HISTORY:
        return (
          <HistoryView 
            history={history} 
            onSelect={handleHistorySelect} 
            onClear={() => setHistory([])}
            onBack={() => setView(AppView.HOME)}
          />
        );

      case AppView.COST_SHEET:
        return (
          <CostSheetView 
            items={costSheetItems} 
            onBack={() => setView(AppView.HOME)}
            onUpdateItems={setCostSheetItems}
          />
        );

      case AppView.HOME:
      default:
        return (
          <div className="flex flex-col h-full overflow-hidden relative">
            <div className="flex-1 flex flex-col p-6 z-10 relative">
               {/* Header */}
               <div className="flex justify-between items-center py-4">
                 <div className="flex items-center gap-2">
                   <div className="w-8 h-8 bg-amber rounded-lg flex items-center justify-center shadow-lg">
                     <Cpu className="w-5 h-5 text-black" />
                   </div>
                   <span className="font-display font-bold text-xl tracking-tight text-foreground">ArchPart</span>
                 </div>
                 <div className="flex gap-2">
                   <button 
                     onClick={() => setView(AppView.COST_SHEET)}
                     className="p-2 bg-panel hover:bg-line rounded-full transition-colors border border-line"
                   >
                     <FileText className="w-5 h-5 text-dim" />
                   </button>
                   <button 
                     onClick={() => setView(AppView.HISTORY)}
                     className="p-2 bg-panel hover:bg-line rounded-full transition-colors border border-line"
                   >
                     <History className="w-5 h-5 text-dim" />
                   </button>
                 </div>
               </div>

               {/* Hero */}
               <div className="mt-12 mb-auto">
                 <h1 className="font-display text-4xl leading-tight mb-4">
                   Identify <br/>
                   <span className="font-bold gold-text">
                     Components
                   </span>
                 </h1>
                 <p className="font-mono text-dim text-sm leading-relaxed max-w-xs">
                   Instant AI analysis for electronics, mechanical parts, and tools. Get specs, datasheets, and usage info in seconds.
                 </p>
               </div>

               {/* Action Area */}
               <div className="space-y-4 mb-8">
                 <button
                   onClick={() => setView(AppView.CAMERA)}
                   className="w-full bench-btn flex items-center justify-center gap-3"
                 >
                   <Camera className="w-6 h-6 text-black" />
                   <span className="font-bold text-lg">Scan with Camera</span>
                 </button>

                 <div className="relative group">
                   <input
                     type="file"
                     accept="image/*"
                     onChange={handleFileUpload}
                     className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                   />
                   <button className="w-full py-4 bg-panel hover:bg-line border border-line rounded-md flex items-center justify-center gap-3 transition-colors">
                     <ImageIcon className="w-5 h-5 text-dim" />
                     <span className="font-medium text-foreground">Upload from Gallery</span>
                   </button>
                 </div>
               </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="h-screen w-full antialiased overflow-hidden">
      <div className="depth-bg" />
      <CircuitField />
      {renderContent()}
    </div>
  );
}
