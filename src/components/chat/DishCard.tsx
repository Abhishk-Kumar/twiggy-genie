"use client";

import { VegDot } from "@/components/indicators";
import { Card } from "@/components/ui/Card";

interface DishCardProps {
  dish: {
    id: string;
    name: string;
    restaurant_id?: string;
    restaurant_name?: string;
    restaurant_open?: boolean;
    cuisine?: string;
    veg_type: string;
    jain_friendly?: boolean;
    spice_level: number;
    allergens: string[];
    price: number;
    prep_minutes?: number;
    rating?: number;
    eta_minutes?: number;
    distance_km?: number;
    safe_for_you?: boolean;
    unsafe_reasons?: string[];
  };
  onAdd?: () => void;
  constraints?: { max_total?: number; allergens?: string[]; within_minutes?: number };
}

function dishCategoryKey(dish: DishCardProps['dish']): 'biryani' | 'noodles' | 'dosa' | 'paneer' | 'veg' {
  const n = (dish.name ?? '').toLowerCase();
  const c = (dish.cuisine ?? '').toLowerCase();
  const hay = n + ' ' + c;
  if (/biryani|rice|pulao/.test(hay)) return 'biryani';
  if (/noodle|chow|chinese/.test(hay)) return 'noodles';
  if (/dosa|idli|uttapam|south indian/.test(hay)) return 'dosa';
  if (/paneer|north indian|punjabi/.test(hay)) return 'paneer';
  return 'veg';
}

function dishImage(dish: DishCardProps['dish']): string {
  // One thumbnail per dish category instead of the same image on every card.
  switch (dishCategoryKey(dish)) {
    case 'biryani': return '/images/dish-2.jpg';
    case 'noodles': return '/images/dish-1.jpg';
    case 'dosa': return '/images/dish-2.jpg';
    case 'paneer': return '/images/dish-1.jpg';
    default: return '/images/dish-1.jpg';
  }
}

function hasPeanut(dish: DishCardProps['dish']): boolean {
  return (dish.allergens ?? []).some((a) => a.toLowerCase() === 'peanut');
}

export function DishCard({ dish, onAdd, constraints }: DishCardProps) {
  const unsafe = !dish.safe_for_you && dish.safe_for_you !== undefined;
  const peanutFree = constraints?.allergens?.some((a) => a.toLowerCase() === 'peanut') && !hasPeanut(dish);

  return (
    <Card bordered shadow className="overflow-hidden flex flex-col h-[112px]">
      <div className="flex items-start gap-3 p-2 h-full">
        <div className="shrink-0">
          <img
            src={dishImage(dish)}
            alt={dish.name}
            className="w-24 h-24 shrink-0 rounded-lg object-cover border border-line bg-cream-card"
          />
        </div>
        <div className="flex-1 min-w-0 flex flex-col">
          <h4 className="font-display text-sm text-ink leading-tight overflow-hidden whitespace-nowrap text-ellipsis">
            {dish.name}
          </h4>
          <div className="mt-0.5 flex items-center gap-1 overflow-hidden whitespace-nowrap text-ellipsis text-xs text-ink-soft">
            <VegDot vegType={dish.veg_type} size={8} />
            {dish.restaurant_name && (
              <span className="overflow-hidden whitespace-nowrap text-ellipsis">{dish.restaurant_name}</span>
            )}
            {dish.rating != null && <span>· {Number(dish.rating)} rating</span>}
            {dish.eta_minutes != null && <span>· {dish.eta_minutes} min</span>}
          </div>
          <div className="mt-auto flex items-baseline justify-between gap-2">
            <span className="font-mono text-sm text-ink">₹{dish.price}</span>
            <div className="flex items-center gap-1.5">
              {constraints && (
                <>
                  {dish.spice_level > 0 && (
                    <span className="text-[10px] font-mono rounded bg-line-strong px-1 py-0.5 text-ink-soft border border-line/30">
                      🌶{dish.spice_level}
                    </span>
                  )}
                  {peanutFree && (
                    <span className="text-[10px] font-mono rounded bg-green-soft px-1 py-0.5 text-green border border-green/30">
                      peanut-free
                    </span>
                  )}
                </>
              )}
            </div>
            <button
              type="button"
              disabled={unsafe || !onAdd}
              onClick={onAdd}
              className={`w-[72px] py-1.5 rounded-md text-xs font-medium text-center transition-colors ${
                unsafe || !onAdd
                  ? "border border-line-strong text-ink-soft bg-paper-deep hover:bg-paper-deep disabled:cursor-not-allowed"
                  : "bg-forest text-cream hover:bg-green active:bg-green"
              }`}
              aria-label={unsafe ? "Unsafe for your profile" : `Add ${dish.name} to cart`}
            >
              Add
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}
