import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { Camera, Check, ExternalLink, Loader2, Pencil, Plus, ScanBarcode, Search, X } from 'lucide-react';
import { apiUrl, hasConfiguredNativeApi, MISSING_API_BASE_MESSAGE } from '../lib/api';
import { fmtNum } from '../lib/nutrition';
import { useSheetDismiss } from '../lib/useSheetDismiss';
import { getCategoryLabel } from '../data/foodDatabase';
import type { DietType, FoodCategory, FoodItem, FoodSource } from '../types';
import { getDietLabel, getDietTextClass } from './DietMark';

interface OffBarcodeProduct {
  id?: string;
  barcode: string;
  name: string;
  brand?: string;
  category: FoodCategory;
  diet: DietType;
  state: 'packaged';
  servingLabel: string;
  servingGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
  imageUrl?: string;
  sourceUrl?: string;
  source?: FoodSource;
  sourceLabel?: string;
  verified?: boolean;
  mergedSources?: string[];
}

interface BarcodeScannerModalProps {
  open: boolean;
  foods: FoodItem[];
  onClose: () => void;
  onSaveAndUse: (food: FoodItem, logImmediately: boolean) => void;
  onEditProduct?: (food: FoodItem) => void;
  onOpenNewProduct: (prefillName?: string, prefillBarcode?: string) => void;
}

type NativeBarcodeDetector = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
};

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function BarcodeScannerModal({
  open,
  foods,
  onClose,
  onSaveAndUse,
  onEditProduct,
  onOpenNewProduct,
}: BarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const zxingControlsRef = useRef<IScannerControls | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeLookupRef = useRef<string | null>(null);
  const foodsRef = useRef(foods);
  foodsRef.current = foods;

  const { handleProps, sheetStyle } = useSheetDismiss(onClose);

  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'denied' | 'unsupported'>('starting');
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState('');
  const [lookupStatus, setLookupStatus] = useState<'idle' | 'loading' | 'found' | 'not_found' | 'error'>('idle');
  const [lookupBarcode, setLookupBarcode] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [partialName, setPartialName] = useState<string | undefined>(undefined);
  const [foundLocal, setFoundLocal] = useState<FoodItem | null>(null);
  const [foundOff, setFoundOff] = useState<OffBarcodeProduct | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (zxingControlsRef.current) {
      try {
        zxingControlsRef.current.stop();
      } catch {
        // ignore stop errors on unmount
      }
      zxingControlsRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const lookupBarcodeValue = useCallback(
    async (rawCode: string) => {
      const code = rawCode.replace(/\D/g, '');
      if (!/^\d{8,14}$/.test(code)) {
        setManualError('Enter an 8 to 14 digit EAN/UPC barcode.');
        return;
      }
      if (activeLookupRef.current === code && lookupStatus === 'loading') return;
      activeLookupRef.current = code;

      setManualError('');
      setManualCode(code);
      setLookupBarcode(code);
      setLookupError('');
      setPartialName(undefined);
      setSavedNotice(false);

      const localMatch = foodsRef.current.find((f) => f.barcode === code);
      if (localMatch) {
        stopCamera();
        setFoundLocal(localMatch);
        setFoundOff(null);
        setLookupStatus('found');
        return;
      }

      stopCamera();
      setFoundLocal(null);
      setFoundOff(null);
      setLookupStatus('loading');

      try {
        if (!hasConfiguredNativeApi()) {
          setLookupError(MISSING_API_BASE_MESSAGE);
          setLookupStatus('error');
          return;
        }
        const res = await fetch(apiUrl(`/api/foods/barcode/${encodeURIComponent(code)}`));
        const data = (await res.json()) as {
          found?: boolean;
          product?: OffBarcodeProduct;
          error?: string;
          partialName?: string;
        };

        if (!res.ok) {
          setLookupError(data.error || 'Could not find this barcode across connected databases.');
          setPartialName(data.partialName);
          setLookupStatus(res.status === 404 || res.status === 422 ? 'not_found' : 'error');
          return;
        }

        if (data.found && data.product) {
          setFoundOff(data.product);
          setLookupStatus('found');
          return;
        }

        setLookupError('Barcode not found across connected nutrition databases.');
        setLookupStatus('not_found');
      } catch {
        setLookupError('Network error while checking nutrition databases. You can add this product manually.');
        setLookupStatus('error');
      }
    },
    [lookupStatus, stopCamera]
  );

  const startScanner = useCallback(async () => {
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('unsupported');
      return;
    }

    setCameraState('starting');

    const win = window as unknown as {
      BarcodeDetector?: new (opts?: { formats?: string[] }) => NativeBarcodeDetector;
    };

    if (win.BarcodeDetector) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        streamRef.current = stream;
        if (!videoRef.current) {
          stopCamera();
          return;
        }
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraState('active');

        const detector = new win.BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
        });

        let lastTick = 0;
        const scanLoop = async (ts: number) => {
          if (!videoRef.current || !streamRef.current) return;
          if (ts - lastTick > 220) {
            lastTick = ts;
            try {
              const results = await detector.detect(videoRef.current);
              const raw = results.find((r) => r.rawValue && /^\d{8,14}$/.test(r.rawValue.trim()))?.rawValue?.trim();
              if (raw) {
                void lookupBarcodeValue(raw);
                return;
              }
            } catch {
              // ignore transient decode frames
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };
        rafRef.current = requestAnimationFrame(scanLoop);
        return;
      } catch {
        // Fallback to ZXing or mark denied below
      }
    }

    try {
      const reader = new BrowserMultiFormatReader();
      if (!videoRef.current) return;
      setCameraState('active');
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } }, audio: false },
        videoRef.current,
        (result) => {
          if (result) {
            const code = result.getText().replace(/\D/g, '');
            if (/^\d{8,14}$/.test(code)) {
              void lookupBarcodeValue(code);
            }
          }
        }
      );
      zxingControlsRef.current = controls;
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : '';
      setCameraState(name === 'NotAllowedError' || name === 'PermissionDeniedError' ? 'denied' : 'unsupported');
    }
  }, [lookupBarcodeValue, stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    setManualCode('');
    setManualError('');
    setLookupStatus('idle');
    setLookupBarcode('');
    setLookupError('');
    setPartialName(undefined);
    setFoundLocal(null);
    setFoundOff(null);
    setSavedNotice(false);
    activeLookupRef.current = null;
    void startScanner();

    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const convertOffToFood = (item: OffBarcodeProduct): FoodItem => ({
    id: item.id || `bc-${item.barcode}`,
    barcode: item.barcode,
    name: item.name,
    brand: item.brand,
    category: item.category,
    diet: item.diet,
    state: 'packaged',
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    fiber: item.fiber,
    sugar: item.sugar,
    sodiumMg: item.sodiumMg,
    defaultServingLabel: item.servingLabel,
    defaultServingGrams: item.servingGrams,
    isCustom: true,
    source: item.source || 'off',
    verified: item.verified,
    mergedSources: item.mergedSources,
  });

  const handleSave = (logImmediately: boolean) => {
    const food = foundLocal ?? (foundOff ? convertOffToFood(foundOff) : null);
    if (!food) return;
    onSaveAndUse(food, logImmediately);
    if (!logImmediately) {
      setSavedNotice(true);
    } else {
      onClose();
    }
  };

  const handleResetScan = () => {
    setLookupStatus('idle');
    setLookupBarcode('');
    setLookupError('');
    setPartialName(undefined);
    setFoundLocal(null);
    setFoundOff(null);
    setSavedNotice(false);
    activeLookupRef.current = null;
    void startScanner();
  };

  const activeFood = foundLocal ?? (foundOff ? convertOffToFood(foundOff) : null);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Scan barcode"
    >
      <div
        className="w-full sm:max-w-md max-h-[92dvh] rounded-t-[28px] sm:rounded-[28px] bg-[var(--px-surface-container)] flex flex-col overflow-hidden animate-sheet-up shadow-2xl"
        style={sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div {...handleProps} className="shrink-0 touch-none">
          <div className="sm:hidden pt-3 pb-1 flex justify-center">
            <div className="w-9 h-1 rounded-full bg-[var(--px-outline-variant)]" aria-hidden="true" />
          </div>

          <div className="px-5 py-3.5 border-b border-[var(--px-outline-variant)]/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center">
                <ScanBarcode className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <h2 className="font-display text-lg font-semibold text-[var(--px-on-surface)]">
                Scan barcode
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="m3-press w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)]"
              aria-label="Close scanner"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {lookupStatus === 'idle' ? (
            <div className="relative w-full aspect-[4/3] rounded-[24px] overflow-hidden bg-black">
              <video
                ref={videoRef}
                muted
                playsInline
                autoPlay
                className={`w-full h-full object-cover ${cameraState === 'active' ? 'opacity-100' : 'opacity-0'}`}
              />

              {cameraState === 'active' ? (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative w-[74%] h-[42%] rounded-2xl">
                    <span
                      className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] rounded-tl-2xl"
                      style={{ borderColor: 'var(--px-primary)' }}
                    />
                    <span
                      className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] rounded-tr-2xl"
                      style={{ borderColor: 'var(--px-primary)' }}
                    />
                    <span
                      className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] rounded-bl-2xl"
                      style={{ borderColor: 'var(--px-primary)' }}
                    />
                    <span
                      className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] rounded-br-2xl"
                      style={{ borderColor: 'var(--px-primary)' }}
                    />
                    <span
                      className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-[2px] rounded-full opacity-80"
                      style={{ backgroundColor: 'var(--px-primary)' }}
                    />
                  </div>
                  <p className="absolute bottom-3 text-xs font-medium text-white bg-black/60 backdrop-blur-sm px-3.5 py-1.5 rounded-full">
                    Align EAN-13 / UPC barcode inside frame
                  </p>
                </div>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-2.5 bg-zinc-950 text-zinc-200">
                  {cameraState === 'starting' ? (
                    <>
                      <Loader2
                        className="w-6 h-6 animate-spin"
                        style={{ color: 'var(--px-primary)' }}
                        aria-hidden="true"
                      />
                      <p className="text-xs text-zinc-400">Starting camera…</p>
                    </>
                  ) : (
                    <>
                      <Camera className="w-6 h-6 text-zinc-400" aria-hidden="true" />
                      <p className="text-xs text-zinc-300 leading-relaxed max-w-[240px]">
                        {cameraState === 'denied'
                          ? 'Camera permission was blocked. Allow camera access or type the barcode number below.'
                          : 'Live camera scanning is unavailable on this browser. Type the barcode number below.'}
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookupBarcodeValue(manualCode);
            }}
            className="space-y-1.5"
          >
            <label
              htmlFor="manual-barcode-input"
              className="block text-xs font-medium text-[var(--px-on-surface-variant)]"
            >
              Or enter barcode number (EAN-8 / EAN-13 / UPC)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 flex items-center rounded-full bg-[var(--px-surface-container-high)] focus-within:ring-2 focus-within:ring-[var(--px-primary)]">
                <Search
                  className="w-4 h-4 text-[var(--px-on-surface-variant)] ml-4 shrink-0 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="manual-barcode-input"
                  type="text"
                  inputMode="numeric"
                  value={manualCode}
                  onChange={(e) => {
                    setManualCode(e.target.value.replace(/\D/g, '').slice(0, 14));
                    setManualError('');
                  }}
                  placeholder="e.g. 8901262010016"
                  className="flex-1 min-h-[46px] px-3 bg-transparent text-sm font-num text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="m3-press min-h-[46px] px-5 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold shrink-0"
              >
                Look up
              </button>
            </div>
            {manualError ? (
              <p className="text-xs px-2" style={{ color: 'var(--px-danger)' }}>
                {manualError}
              </p>
            ) : null}
          </form>

          {lookupStatus === 'loading' ? (
            <div className="rounded-[24px] bg-[var(--px-surface-container-high)] p-6 flex flex-col items-center gap-2.5 text-center">
              <Loader2
                className="w-5 h-5 animate-spin"
                style={{ color: 'var(--px-primary)' }}
                aria-hidden="true"
              />
              <p className="text-xs font-medium text-[var(--px-on-surface)]">
                Checking connected databases for <span className="font-num">{lookupBarcode}</span>…
              </p>
            </div>
          ) : null}

          {lookupStatus === 'found' && activeFood ? (
            <div className="rounded-[24px] bg-[var(--px-surface-container-high)] p-4 space-y-3.5">
              <div className="flex items-start gap-3">
                {foundOff?.imageUrl && isSafeHttpUrl(foundOff.imageUrl) ? (
                  <img
                    src={foundOff.imageUrl}
                    alt={activeFood.name}
                    className="w-14 h-14 rounded-2xl object-cover bg-white shrink-0"
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-[var(--px-on-surface)] leading-snug">
                    {activeFood.name}
                  </h3>
                  <p className="text-[11px] text-[var(--px-on-surface-variant)] mt-0.5 font-num">
                    {activeFood.brand ? `${activeFood.brand} · ` : ''}
                    <span className={getDietTextClass(activeFood.diet)}>
                      {getDietLabel(activeFood.diet)}
                    </span>
                    {' · '}
                    {getCategoryLabel(activeFood.category)}
                    {foundLocal
                      ? ' · Saved locally'
                      : foundOff?.mergedSources?.length
                        ? ` · ${foundOff.mergedSources.join(', ')}${foundOff.verified ? ' (Verified)' : ''}`
                        : ' · Open Food Facts'}
                  </p>
                  <p className="text-[11px] text-[var(--px-on-surface-variant)] font-num">
                    Barcode {activeFood.barcode} · Serve {activeFood.defaultServingGrams}g
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-[var(--px-outline-variant)]/60 text-center">
                <div>
                  <div className="text-[10px] text-[var(--px-on-surface-variant)]">kcal/100g</div>
                  <div className="font-num text-sm font-bold" style={{ color: 'var(--px-cal)' }}>
                    {fmtNum(activeFood.calories)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--px-on-surface-variant)]">Protein</div>
                  <div className="font-num text-sm font-semibold" style={{ color: 'var(--px-protein)' }}>
                    {activeFood.protein}g
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--px-on-surface-variant)]">Carbs</div>
                  <div className="font-num text-sm font-semibold" style={{ color: 'var(--px-carbs)' }}>
                    {activeFood.carbs}g
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--px-on-surface-variant)]">Fat</div>
                  <div className="font-num text-sm font-semibold" style={{ color: 'var(--px-fat)' }}>
                    {activeFood.fat}g
                  </div>
                </div>
              </div>

              {foundOff?.sourceUrl && isSafeHttpUrl(foundOff.sourceUrl) ? (
                <a
                  href={foundOff.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--px-primary)] hover:underline underline-offset-2"
                >
                  View on {foundOff.sourceLabel || (foundOff.source === 'usda' ? 'USDA FoodData Central' : 'Open Food Facts')}
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              ) : null}

              <div className="flex items-center gap-2 pt-1">
                {onEditProduct ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditProduct(activeFood);
                    }}
                    className="m3-press w-11 h-11 rounded-full bg-[var(--px-surface-container-highest)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] inline-flex items-center justify-center shrink-0"
                    aria-label="Edit macros before saving"
                    title="Edit macros"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : null}
                {!foundLocal ? (
                  <button
                    type="button"
                    onClick={() => handleSave(false)}
                    disabled={savedNotice}
                    className="m3-press min-h-[46px] px-5 rounded-full bg-[var(--px-surface-container-highest)] text-xs font-semibold text-[var(--px-on-surface)] inline-flex items-center justify-center gap-1.5 disabled:opacity-70"
                  >
                    {savedNotice ? (
                      <Check className="w-4 h-4" style={{ color: 'var(--px-carbs)' }} />
                    ) : null}
                    {savedNotice ? 'Saved' : 'Save'}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="m3-press flex-1 min-h-[46px] rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold"
                >
                  {foundLocal ? 'Log food' : 'Save & Log'}
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetScan}
                className="w-full min-h-[38px] text-xs font-semibold text-[var(--px-primary)]"
              >
                Scan another barcode
              </button>
            </div>
          ) : null}

          {lookupStatus === 'not_found' || lookupStatus === 'error' ? (
            <div className="rounded-[24px] bg-[var(--px-surface-container-high)] p-4 space-y-3 text-center">
              <p className="text-xs text-[var(--px-on-surface)] leading-relaxed">{lookupError}</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenNewProduct(partialName, lookupBarcode);
                  }}
                  className="m3-press flex-1 min-h-[46px] px-4 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add with label OCR
                </button>
                <button
                  type="button"
                  onClick={handleResetScan}
                  className="m3-press min-h-[46px] px-5 rounded-full bg-[var(--px-surface-container-highest)] text-xs font-semibold text-[var(--px-on-surface)]"
                >
                  Scan again
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
