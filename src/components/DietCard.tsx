import { memo, useMemo, useState } from 'react'
import { Check, Pencil, Plus, Search, Trash2, UtensilsCrossed } from 'lucide-react'
import { Modal } from './ui/Modal'
import { useToast } from '../contexts/ToastContext'
import {
  BUILTIN_FOODS,
  FOOD_CATEGORIES,
  calculateFoodMacros,
  searchFoods,
  type FoodCategory,
  type FoodItem,
} from '../data/foods'
import { MEAL_TYPES, type CustomFood, type DietLog, type MealType } from '../types/database'

interface DietCardProps {
  selectedDate: string
  logs: DietLog[]
  customFoods: CustomFood[]
  targets: {
    calories?: number | null
    protein_g?: number | null
    carbs_g?: number | null
    fats_g?: number | null
  }
  onAddLog: (input: {
    log_date: string
    meal_type: MealType
    food_name: string
    serving_label: string
    quantity: number
    calories: number
    protein_g: number
    carbs_g: number
    fats_g: number
    base_calories: number
    base_protein_g: number
    base_carbs_g: number
    base_fats_g: number
  }) => Promise<void>
  onUpdateLog: (
    id: string,
    patch: { quantity: number; calories: number; protein_g: number; carbs_g: number; fats_g: number }
  ) => Promise<void>
  onDeleteLog: (id: string) => Promise<void>
  onCreateCustomFood: (input: {
    name: string
    category?: string
    serving_label: string
    calories: number
    protein_g: number
    carbs_g: number
    fats_g: number
  }) => Promise<CustomFood>
}

export const DietCard = memo(function DietCard({
  selectedDate,
  logs,
  customFoods,
  targets,
  onAddLog,
  onUpdateLog,
  onDeleteLog,
  onCreateCustomFood,
}: DietCardProps) {
  const { showToast } = useToast()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [mealType, setMealType] = useState<MealType>('Lunch')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<FoodCategory | 'All'>('All')
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null)
  const [quantityInput, setQuantityInput] = useState('') // Zero auto-fill: starts blank
  const [amountMode, setAmountMode] = useState<'grams' | 'servings'>('servings')
  const [saving, setSaving] = useState(false)

  // Inline custom food creator
  const [creatingCustom, setCreatingCustom] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customServing, setCustomServing] = useState('100g')
  const [customCal, setCustomCal] = useState('')
  const [customP, setCustomP] = useState('')
  const [customC, setCustomC] = useState('')
  const [customF, setCustomF] = useState('')

  // Inline edit state on existing entries
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editQty, setEditQty] = useState('')

  const allFoods = useMemo<FoodItem[]>(() => {
    const customItems: FoodItem[] = customFoods.map((cf) => ({
      id: `custom_${cf.id}`,
      customId: cf.id,
      isCustom: true,
      name: cf.name,
      category: (FOOD_CATEGORIES.includes(cf.category as FoodCategory)
        ? cf.category
        : 'Custom') as FoodCategory,
      servingLabel: cf.serving_label,
      calories: cf.calories,
      protein_g: cf.protein_g,
      carbs_g: cf.carbs_g,
      fats_g: cf.fats_g,
    }))
    return [...customItems, ...BUILTIN_FOODS]
  }, [customFoods])

  const filteredFoods = useMemo(
    () => searchFoods(allFoods, query, category, 50),
    [allFoods, query, category]
  )

  const exactExists = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return allFoods.some((f) => f.name.toLowerCase() === q)
  }, [allFoods, query])

  const totals = useMemo(() => {
    return logs.reduce(
      (acc, l) => ({
        calories: acc.calories + l.calories,
        protein_g: acc.protein_g + l.protein_g,
        carbs_g: acc.carbs_g + l.carbs_g,
        fats_g: acc.fats_g + l.fats_g,
      }),
      { calories: 0, protein_g: 0, carbs_g: 0, fats_g: 0 }
    )
  }, [logs])

  const groupedMeals = useMemo(() => {
    const map = new Map<MealType, DietLog[]>()
    for (const m of MEAL_TYPES) map.set(m, [])
    for (const l of logs) {
      const list = map.get(l.meal_type) ?? []
      list.push(l)
      map.set(l.meal_type, list)
    }
    return map
  }, [logs])

  const detectBaseUnit = (label: string): 'g' | 'ml' | null => {
    const clean = label.trim().toLowerCase()
    if (clean === '100g' || clean === '100 g') return 'g'
    if (clean === '100ml' || clean === '100 ml') return 'ml'
    return null
  }

  const openPicker = (defaultMeal: MealType = 'Lunch') => {
    setMealType(defaultMeal)
    setQuery('')
    setCategory('All')
    setSelectedFood(null)
    setQuantityInput('')
    setAmountMode('servings')
    setCreatingCustom(false)
    setPickerOpen(true)
  }

  const baseUnit = selectedFood ? detectBaseUnit(selectedFood.servingLabel) : null
  const isGramsMode = Boolean(baseUnit && amountMode === 'grams')
  const rawNum = quantityInput.trim() === '' ? 0 : parseFloat(quantityInput)
  const parsedQty =
    Number.isFinite(rawNum) && rawNum > 0
      ? isGramsMode
        ? Math.round((rawNum / 100) * 1000) / 1000
        : rawNum
      : 0
  const previewMacros = selectedFood
    ? calculateFoodMacros(selectedFood, parsedQty)
    : null

  const handleSaveEntry = async () => {
    if (!selectedFood) return
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      showToast(isGramsMode ? `Enter a valid amount in ${baseUnit}.` : 'Enter a valid amount.', 'info')
      return
    }
    const macros = calculateFoodMacros(selectedFood, parsedQty)
    setSaving(true)
    try {
      await onAddLog({
        log_date: selectedDate,
        meal_type: mealType,
        food_name: selectedFood.name,
        serving_label: selectedFood.servingLabel,
        quantity: parsedQty,
        ...macros,
        base_calories: selectedFood.calories,
        base_protein_g: selectedFood.protein_g,
        base_carbs_g: selectedFood.carbs_g,
        base_fats_g: selectedFood.fats_g,
      })
      showToast(`Added ${selectedFood.name}`, 'success', 1800)
      setPickerOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save meal.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleCreateCustom = async () => {
    const trimmed = customName.trim()
    if (!trimmed) {
      showToast('Enter a food name.', 'info')
      return
    }
    const cal = Number(customCal)
    const p = Number(customP || 0)
    const c = Number(customC || 0)
    const f = Number(customF || 0)
    if (!Number.isFinite(cal) || cal < 0 || [p, c, f].some((v) => !Number.isFinite(v) || v < 0)) {
      showToast('Enter valid non-negative numbers for macros.', 'info')
      return
    }
    setSaving(true)
    try {
      const created = await onCreateCustomFood({
        name: trimmed,
        category: 'Custom',
        serving_label: customServing.trim() || '1 serving',
        calories: cal,
        protein_g: p,
        carbs_g: c,
        fats_g: f,
      })
      setSelectedFood({
        id: `custom_${created.id}`,
        customId: created.id,
        isCustom: true,
        name: created.name,
        category: 'Custom',
        servingLabel: created.serving_label,
        calories: created.calories,
        protein_g: created.protein_g,
        carbs_g: created.carbs_g,
        fats_g: created.fats_g,
      })
      setCreatingCustom(false)
      setQuantityInput('')
      showToast(`Saved "${created.name}" to your cloud foods`, 'success', 2000)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create custom food.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const commitEditQty = async (log: DietLog) => {
    const qty = parseFloat(editQty)
    setEditingId(null)
    if (!Number.isFinite(qty) || qty <= 0 || Math.abs(qty - log.quantity) < 0.001) return
    const macros = calculateFoodMacros(
      {
        calories: log.base_calories,
        protein_g: log.base_protein_g,
        carbs_g: log.base_carbs_g,
        fats_g: log.base_fats_g,
      },
      qty
    )
    try {
      await onUpdateLog(log.id, { quantity: qty, ...macros })
      showToast('Updated meal', 'success', 1500)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update meal.', 'error')
    }
  }

  return (
    <section className="surface-card cv-card pan-y-card p-4 sm:p-5" aria-label="Diet calculator">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <UtensilsCrossed className="h-4.5 w-4.5" style={{ color: 'var(--accent-amber)' }} aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold tracking-tight">Diet &amp; Macros</h2>
            <p className="tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
              {logs.length > 0
                ? `${Math.round(totals.calories)} kcal · P ${totals.protein_g.toFixed(1)}g · C ${totals.carbs_g.toFixed(1)}g · F ${totals.fats_g.toFixed(1)}g`
                : 'No meals logged for this date'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openPicker('Lunch')}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-opacity hover:opacity-85"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Food</span>
        </button>
      </div>

      {/* Daily macro summary + optional target bars */}
      {(logs.length > 0 || targets.calories) && (
        <div className="mt-4 space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <MacroTile label="Calories" value={Math.round(totals.calories)} unit="kcal" target={targets.calories} />
            <MacroTile label="Protein" value={Math.round(totals.protein_g * 10) / 10} unit="g" target={targets.protein_g} accent />
            <MacroTile label="Carbs" value={Math.round(totals.carbs_g * 10) / 10} unit="g" target={targets.carbs_g} />
            <MacroTile label="Fats" value={Math.round(totals.fats_g * 10) / 10} unit="g" target={targets.fats_g} />
          </div>
          {(targets.protein_g || targets.calories) && (
            <p className="tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
              {targets.protein_g && targets.protein_g > 0
                ? totals.protein_g >= targets.protein_g
                  ? 'Daily protein goal reached.'
                  : `${Math.ceil(targets.protein_g - totals.protein_g)}g more protein to reach today's goal.`
                : targets.calories && targets.calories > 0
                  ? totals.calories >= targets.calories
                    ? 'Daily calorie goal reached.'
                    : `${Math.ceil(targets.calories - totals.calories)} kcal left for today's goal.`
                  : null}
            </p>
          )}
        </div>
      )}

      {/* Meals list */}
      {logs.length > 0 && (
        <div className="mt-4 space-y-3">
          {MEAL_TYPES.map((m) => {
            const entries = groupedMeals.get(m) ?? []
            if (entries.length === 0) return null
            const mealCal = entries.reduce((acc, e) => acc + e.calories, 0)
            const mealP = entries.reduce((acc, e) => acc + e.protein_g, 0)
            return (
              <div
                key={m}
                className="overflow-hidden rounded-xl border"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}
              >
                <div className="flex items-center justify-between border-b px-3 py-2 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {m}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {Math.round(mealCal)} kcal · {mealP.toFixed(1)}g P
                    </span>
                    <button
                      type="button"
                      onClick={() => openPicker(m)}
                      className="rounded-lg p-1 transition-opacity hover:opacity-80"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label={`Add food to ${m}`}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {entries.map((entry) => {
                    const isEditing = editingId === entry.id
                    return (
                      <li key={entry.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                            {entry.food_name}
                          </p>
                          <p className="tabular-nums mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {entry.quantity} × {entry.serving_label} · P {entry.protein_g}g · C {entry.carbs_g}g · F {entry.fats_g}g
                          </p>
                        </div>

                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.25"
                              min="0.1"
                              value={editQty}
                              onChange={(e) => setEditQty(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void commitEditQty(entry)
                              }}
                              aria-label="Edit serving quantity"
                              autoFocus
                              className="tabular-nums h-9 w-16 rounded-lg border px-2 text-center text-xs font-semibold"
                              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--accent-emerald-border)', color: 'var(--text-primary)' }}
                            />
                            <button
                              type="button"
                              onClick={() => void commitEditQty(entry)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-white"
                              style={{ backgroundColor: 'var(--accent-emerald)' }}
                              aria-label="Save quantity"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="tabular-nums mr-1 font-semibold" style={{ color: 'var(--text-primary)' }}>
                              {Math.round(entry.calories)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(entry.id)
                                setEditQty(String(entry.quantity))
                              }}
                              className="flex h-9 w-9 items-center justify-center rounded-lg"
                              style={{ color: 'var(--text-muted)' }}
                              aria-label={`Edit ${entry.food_name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteLog(entry.id)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg"
                              style={{ color: 'var(--text-muted)' }}
                              aria-label={`Delete ${entry.food_name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
      )}

      {/* Food Picker Modal */}
      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={creatingCustom ? 'Create Custom Food' : selectedFood ? selectedFood.name : 'Add Food'}
        subtitle={
          creatingCustom
            ? 'Saved to your Supabase account for reuse forever.'
            : selectedFood
              ? `Per ${selectedFood.servingLabel}: ${selectedFood.calories} kcal · P ${selectedFood.protein_g}g · C ${selectedFood.carbs_g}g · F ${selectedFood.fats_g}g`
              : `${allFoods.length} Indian & gym foods ready to search.`
        }
        maxWidthClass="max-w-2xl"
      >
        {creatingCustom ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Food Name
                </span>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g., Homemade Paneer Wrap"
                  className="min-h-[44px] w-full rounded-xl border px-3 text-sm"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Serving Unit
                </span>
                <input
                  type="text"
                  value={customServing}
                  onChange={(e) => setCustomServing(e.target.value)}
                  placeholder="e.g., 100g, 1 piece, 1 scoop"
                  className="min-h-[44px] w-full rounded-xl border px-3 text-sm"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <NumField label="Calories" value={customCal} onChange={setCustomCal} placeholder="kcal" />
              <NumField label="Protein (g)" value={customP} onChange={setCustomP} placeholder="0" />
              <NumField label="Carbs (g)" value={customC} onChange={setCustomC} placeholder="0" />
              <NumField label="Fats (g)" value={customF} onChange={setCustomF} placeholder="0" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreatingCustom(false)}
                className="min-h-[44px] rounded-xl border px-4 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleCreateCustom()}
                className="min-h-[44px] rounded-xl px-5 text-xs font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent-emerald)' }}
              >
                {saving ? 'Saving...' : 'Save Custom Food'}
              </button>
            </div>
          </div>
        ) : selectedFood ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Meal type">
              {MEAL_TYPES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMealType(m)}
                  aria-pressed={mealType === m}
                  className="min-h-[40px] rounded-xl border px-3.5 text-xs font-medium"
                  style={
                    mealType === m
                      ? { backgroundColor: 'var(--accent-emerald-soft)', borderColor: 'var(--accent-emerald-border)', color: 'var(--accent-emerald-text)' }
                      : { backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }
                  }
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {isGramsMode ? `Amount (${baseUnit})` : `Amount (× ${selectedFood.servingLabel})`}
                </span>
                {baseUnit && (
                  <div
                    className="inline-flex rounded-lg border p-0.5 text-[11px]"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setAmountMode('grams')
                        setQuantityInput('')
                      }}
                      className="rounded-md px-2.5 py-1 font-medium"
                      style={
                        isGramsMode
                          ? { backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }
                          : { color: 'var(--text-muted)' }
                      }
                    >
                      {baseUnit}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAmountMode('servings')
                        setQuantityInput('')
                      }}
                      className="rounded-md px-2.5 py-1 font-medium"
                      style={
                        !isGramsMode
                          ? { backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }
                          : { color: 'var(--text-muted)' }
                      }
                    >
                      × 100{baseUnit}
                    </button>
                  </div>
                )}
              </div>
              <input
                type="number"
                inputMode="decimal"
                step={isGramsMode ? '5' : '0.25'}
                min="0"
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                placeholder={isGramsMode ? `e.g., 150 ${baseUnit}` : 'e.g., 1, 1.5, 2'}
                autoFocus
                aria-label={isGramsMode ? `Amount in ${baseUnit}` : 'Serving count'}
                className="tabular-nums min-h-[48px] w-full rounded-xl border px-3.5 text-base font-semibold"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            {previewMacros && parsedQty > 0 && (
              <div className="grid grid-cols-4 gap-2 rounded-xl border p-3 text-center" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}>
                <div>
                  <span className="block text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Kcal</span>
                  <span className="tabular-nums text-sm font-semibold">{previewMacros.calories}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Protein</span>
                  <span className="tabular-nums text-sm font-semibold" style={{ color: 'var(--accent-emerald-text)' }}>{previewMacros.protein_g}g</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Carbs</span>
                  <span className="tabular-nums text-sm font-semibold">{previewMacros.carbs_g}g</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Fats</span>
                  <span className="tabular-nums text-sm font-semibold">{previewMacros.fats_g}g</span>
                </div>
              </div>
            )}

            <div className="flex justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedFood(null)}
                className="min-h-[44px] rounded-xl border px-4 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                Change Food
              </button>
              <button
                type="button"
                disabled={saving || parsedQty <= 0}
                onClick={() => void handleSaveEntry()}
                className="min-h-[44px] rounded-xl px-5 text-xs font-semibold text-white disabled:opacity-45"
                style={{ backgroundColor: 'var(--accent-emerald)' }}
              >
                {saving ? 'Adding...' : `Add to ${mealType}`}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search roti, paneer, egg, whey, dal..."
                aria-label="Search foods"
                autoFocus
                className="min-h-[44px] w-full rounded-xl border pl-9 pr-3 text-sm"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            {/* Category pills */}
            <div className="scroll-x-contain flex gap-1.5 overflow-x-auto pb-1">
              {(['All', ...FOOD_CATEGORIES] as const).map((cat) => {
                const active = category === cat
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className="shrink-0 min-h-[36px] rounded-full border px-3 text-[11px] font-medium whitespace-nowrap"
                    style={
                      active
                        ? { backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }
                        : { borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
                    }
                  >
                    {cat}
                  </button>
                )
              })}
            </div>

            {/* 1-tap instant custom create */}
            {query.trim().length > 0 && !exactExists && (
              <button
                type="button"
                onClick={() => {
                  setCustomName(query.trim())
                  setCustomServing('100g')
                  setCustomCal('')
                  setCustomP('')
                  setCustomC('')
                  setCustomF('')
                  setCreatingCustom(true)
                }}
                className="flex min-h-[46px] w-full items-center gap-2 rounded-xl border border-dashed px-3.5 text-left text-xs font-medium"
                style={{
                  borderColor: 'var(--accent-emerald-border)',
                  backgroundColor: 'var(--accent-emerald-soft)',
                  color: 'var(--accent-emerald-text)',
                }}
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Create &quot;{query.trim()}&quot;</span>
              </button>
            )}

            {/* Food list */}
            <div className="divide-y rounded-xl border" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredFoods.length === 0 ? (
                <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  No matching foods found. Use Create above to save it to your account.
                </div>
              ) : (
                filteredFoods.map((food) => (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => {
                      setSelectedFood(food)
                      setAmountMode(detectBaseUnit(food.servingLabel) ? 'grams' : 'servings')
                      setQuantityInput('')
                    }}
                    className="cv-row flex min-h-[54px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <div className="min-w-0">
                      <span className="block truncate text-sm font-medium">{food.name}</span>
                      <span className="tabular-nums block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {food.servingLabel} · P {food.protein_g}g · C {food.carbs_g}g · F {food.fats_g}g
                      </span>
                    </div>
                    <span className="tabular-nums shrink-0 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      {food.calories} kcal
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </section>
  )
})

function MacroTile({
  label,
  value,
  unit,
  target,
  accent,
}: {
  label: string
  value: number
  unit: string
  target?: number | null
  accent?: boolean
}) {
  const pct = target && target > 0 ? Math.min(100, Math.round((value / target) * 100)) : null
  return (
    <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}>
      <span className="block text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
        {label}
      </span>
      <div className="tabular-nums mt-0.5 flex items-baseline gap-1">
        <span className="text-sm font-semibold" style={accent ? { color: 'var(--accent-emerald-text)' } : undefined}>
          {value}
        </span>
        <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {target ? `/ ${target}${unit}` : unit}
        </span>
      </div>
      {pct !== null && (
        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
          <div
            className="h-full origin-left rounded-full transition-transform"
            style={{
              transform: `scaleX(${pct / 100})`,
              backgroundColor: accent ? 'var(--accent-emerald)' : 'var(--text-muted)',
            }}
          />
        </div>
      )}
    </div>
  )
}

function NumField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (next: string) => void
  placeholder: string
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
        {label}
      </span>
      <input
        type="number"
        inputMode="decimal"
        min="0"
        step="0.1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="tabular-nums min-h-[44px] w-full rounded-xl border px-3 text-sm"
        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
      />
    </label>
  )
}
