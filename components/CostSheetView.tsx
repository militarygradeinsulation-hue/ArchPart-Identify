import React, { useState, useEffect } from 'react';
import { ScanResult } from '../types';
import { 
  FileText, 
  X, 
  Plus, 
  Minus, 
  Trash2, 
  Sliders, 
  DollarSign, 
  Percent, 
  Copy, 
  Check, 
  Printer, 
  Wrench, 
  RefreshCw,
  TrendingUp,
  Package
} from 'lucide-react';

interface CostSheetViewProps {
  items: ScanResult[];
  onBack: () => void;
  onUpdateItems?: (items: ScanResult[]) => void;
}

// Utility to parse numeric price from cost estimate string
const parsePriceEstimate = (estimate?: string): number => {
  if (!estimate) return 0;
  // Strip out text and match decimal/numeric figures
  const matches = estimate.match(/[\d.]+/g);
  if (!matches || matches.length === 0) return 0;

  // If we have a range (e.g., "$1.50 - $3.00"), take the average
  if (matches.length >= 2) {
    const val1 = parseFloat(matches[0]);
    const val2 = parseFloat(matches[1]);
    if (!isNaN(val1) && !isNaN(val2)) {
      return parseFloat(((val1 + val2) / 2).toFixed(2));
    }
  }

  const val = parseFloat(matches[0]);
  return isNaN(val) ? 0 : val;
};

export const CostSheetView: React.FC<CostSheetViewProps> = ({ 
  items, 
  onBack,
  onUpdateItems 
}) => {
  // We keep a local state of items augmented with editable details (price, qty, title)
  const [quoteItems, setQuoteItems] = useState<Array<{
    id: string;
    scanId?: string;
    title: string;
    basePrice: number;
    quantity: number;
    imageUrl?: string;
    category?: string;
  }>>([]);

  const [markupPercent, setMarkupPercent] = useState<number>(20); // default 20% add-on markup
  const [copied, setCopied] = useState(false);
  const [customItemName, setCustomItemName] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('');
  const [customItemCategory, setCustomItemCategory] = useState('Electronics');

  // Load and map the scan items when the view is mounted or items change
  useEffect(() => {
    // Merge existing local items with new props, preserving custom quantities and edited prices
    const mapped = items.map(item => {
      const existing = quoteItems.find(q => q.scanId === item.id);
      if (existing) return existing;

      return {
        id: item.id,
        scanId: item.id,
        title: item.title || "Unidentified Part",
        basePrice: parsePriceEstimate(item.costEstimate),
        quantity: 1,
        imageUrl: item.imageUrl,
        category: item.category || 'General'
      };
    });

    // Keep any custom manual entries that weren't from a scan
    const customEntries = quoteItems.filter(q => !q.scanId);
    
    setQuoteItems([...mapped, ...customEntries]);
  }, [items]);

  // Synchronize deletions back to parent App if callback exists
  const syncBackToParent = (updatedList: typeof quoteItems) => {
    if (onUpdateItems) {
      // Find scan results that are still in our quote
      const scanIdsRemaining = updatedList
        .filter(q => q.scanId)
        .map(q => q.scanId!);
      const originalScansRemaining = items.filter(item => scanIdsRemaining.includes(item.id));
      onUpdateItems(originalScansRemaining);
    }
  };

  const updateItemQty = (id: string, delta: number) => {
    const updated = quoteItems.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    });
    setQuoteItems(updated);
  };

  const updateItemPrice = (id: string, newPrice: number) => {
    const updated = quoteItems.map(item => {
      if (item.id === id) {
        return { ...item, basePrice: Math.max(0, newPrice) };
      }
      return item;
    });
    setQuoteItems(updated);
  };

  const updateItemTitle = (id: string, newTitle: string) => {
    const updated = quoteItems.map(item => {
      if (item.id === id) {
        return { ...item, title: newTitle };
      }
      return item;
    });
    setQuoteItems(updated);
  };

  const removeItem = (id: string) => {
    const updated = quoteItems.filter(item => item.id !== id);
    setQuoteItems(updated);
    syncBackToParent(updated);
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customItemName.trim()) return;

    const price = parseFloat(customItemPrice) || 0;
    const newItem = {
      id: 'custom_' + Date.now(),
      title: customItemName,
      basePrice: price,
      quantity: 1,
      category: customItemCategory
    };

    const updated = [...quoteItems, newItem];
    setQuoteItems(updated);
    
    // Reset inputs
    setCustomItemName('');
    setCustomItemPrice('');
  };

  // Calculations
  const partsSubtotal = quoteItems.reduce((acc, item) => acc + (item.basePrice * item.quantity), 0);
  const markupAmount = (partsSubtotal * markupPercent) / 100;
  const grandTotal = partsSubtotal + markupAmount;

  // Format Quote details as raw text for clipboard copy
  const getQuoteText = () => {
    const dateStr = new Date().toLocaleDateString();
    let text = `========================================\n`;
    text += `         ARCHPART BENCH QUOTATION       \n`;
    text += `         Date: ${dateStr}               \n`;
    text += `========================================\n\n`;
    
    quoteItems.forEach((item, index) => {
      const lineTotal = item.basePrice * item.quantity;
      text += `${index + 1}. ${item.title.toUpperCase()}\n`;
      text += `   Category: ${item.category || 'N/A'}\n`;
      text += `   Qty: ${item.quantity}  x  $${item.basePrice.toFixed(2)}  =  $${lineTotal.toFixed(2)}\n\n`;
    });

    text += `----------------------------------------\n`;
    text += `Parts Subtotal:       $${partsSubtotal.toFixed(2)}\n`;
    text += `Adjustment Add-on (${markupPercent}%): $${markupAmount.toFixed(2)}\n`;
    text += `----------------------------------------\n`;
    text += `GRAND TOTAL:          $${grandTotal.toFixed(2)}\n`;
    text += `========================================\n`;
    text += `AI generated diagnostic sheet. All prices estimate.`;
    return text;
  };

  const handleCopyQuote = () => {
    navigator.clipboard.writeText(getQuoteText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto pb-12 print:bg-white print:text-black">
      {/* Header */}
      <div className="flex items-center justify-between p-6 border-b border-line flex-shrink-0 print:hidden">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-amber rounded-lg flex items-center justify-center shadow-lg">
            <FileText className="w-5 h-5 text-black" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-foreground">Interactive Quoting Bench</h2>
            <p className="text-[10px] font-mono text-dim uppercase">Configure prices, quantities, and markups</p>
          </div>
        </div>
        <button 
          onClick={onBack} 
          className="p-2 bg-panel hover:bg-line rounded-full border border-line transition-all text-dim hover:text-foreground cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="max-w-6xl mx-auto w-full p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Bill of Materials & Manual Adding */}
        <div className="lg:col-span-7 space-y-6 print:col-span-12">
          
          {/* Bill of Materials list */}
          <div className="bench-card space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-widest text-dim flex items-center justify-between">
              <span>Bill of Materials ({quoteItems.length} lines)</span>
              <span className="text-amber font-bold">{quoteItems.reduce((acc, i) => acc + i.quantity, 0)} Items</span>
            </h3>

            {quoteItems.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <Package className="w-12 h-12 text-dim mx-auto animate-pulse" />
                <p className="text-sm font-mono text-dim">No parts loaded on the bench yet.</p>
                <p className="text-xs font-mono text-dim/60">Scan some components or use the custom builder below to populate your quote.</p>
              </div>
            ) : (
              <div className="divide-y divide-line space-y-4 pt-2">
                {quoteItems.map((item) => {
                  const lineTotal = item.basePrice * item.quantity;
                  return (
                    <div key={item.id} className="flex flex-col sm:flex-row gap-4 pt-4 first:pt-0 group relative">
                      
                      {/* Image Thumbnail or category icon */}
                      {item.imageUrl ? (
                        <div className="w-16 h-16 rounded border border-line bg-black flex-shrink-0 overflow-hidden self-start">
                          <img src={item.imageUrl} alt={item.title} className="w-full h-full object-contain" />
                        </div>
                      ) : (
                        <div className="w-16 h-16 rounded border border-dashed border-line bg-panel flex items-center justify-center text-dim flex-shrink-0 self-start">
                          <Wrench className="w-6 h-6" />
                        </div>
                      )}

                      {/* Details & In-line inputs */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex justify-between items-start gap-2">
                          <input 
                            type="text" 
                            value={item.title}
                            onChange={(e) => updateItemTitle(item.id, e.target.value)}
                            className="bg-transparent border-b border-transparent hover:border-line focus:border-amber focus:outline-none text-sm font-bold font-mono text-foreground w-full truncate pb-0.5"
                          />
                          <button 
                            onClick={() => removeItem(item.id)}
                            className="text-dim hover:text-red p-1 rounded hover:bg-panel transition-all flex-shrink-0 cursor-pointer print:hidden"
                            title="Delete Line"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-y-2 gap-x-4">
                          <span className="text-[9px] font-mono bg-line text-dim px-2 py-0.5 rounded uppercase tracking-wider">
                            {item.category || 'General'}
                          </span>

                          {/* Unit Price input */}
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-mono text-dim">UNIT:</span>
                            <div className="relative flex items-center">
                              <DollarSign className="w-3.5 h-3.5 text-dim absolute left-1.5" />
                              <input 
                                type="number" 
                                step="0.01"
                                min="0"
                                value={item.basePrice === 0 ? "" : item.basePrice}
                                placeholder="0.00"
                                onChange={(e) => updateItemPrice(item.id, parseFloat(e.target.value) || 0)}
                                className="bg-panel border border-line rounded px-2 pl-5 py-1 text-xs font-mono text-foreground focus:outline-none focus:border-amber w-20 text-right"
                              />
                            </div>
                          </div>

                          {/* Qty incrementer */}
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-mono text-dim">QTY:</span>
                            <div className="flex items-center bg-panel border border-line rounded">
                              <button 
                                onClick={() => updateItemQty(item.id, -1)}
                                className="p-1 text-dim hover:text-foreground cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2 text-xs font-mono text-foreground min-w-6 text-center">{item.quantity}</span>
                              <button 
                                onClick={() => updateItemQty(item.id, 1)}
                                className="p-1 text-dim hover:text-foreground cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Line Subtotal */}
                      <div className="flex flex-row sm:flex-col items-baseline sm:items-end justify-between sm:justify-start flex-shrink-0 border-t border-dashed border-line sm:border-0 pt-2 sm:pt-0 font-mono">
                        <span className="text-[10px] text-dim block sm:hidden uppercase">Total</span>
                        <span className="text-sm font-bold text-foreground font-mono">
                          ${lineTotal.toFixed(2)}
                        </span>
                      </div>

                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Manual Item Adder */}
          <div className="bench-card print:hidden">
            <h3 className="text-xs font-mono uppercase tracking-widest text-dim mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber" />
              Add Custom Line Item or Service Fee
            </h3>
            <form onSubmit={handleAddCustomItem} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5 space-y-1">
                <label className="text-[10px] font-mono text-dim uppercase">Item or Service Name</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. PCB Re-soldering Labor, Solder Wire" 
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                  className="w-full bg-panel border border-line rounded px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:border-amber"
                />
              </div>

              <div className="md:col-span-3 space-y-1">
                <label className="text-[10px] font-mono text-dim uppercase">Unit Price (USD)</label>
                <div className="relative">
                  <DollarSign className="w-3.5 h-3.5 text-dim absolute left-2.5 top-2.5" />
                  <input 
                    type="number" 
                    step="0.01"
                    min="0"
                    placeholder="0.00" 
                    value={customItemPrice}
                    onChange={(e) => setCustomItemPrice(e.target.value)}
                    className="w-full bg-panel border border-line rounded pl-7 pr-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:border-amber text-right"
                  />
                </div>
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="text-[10px] font-mono text-dim uppercase">Category</label>
                <select 
                  value={customItemCategory}
                  onChange={(e) => setCustomItemCategory(e.target.value)}
                  className="w-full bg-panel border border-line rounded px-2 py-2 text-[11px] font-mono text-foreground focus:outline-none focus:border-amber"
                >
                  <option value="Electronics">Elec</option>
                  <option value="Labor">Labor</option>
                  <option value="Tools">Tools</option>
                  <option value="Mechanical">Mech</option>
                </select>
              </div>

              <button 
                type="submit" 
                className="md:col-span-2 bench-btn py-2 px-3 flex items-center justify-center gap-1 w-full text-xs"
              >
                <Plus className="w-3.5 h-3.5 text-black" />
                <span>ADD</span>
              </button>
            </form>
          </div>

        </div>

        {/* Right Column: Pricing Engine, Live Percentage Multipliers & Sharing */}
        <div className="lg:col-span-5 space-y-6 print:col-span-12">
          
          {/* PRICING & PERCENTAGE SCROLL MULTIPLIER */}
          <div className="bench-card space-y-6">
            <div className="border-b border-line pb-4">
              <h3 className="text-xs font-mono uppercase tracking-widest text-dim flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber animate-pulse" />
                Interactive Pricing Adjustments
              </h3>
            </div>

            {/* Slider with Scroll Addon Percentage */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-mono text-dim uppercase flex items-center gap-1.5">
                  <Percent className="w-3.5 h-3.5 text-amber" />
                  Add-on Markup Percentage
                </span>
                <div className="flex items-center gap-1 bg-panel border border-line rounded px-2 py-1">
                  <input 
                    type="number" 
                    value={markupPercent} 
                    onChange={(e) => setMarkupPercent(Math.max(-100, Math.min(500, parseInt(e.target.value) || 0)))}
                    className="w-12 bg-transparent text-right font-mono font-bold text-sm text-foreground focus:outline-none"
                  />
                  <span className="text-xs font-mono text-dim">%</span>
                </div>
              </div>

              {/* Slider for Scroll input */}
              <div className="flex items-center gap-3 py-1">
                <button 
                  onClick={() => setMarkupPercent(prev => Math.max(-100, prev - 5))}
                  className="p-1.5 bg-panel hover:bg-line border border-line rounded text-dim hover:text-foreground cursor-pointer text-xs font-bold font-mono"
                  title="Subtract 5%"
                >
                  -5%
                </button>
                <input 
                  type="range" 
                  min="-50" 
                  max="200" 
                  step="1"
                  value={markupPercent} 
                  onChange={(e) => setMarkupPercent(parseInt(e.target.value))}
                  className="flex-1 h-1.5 bg-line rounded-lg appearance-none cursor-pointer accent-amber"
                />
                <button 
                  onClick={() => setMarkupPercent(prev => Math.min(500, prev + 5))}
                  className="p-1.5 bg-panel hover:bg-line border border-line rounded text-dim hover:text-foreground cursor-pointer text-xs font-bold font-mono"
                  title="Add 5%"
                >
                  +5%
                </button>
              </div>

              {/* Fast Preset Chips */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[0, 15, 30, 50, 100].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMarkupPercent(preset)}
                    className={`px-2.5 py-1 rounded text-[10px] font-mono tracking-wider transition-all border cursor-pointer ${
                      markupPercent === preset
                        ? 'bg-amber/15 text-amber border-amber font-bold'
                        : 'bg-panel text-dim border-line hover:text-foreground hover:border-dim/40'
                    }`}
                  >
                    {preset === 0 ? "RAW COST" : `+${preset}%`}
                  </button>
                ))}
              </div>
            </div>

            {/* Calculations Breakdown list */}
            <div className="bg-panel border border-line rounded-xl p-4 space-y-3 font-mono">
              <div className="flex justify-between items-center text-xs">
                <span className="text-dim uppercase">Base BOM Cost:</span>
                <span className="font-bold text-foreground">${partsSubtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center text-xs text-amber">
                <span className="uppercase flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Add-on ({markupPercent}%):
                </span>
                <span className="font-bold">+${markupAmount.toFixed(2)}</span>
              </div>
              <div className="border-t border-dashed border-line my-1 pt-2" />
              <div className="flex justify-between items-center">
                <span className="text-sm font-bold uppercase text-foreground">GRAND QUOTE TOTAL:</span>
                <span className="text-xl font-bold gold-text font-mono">
                  ${grandTotal.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* PRINTABLE / COPYABLE EXPORT CARD */}
          <div className="bench-card space-y-4 print:hidden">
            <h3 className="text-xs font-mono uppercase tracking-widest text-dim flex items-center gap-2">
              <Printer className="w-4 h-4 text-teal" />
              Export & Output Options
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={handleCopyQuote}
                className="p-3 bg-panel hover:bg-line border border-line rounded-md font-mono text-xs flex items-center justify-center gap-2 text-foreground active:scale-98 transition-all cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-teal" />
                    <span>COPIED!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-amber" />
                    <span>COPY SLIP</span>
                  </>
                )}
              </button>

              <button 
                onClick={handlePrint}
                className="p-3 bg-panel hover:bg-line border border-line rounded-md font-mono text-xs flex items-center justify-center gap-2 text-foreground active:scale-98 transition-all cursor-pointer"
              >
                <Printer className="w-4 h-4 text-teal" />
                <span>PRINT WORK ORDER</span>
              </button>
            </div>

            {/* Text Preview block */}
            <div className="bg-black/60 border border-line rounded p-4 font-mono text-[10px] text-dim/95 leading-relaxed select-all overflow-x-auto max-h-56">
              <pre className="whitespace-pre">{getQuoteText()}</pre>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
