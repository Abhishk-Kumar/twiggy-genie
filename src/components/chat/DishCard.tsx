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
}

function dishImage(dish: DishCardProps['dish']): string {
  // One thumbnail per dish category instead of the same biryani everywhere.
  const vt = dish.veg_type;
  if (vt === 'nonveg') return '/images/dish-2.jpg';
  return '/images/dish-1.jpg';
}

export function DishCard({ dish, onAdd }: DishCardProps) {
  const unsafe = !dish.safe_for_you && dish.safe_for_you !== undefined;
  return (
    <Card bordered shadow className="overflow-hidden flex flex-col">
      <div className="flex items-start gap-3 p-3">
        <div className="shrink-0">
          <img
            src={dishImage(dish)}
            alt={dish.name}
            className="w-44 h-32 rounded-xl object-cover border border-line bg-cream-card"
          />
        </div>
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex items-start gap-2 mb-1">
            <h4 className="font-display text-sm text-ink leading-tight">{dish.name}</h4>
            {unsafe && (
              <span className="shrink-0 text-[10px] font-mono border border-danger/30 bg-danger-soft text-danger rounded px-1.5 py-0.5">
                Unsafe for you
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft mb-2">
            <VegDot vegType={dish.veg_type} size={9} />
            {dish.restaurant_name && <span>{dish.restaurant_name}</span>}
            {dish.restaurant_open === false && <span>· closed</span>}
            {dish.cuisine && <span>· {dish.cuisine}</span>}
            {dish.price != null && <span>· ₹{dish.price}</span>}
          </div>
          <div className="flex items-center gap-3 text-[10px] text-ink-faint mb-2">
            {dish.eta_minutes != null && <span>{dish.eta_minutes} min</span>}
            {dish.prep_minutes != null && <span>· prep {dish.prep_minutes} min</span>}
            {dish.rating != null && <span>· {dish.rating} rating</span>}
          </div>
          {dish.unsafe_reasons && dish.unsafe_reasons.length > 0 && unsafe && (
            <p className="mt-0.5 text-[10px] text-danger">{dish.unsafe_reasons.join(' · ')}</p>
          )}
        </div>
      </div>
      <div className="flex justify-end px-3 pb-2">
        <button
          type="button"
          disabled={unsafe || !onAdd}
          onClick={onAdd}
          className={`w-[90px] py-1.5 rounded-md text-xs font-medium text-center transition-colors ${
            unsafe || !onAdd
              ? "border border-line-strong text-ink-soft bg-paper-deep hover:bg-paper-deep disabled:cursor-not-allowed"
              : "bg-forest text-cream hover:bg-green active:bg-green"
          }`}
          aria-label={unsafe ? "Unsafe for your profile" : `Add ${dish.name} to cart`}
        >
          Add
        </button>
      </div>
    </Card>
  );
}
