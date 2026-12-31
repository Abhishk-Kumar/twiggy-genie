"use client";

import { VegDot } from "@/components/indicators";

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
}

export function DishCard({ dish }: DishCardProps) {
  const unsafe = !dish.safe_for_you && dish.safe_for_you !== undefined;
  return (
    <div className="rounded-lg border border-line bg-cream-card p-3">
      <div className="flex items-start gap-2 mb-1">
        <h4 className="font-display text-sm text-ink leading-tight">{dish.name}</h4>
        {unsafe && (
          <span className="shrink-0 text-[10px] font-mono border border-danger/30 bg-danger-soft text-danger rounded px-1 py-0.5">
            Unsafe for you
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 text-xs text-ink-soft mb-1">
        <VegDot vegType={dish.veg_type} size={9} />
        {dish.restaurant_name && <span>{dish.restaurant_name}</span>}
        {dish.restaurant_open === false && <span>· closed</span>}
        {dish.cuisine && <span>· {dish.cuisine}</span>}
        {dish.price != null && <span>· ₹{dish.price}</span>}
      </div>
      <div className="flex items-center gap-3 text-[10px] text-ink-faint">
        {dish.eta_minutes != null && <span>{dish.eta_minutes} min</span>}
        {dish.prep_minutes != null && <span>· prep {dish.prep_minutes} min</span>}
        {dish.rating != null && <span>· {dish.rating} rating</span>}
      </div>
      {dish.unsafe_reasons && dish.unsafe_reasons.length > 0 && unsafe && (
        <p className="mt-1 text-[10px] text-danger">{dish.unsafe_reasons.join(", ")}</p>
      )}
    </div>
  );
}
