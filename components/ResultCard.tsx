import React, { useState } from 'react';
import { ScanResult } from '../types';
import { 
  ArrowLeft, 
  Save, 
  Share2, 
  ExternalLink, 
  FileText, 
  Sparkles, 
  Cpu, 
  Loader2, 
  AlertCircle,
  Plus,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { identifyPartAtLocation } from '../services/geminiService';

interface ResultCardProps {
  result: ScanResult;
  onBack: () => void;
  onSave?: (result: ScanResult) => void;
  onAddToQuote?: (result: ScanResult) => void;
  onUpdateResult?: (updatedResult: ScanResult) => void;
}

export const ResultCard: React.FC<ResultCardProps> = ({ 
  result, 
  onBack, 
  onSave, 
  onAddToQuote,
  onUpdateResult
}) => {
  const [selectedPartId, setSelectedPartId] = useState<string>('main');
  const [isAnalyzingCoordinate, setIsAnalyzingCoordinate] = useState(false);
  const [pendingClick, setPendingClick] = useState<{ x: number; y: number } | null>(null);
  const [clickError, setClickError] = useState<string | null>(null);
  const [isImageExpanded, setIsImageExpanded] = useState(false);

  // Find the currently active component data (either main or one of the sub-parts)
  const activePart = selectedPartId === 'main' 
    ? result 
    : (result.subParts || []).find(p => p.id === selectedPartId) || result;

  const handleImageClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (isAnalyzingCoordinate) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1000;
    const y = ((e.clientY - rect.top) / rect.height) * 1000;

    setPendingClick({ x, y });
    setIsAnalyzingCoordinate(true);
    setClickError(null);

    try {
      const subPart = await identifyPartAtLocation(result.imageUrl, x, y);
      
      if (onUpdateResult) {
        const updatedSubParts = [...(result.subParts || []), subPart];
        onUpdateResult({
          ...result,
          subParts: updatedSubParts
        });
      }
      
      // Select the new sub-part
      setSelectedPartId(subPart.id);
    } catch (err: any) {
      console.error(err);
      setClickError("Could not identify a clear part at this location. Try clicking directly on a component.");
      setTimeout(() => setClickError(null), 5000);
    } finally {
      setIsAnalyzingCoordinate(false);
      setPendingClick(null);
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `ArchPart - ${activePart.title}`,
        text: `Check out this identified part: ${activePart.title} (${activePart.category})`,
        url: window.location.href,
      }).catch(console.error);
    } else {
      // Fallback
      navigator.clipboard.writeText(`${activePart.title} - ${activePart.rawText}`);
      alert("Part details copied to clipboard!");
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto pb-8">
      {/* Interactive Image Explorer Header */}
      <div className="relative w-full flex-shrink-0 bg-black flex flex-col justify-center items-center select-none border-b border-line">
        
        {/* Helper Instructions Overlay */}
        <div className="absolute top-4 right-4 z-20 bg-black/75 backdrop-blur-md px-3 py-1.5 rounded-full border border-line text-[10px] font-mono text-amber flex items-center gap-1.5 animate-pulse">
          <Sparkles className="w-3 h-3 text-amber" />
          <span>Tap anywhere to identify sub-components</span>
        </div>

        <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
          <button 
            onClick={onBack}
            className="p-2 bg-black/60 backdrop-blur-md rounded-full text-foreground hover:bg-black/80 transition-colors border border-line"
            title="Go Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button 
            onClick={() => setIsImageExpanded(!isImageExpanded)}
            className="p-2 bg-black/60 backdrop-blur-md rounded-full text-foreground hover:bg-black/80 transition-colors border border-line flex items-center justify-center"
            title={isImageExpanded ? "Collapse View" : "Expand View"}
          >
            {isImageExpanded ? (
              <Minimize2 className="w-5 h-5 text-amber" />
            ) : (
              <Maximize2 className="w-5 h-5 text-amber" />
            )}
          </button>
        </div>

        {/* Outer container centering the letterboxed image */}
        <div className={`w-full transition-all duration-300 ease-in-out flex items-center justify-center relative ${
          isImageExpanded ? 'max-w-4xl h-[550px]' : 'w-full max-w-2xl h-80'
        }`}>
          
          {/* Inner relative container matches the image size perfectly */}
          <div className="relative max-h-full cursor-crosshair group overflow-hidden flex items-center justify-center w-full h-full" onClick={handleImageClick}>
            <img 
              src={result.imageUrl} 
              alt="Scanned Part" 
              className="max-h-full max-w-full w-auto h-auto object-contain block select-none pointer-events-none"
            />
            
            {/* Main Part Bounding Box (Visible when Main Part is selected) */}
            {result.boundingBox && selectedPartId === 'main' && (
              <div 
                className="absolute border-2 border-amber animate-pulse pointer-events-none shadow-[0_0_15px_rgba(232,161,61,0.4)]"
                style={{
                  left: `${result.boundingBox.x / 10}%`,
                  top: `${result.boundingBox.y / 10}%`,
                  width: `${result.boundingBox.width / 10}%`,
                  height: `${result.boundingBox.height / 10}%`
                }}
              >
                <span className="absolute -top-6 left-0 bg-amber text-black text-[9px] font-bold px-1.5 py-0.5 rounded shadow-lg whitespace-nowrap uppercase tracking-wider">
                  {result.title}
                </span>
              </div>
            )}

            {/* Glowing Pulsing Pin and Bounding Box overlays for Identified Sub-Parts */}
            {(result.subParts || []).map((subPart) => {
              const isSelected = selectedPartId === subPart.id;
              const box = subPart.boundingBox || { x: 500, y: 500, width: 100, height: 100 };
              const centerX = box.x + box.width / 2;
              const centerY = box.y + box.height / 2;

              return (
                <React.Fragment key={subPart.id}>
                  {/* Pin Dot */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation(); // Stop click from triggering new scan
                      setSelectedPartId(subPart.id);
                    }}
                    className={`absolute w-6 h-6 -ml-3 -mt-3 rounded-full flex items-center justify-center transition-all z-20 ${
                      isSelected 
                        ? 'bg-amber text-black scale-125 ring-4 ring-amber/40 shadow-lg shadow-amber/50 animate-bounce' 
                        : 'bg-teal text-black hover:scale-115 hover:bg-teal-glow ring-2 ring-black'
                    }`}
                    style={{
                      left: `${centerX / 10}%`,
                      top: `${centerY / 10}%`
                    }}
                    title={subPart.title}
                  >
                    <Sparkles className="w-3 h-3" />
                  </button>

                  {/* Active Subpart Bounding Box Outline */}
                  {isSelected && (
                    <div 
                      className="absolute border-2 border-amber animate-pulse pointer-events-none shadow-[0_0_15px_rgba(232,161,61,0.4)]"
                      style={{
                        left: `${box.x / 10}%`,
                        top: `${box.y / 10}%`,
                        width: `${box.width / 10}%`,
                        height: `${box.height / 10}%`
                      }}
                    >
                      <span className="absolute -top-6 left-0 bg-amber text-black text-[9px] font-bold px-1.5 py-0.5 rounded shadow-lg whitespace-nowrap uppercase tracking-wider">
                        {subPart.title}
                      </span>
                    </div>
                  )}
                </React.Fragment>
              );
            })}

            {/* Loading / Analyzing Pulsing Click Indicator */}
            {pendingClick && (
              <div 
                className="absolute w-12 h-12 -ml-6 -mt-6 border-2 border-dashed border-amber rounded-full animate-spin flex items-center justify-center bg-black/30 backdrop-blur-xs"
                style={{
                  left: `${pendingClick.x / 10}%`,
                  top: `${pendingClick.y / 10}%`
                }}
              >
                <Loader2 className="w-4 h-4 text-amber animate-spin" />
              </div>
            )}
          </div>
        </div>

        {/* Error Notification inside the picture wrapper */}
        {clickError && (
          <div className="absolute bottom-4 left-4 right-4 z-20 bg-red/90 backdrop-blur-md text-white text-xs px-4 py-2.5 rounded-lg border border-red/40 flex items-center gap-2 shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-300">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span className="font-mono">{clickError}</span>
          </div>
        )}

        {/* AI Loading Status Banner */}
        {isAnalyzingCoordinate && (
          <div className="absolute bottom-4 left-4 right-4 z-20 bg-black/85 backdrop-blur-md text-amber text-xs px-4 py-2.5 rounded-lg border border-line flex items-center gap-2 shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-300">
            <Loader2 className="w-4 h-4 animate-spin text-amber" />
            <span className="font-mono tracking-wide">ArchPart AI analyzing component at coordinate...</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 p-6 space-y-6 max-w-2xl mx-auto w-full">
        
        {/* Component Selector Tabs */}
        <div className="space-y-2">
          <h3 className="text-xs uppercase tracking-widest text-dim font-mono flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            Identified Components ({1 + (result.subParts?.length || 0)})
          </h3>
          <div className="flex gap-2 overflow-x-auto pb-2 pt-1 scrollbar-thin">
            {/* Main Component Chip */}
            <button
              onClick={() => setSelectedPartId('main')}
              className={`px-3 py-1.5 rounded-full border text-xs font-mono transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                selectedPartId === 'main'
                  ? 'bg-amber/15 text-amber border-amber shadow-[0_0_10px_rgba(232,161,61,0.15)] font-bold'
                  : 'bg-panel text-dim border-line hover:text-foreground hover:border-dim/40'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              {result.title} (Main)
            </button>

            {/* Sub-components Chips */}
            {(result.subParts || []).map((subPart) => (
              <button
                key={subPart.id}
                onClick={() => setSelectedPartId(subPart.id)}
                className={`px-3 py-1.5 rounded-full border text-xs font-mono transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  selectedPartId === subPart.id
                    ? 'bg-amber/15 text-amber border-amber shadow-[0_0_10px_rgba(232,161,61,0.15)] font-bold'
                    : 'bg-panel text-dim border-line hover:text-foreground hover:border-dim/40'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {subPart.title}
              </button>
            ))}
          </div>
        </div>

        {/* Basic Info of currently selected component */}
        <div className="border-t border-line pt-4">
          <div className="flex items-start justify-between">
            <div>
              <span className="inline-block px-2.5 py-0.5 text-[10px] font-bold font-mono uppercase tracking-wider text-teal bg-teal/10 rounded-full mb-2.5 border border-teal/20">
                {activePart.category || 'Uncategorized'}
              </span>
              <h1 className="font-display text-2xl font-bold text-foreground mb-1 leading-tight">
                {activePart.title}
              </h1>
              {activePart.costEstimate && (
                <div className="inline-block bg-teal/10 text-teal text-xs font-semibold px-2 py-0.5 rounded mb-2 border border-teal/20">
                    Est: {activePart.costEstimate}
                </div>
              )}
              <p className="text-dim text-xs flex items-center gap-1 mt-1 font-mono">
                {activePart.manufacturer ? (
                  <>MANUFACTURER: <span className="text-foreground font-semibold">{activePart.manufacturer}</span></>
                ) : (
                  <span className="italic text-dim">MANUFACTURER UNKNOWN</span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3">
            {onAddToQuote && (
              <button 
                className="bench-btn flex-1 flex items-center justify-center gap-2 py-3 shadow-lg"
                onClick={() => onAddToQuote(activePart)}
              >
                <Plus className="w-5 h-5" />
                <span className="font-mono">ADD TO COST SHEET</span>
              </button>
            )}
            
            <button 
              className="px-4 py-3 bg-panel hover:bg-line text-foreground rounded-md flex items-center justify-center transition-all border border-line active:scale-98"
              onClick={handleShare}
              title="Share or copy part details"
            >
              <Share2 className="w-5 h-5 text-dim" />
            </button>
        </div>

        {/* Specs Section */}
        {activePart.specs && activePart.specs.length > 0 && (
          <div className="bench-card">
            <h3 className="text-xs uppercase tracking-widest text-dim mb-3 font-mono">Technical Specifications</h3>
            <ul className="space-y-2">
              {activePart.specs.map((spec, idx) => (
                <li key={idx} className="flex items-start gap-2 text-foreground text-sm font-mono leading-relaxed">
                  <div className="mt-2 w-1.5 h-1.5 rounded-full bg-amber flex-shrink-0 shadow-[0_0_8px_hsl(35,79%,57%)]" />
                  <span>{spec}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Description */}
        <div className="bench-card">
           <h3 className="text-xs uppercase tracking-widest text-dim mb-2 font-mono">Functional Description</h3>
           <p className="text-foreground text-sm font-mono leading-relaxed whitespace-pre-line">
             {activePart.rawText}
           </p>
        </div>
        
        {/* Uses */}
        {activePart.uses && activePart.uses.length > 0 && (
          <div className="bench-card">
            <h3 className="text-xs uppercase tracking-widest text-dim mb-3 font-mono">Common Applications</h3>
            <div className="flex flex-wrap gap-2">
              {activePart.uses.map((use, idx) => (
                <span key={idx} className="px-3 py-1 bg-line text-foreground text-xs rounded-full border border-line font-mono uppercase tracking-wider">
                  {use}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Sources / Datasheets */}
        {activePart.sources && activePart.sources.length > 0 && (
          <div className="bench-card">
            <h3 className="text-xs uppercase tracking-widest text-dim mb-3 flex items-center gap-2 font-mono">
              <FileText className="w-4 h-4 text-amber" />
              Resources & Datasheets
            </h3>
            <div className="space-y-2">
              {activePart.sources.map((source, idx) => (
                <a 
                  key={idx} 
                  href={source.uri} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3 bg-panel hover:bg-line rounded-md group transition-colors border border-line"
                >
                  <span className="text-sm text-teal font-mono truncate pr-4">{source.title}</span>
                  <ExternalLink className="w-4 h-4 text-dim group-hover:text-foreground flex-shrink-0 transition-colors" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Disclaimer */}
        <div className="pt-2 text-center">
            <p className="text-[10px] text-dim uppercase tracking-wider font-mono">
                AI analysis may contain errors. Verify critical specs with datasheets.
            </p>
        </div>
      </div>
    </div>
  );
};
