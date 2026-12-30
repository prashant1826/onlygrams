import { useEffect, useRef, useState } from 'react';
import { Camera, Cloud, CloudOff, Loader2, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { CATEGORY_LIST } from '../data/foodDatabase';
import { apiUrl, hasConfiguredNativeApi, MISSING_API_BASE_MESSAGE } from '../lib/api';
import { prepareLabelImage } from '../lib/imageUtils';
import { macroCalories } from '../lib/nutrition';
import { useSheetDismiss } from '../lib/useSheetDismiss';
import type { DietType, FoodCategory, FoodItem, PrepState } from '../types';

interface ProductEditorModalProps {
  open: boolean;
  editingFood: FoodItem | null;
  initialName?: string;
  initialBarcode?: string;
  onClose: () => void;
  onSaveProduct: (food: FoodItem, mode: 'create' | 'edit-custom' | 'override-base') => void;
  onDeleteCustom?: (foodId: string) => void;
  onResetOverride?: (foodId: string) => void;
  isSignedIn?: boolean;
  onSignIn?: () => void;
}

interface ScannedResponse {
  nutrition?: {
    name: string;
    brand?: string;
    category: string;
    diet: DietType;
    servingLabel: string;
    servingGrams: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    sugar: number;
    sodiumMg: number;
    sourceUnit?: string;
    notes?: string;
  };
  error?: string;
}

export function ProductEditorModal({
  open,
  editingFood,
  initialName = '',
  initialBarcode = '',
  onClose,
  onSaveProduct,
  onDeleteCustom,
  onResetOverride,
  isSignedIn = false,
  onSignIn,
}: ProductEditorModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { handleProps, sheetStyle } = useSheetDismiss(onClose);

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState<FoodCategory>('packaged');
  const [diet, setDiet] = useState<DietType>('veg');
  const [state, setState] = useState<PrepState>('packaged');
  const [servingLabel, setServingLabel] = useState('1 serving');
  const [servingGrams, setServingGrams] = useState('100');

  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [fiber, setFiber] = useState('0');
  const [sugar, setSugar] = useState('0');
  const [sodiumMg, setSodiumMg] = useState('0');

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPreviewUrl(null);
    setScanning(false);
    setScanNote(null);
    setScanError(null);
    setFormError(null);

    if (editingFood) {
      setName(editingFood.name);
      setBrand(editingFood.brand || '');
      setBarcode(editingFood.barcode || '');
      setCategory(editingFood.category);
      setDiet(editingFood.diet);
      setState(editingFood.state);
      setServingLabel(editingFood.defaultServingLabel);
      setServingGrams(String(editingFood.defaultServingGrams));
      setCalories(String(editingFood.calories));
      setProtein(String(editingFood.protein));
      setCarbs(String(editingFood.carbs));
      setFat(String(editingFood.fat));
      setFiber(String(editingFood.fiber));
      setSugar(String(editingFood.sugar));
      setSodiumMg(String(editingFood.sodiumMg));
    } else {
      setName(initialName);
      setBrand('');
      setBarcode(initialBarcode.replace(/\D/g, '').slice(0, 14));
      setCategory('packaged');
      setDiet('veg');
      setState('packaged');
      setServingLabel('1 serving');
      setServingGrams('100');
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');
      setFiber('0');
      setSugar('0');
      setSodiumMg('0');
    }
  }, [open, editingFood, initialName, initialBarcode]);

  if (!open) return null;

  const isEditingBase = Boolean(editingFood && !editingFood.isCustom);
  const isEditingCustom = Boolean(editingFood && editingFood.isCustom);

  const computedKcal = macroCalories(Number(protein) || 0, Number(carbs) || 0, Number(fat) || 0);
  const enteredKcal = Number(calories) || 0;
  const kcalDiff = enteredKcal > 0 ? Math.abs(enteredKcal - computedKcal) : 0;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setScanError(null);
    setScanNote(null);
    setFormError(null);
    setScanning(true);

    try {
      const prepared = await prepareLabelImage(file);
      setPreviewUrl(prepared.previewUrl);

      if (!hasConfiguredNativeApi()) {
        setScanError(MISSING_API_BASE_MESSAGE);
        return;
      }

      const resp = await fetch(apiUrl('/api/scan-label'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: prepared.base64,
          mimeType: prepared.mimeType,
          productHint: name.trim() || undefined,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as ScannedResponse;
      if (!resp.ok || !data.nutrition) {
        setScanError(data.error || 'Could not scan label. You can still enter values manually below.');
        return;
      }

      const n = data.nutrition;
      if (n.name && (!name.trim() || name.trim() === initialName)) setName(n.name);
      if (n.brand) setBrand(n.brand);
      if (CATEGORY_LIST.some((c) => c.id === n.category)) setCategory(n.category as FoodCategory);
      if (n.diet === 'veg' || n.diet === 'egg' || n.diet === 'non-veg') setDiet(n.diet);
      setState('packaged');
      if (n.servingLabel) setServingLabel(n.servingLabel);
      if (n.servingGrams >= 1) setServingGrams(String(n.servingGrams));
      setCalories(String(n.calories));
      setProtein(String(n.protein));
      setCarbs(String(n.carbs));
      setFat(String(n.fat));
      setFiber(String(n.fiber));
      setSugar(String(n.sugar));
      setSodiumMg(String(n.sodiumMg));

      const unitMsg =
        n.sourceUnit === 'per_serving_converted'
          ? 'Converted from per-serving values to per 100g. '
          : 'Loaded per 100g values from photo. ';
      setScanNote(`${unitMsg}${n.notes ? n.notes : 'Review and adjust any field before saving.'}`);
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : 'Photo scanning failed. Please enter values manually.');
    } finally {
      setScanning(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setFormError('Please enter a product name.');
      return;
    }

    const cal = Number(calories);
    const pro = Number(protein) || 0;
    const carb = Number(carbs) || 0;
    const f = Number(fat) || 0;
    const fib = Number(fiber) || 0;
    const sug = Number(sugar) || 0;
    const sod = Number(sodiumMg) || 0;
    const sGrams = Number(servingGrams) || 100;

    if (!Number.isFinite(cal) || cal < 0 || cal > 950) {
      setFormError('Calories per 100g should be between 0 and 950.');
      return;
    }
    if (pro < 0 || carb < 0 || f < 0 || pro > 100 || carb > 100 || f > 100) {
      setFormError('Protein, carbs, and fat per 100g must be between 0 and 100g.');
      return;
    }

    const cleanBarcode = barcode.replace(/\D/g, '').slice(0, 14);
    const saved: FoodItem = {
      id: editingFood
        ? editingFood.id
        : cleanBarcode
          ? `custom_${cleanBarcode}`
          : `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      brand: brand.trim() || undefined,
      barcode: cleanBarcode || undefined,
      category,
      diet,
      state,
      calories: Math.round(cal * 10) / 10,
      protein: Math.round(pro * 10) / 10,
      carbs: Math.round(carb * 10) / 10,
      fat: Math.round(f * 10) / 10,
      fiber: Math.max(0, Math.round(fib * 10) / 10),
      sugar: Math.max(0, Math.round(sug * 10) / 10),
      sodiumMg: Math.max(0, Math.round(sod)),
      defaultServingLabel: servingLabel.trim() || '1 serving',
      defaultServingGrams: Math.max(1, Math.min(2000, Math.round(sGrams))),
      isCustom: isEditingBase ? false : true,
      source: isEditingBase ? editingFood?.source : 'custom',
    };

    onSaveProduct(
      saved,
      isEditingBase ? 'override-base' : isEditingCustom ? 'edit-custom' : 'create'
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editingFood ? 'Edit product macros' : 'Add product'}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92dvh] sm:max-h-[88vh] rounded-t-[28px] sm:rounded-[28px] bg-[var(--px-surface-container)] flex flex-col overflow-hidden animate-sheet-up shadow-2xl"
        style={sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pull-Down Drag Handle + Header */}
        <div {...handleProps} className="shrink-0 touch-none">
          <div className="sm:hidden pt-3 pb-1 flex justify-center">
            <div className="w-9 h-1 rounded-full bg-[var(--px-outline-variant)]" aria-hidden="true" />
          </div>
          <div className="px-5 py-3.5 border-b border-[var(--px-outline-variant)]/50 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-[var(--px-on-surface)] truncate">
                {isEditingBase
                  ? 'Edit built-in product'
                  : isEditingCustom
                    ? 'Edit custom product'
                    : 'Add product / Scan label'}
              </h2>
              <p className="text-xs text-[var(--px-on-surface-variant)]">
                All values stored per 100g (or 100ml)
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="m3-press w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)]"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Nutrition Label Photo Upload Box */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-[24px] p-4 transition-colors ${
              dragActive
                ? 'bg-[var(--px-primary-container)]/60 ring-2 ring-[var(--px-primary)]'
                : 'bg-[var(--px-surface-container-high)]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <div className="flex items-center gap-3.5">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Uploaded nutrition label preview"
                  className="w-16 h-16 rounded-2xl object-cover shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] flex items-center justify-center shrink-0">
                  <Camera className="w-5 h-5" aria-hidden="true" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[var(--px-on-surface)]">
                  {scanning ? 'Reading nutrition label…' : 'Auto-fill from label photo'}
                </div>
                <p className="text-xs text-[var(--px-on-surface-variant)] mt-0.5">
                  Upload or snap the back panel to extract per-100g macros.
                </p>
              </div>

              <button
                type="button"
                disabled={scanning}
                onClick={() => fileInputRef.current?.click()}
                className="m3-press min-h-[42px] px-4 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {scanning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {scanning ? 'Scanning' : 'Upload'}
              </button>
            </div>

            {scanNote ? (
              <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--px-carbs)' }}>
                {scanNote}
              </p>
            ) : null}
            {scanError ? (
              <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--px-danger)' }}>
                {scanError}
              </p>
            ) : null}
          </div>

          {/* Product Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Product name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. Amul High Protein Lassi or Homemade Paratha"
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] focus:outline-2 focus:outline-[var(--px-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Brand (optional)
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Amul, MuscleBlaze, Home"
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] focus:outline-2 focus:outline-[var(--px-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FoodCategory)}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
              >
                {CATEGORY_LIST.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Diet type
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[var(--px-surface-container-high)]">
                {(['veg', 'egg', 'non-veg'] as DietType[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDiet(d)}
                    className={`m3-press min-h-[38px] rounded-full text-xs font-medium ${
                      diet === d
                        ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                        : 'text-[var(--px-on-surface-variant)]'
                    }`}
                  >
                    {d === 'veg' ? 'Veg' : d === 'egg' ? 'Egg' : 'Non-Veg'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                State
              </label>
              <select
                value={state}
                onChange={(e) => setState(e.target.value as PrepState)}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
              >
                <option value="packaged">Packaged</option>
                <option value="cooked">Cooked</option>
                <option value="raw">Raw</option>
                <option value="ready">Ready to eat</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Default serving label
              </label>
              <input
                type="text"
                value={servingLabel}
                onChange={(e) => setServingLabel(e.target.value)}
                placeholder="1 scoop, 1 pack, 1 roti"
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] focus:outline-2 focus:outline-[var(--px-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Default serving (g / ml)
              </label>
              <input
                type="number"
                min={1}
                max={2000}
                value={servingGrams}
                onChange={(e) => setServingGrams(e.target.value)}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Barcode EAN / UPC (optional)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value.replace(/\D/g, '').slice(0, 14))}
                placeholder="e.g. 8901262010016 (auto-filled when scanned)"
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] focus:outline-2 focus:outline-[var(--px-primary)]"
              />
            </div>
          </div>

          {/* Core Macros per 100g */}
          <div className="space-y-3 pt-1">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold text-[var(--px-on-surface)]">
                Nutrition per 100g
              </h3>
              <button
                type="button"
                onClick={() => setCalories(String(computedKcal))}
                className="text-[11px] font-num font-medium text-[var(--px-primary)] hover:underline underline-offset-2"
              >
                4P+4C+9F = {computedKcal} kcal{kcalDiff > 35 && enteredKcal > 0 ? ' (tap to use)' : ''}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--px-cal)' }}>
                  Calories (kcal)
                </label>
                <input
                  type="number"
                  min={0}
                  max={950}
                  step="0.1"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label
                  className="block text-[11px] font-medium mb-1"
                  style={{ color: 'var(--px-protein)' }}
                >
                  Protein (g)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label
                  className="block text-[11px] font-medium mb-1"
                  style={{ color: 'var(--px-carbs)' }}
                >
                  Carbs (g)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--px-fat)' }}>
                  Fat (g)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-[var(--px-on-surface-variant)] mb-1">
                  Fiber (g)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={fiber}
                  onChange={(e) => setFiber(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--px-on-surface-variant)] mb-1">
                  Sugar (g)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={sugar}
                  onChange={(e) => setSugar(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--px-on-surface-variant)] mb-1">
                  Sodium (mg)
                </label>
                <input
                  type="number"
                  min={0}
                  max={20000}
                  step="1"
                  value={sodiumMg}
                  onChange={(e) => setSodiumMg(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
            </div>
          </div>

          {formError ? (
            <p className="text-xs" style={{ color: 'var(--px-danger)' }}>
              {formError}
            </p>
          ) : null}

          {/* Cloud Persistence Indicator */}
          <div className="rounded-[20px] bg-[var(--px-surface-container-high)] px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {isSignedIn ? (
                <Cloud className="w-4 h-4 shrink-0" style={{ color: 'var(--px-carbs)' }} aria-hidden="true" />
              ) : (
                <CloudOff className="w-4 h-4 shrink-0 text-[var(--px-on-surface-variant)]" aria-hidden="true" />
              )}
              <span className="text-xs text-[var(--px-on-surface-variant)] truncate">
                {isSignedIn
                  ? 'Changes save permanently to your database.'
                  : 'Sign in with Google to save edits permanently across devices.'}
              </span>
            </div>
            {!isSignedIn && onSignIn ? (
              <button
                type="button"
                onClick={onSignIn}
                className="m3-press min-h-[34px] px-3.5 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5 pt-1 pb-safe">
            {isEditingCustom && onDeleteCustom && editingFood ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteCustom(editingFood.id);
                  onClose();
                }}
                className="m3-press min-h-[50px] px-5 rounded-full bg-[var(--px-danger)]/12 text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
                style={{ color: 'var(--px-danger)' }}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Delete
              </button>
            ) : null}
            {isEditingBase && editingFood?.isOverridden && onResetOverride ? (
              <button
                type="button"
                onClick={() => {
                  onResetOverride(editingFood.id);
                  onClose();
                }}
                className="m3-press min-h-[50px] px-5 rounded-full bg-[var(--px-surface-container-high)] text-[var(--px-on-surface)] text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Reset
              </button>
            ) : null}
            <button
              type="submit"
              disabled={scanning}
              className="m3-press flex-1 min-h-[50px] rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-sm font-semibold disabled:opacity-60"
            >
              {isEditingBase
                ? isSignedIn
                  ? 'Save macros permanently'
                  : 'Save custom override'
                : isEditingCustom
                  ? isSignedIn
                    ? 'Save permanently'
                    : 'Save product'
                  : isSignedIn
                    ? 'Save to database'
                    : 'Save to library'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
