"use client";

import {
  Ban,
  CalendarDays,
  CheckCheck,
  Clock,
  ListChecks,
  PiggyBank,
  PlusCircle,
  SlidersHorizontal,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { MetricsCard } from "@/components/dashboard/ui";
import { inr } from "../lib/derive";
import type { RunParams } from "../utils/types";

interface Props {
  actions: number;
  byGroup: { placement: number; st_negation: number; st_harvest: number };
  unchanged: number;
  earnings: number;
  savings: number;
  params: RunParams;
  startedAt: string;
}

/** KPI grid built from the same MetricsCard and grid as the Campaign Analytics page. */
export default function Snapshot({ actions, byGroup, unchanged, earnings, savings, params, startedAt }: Props) {
  const items: { title: string; value: string; icon: LucideIcon }[] = [
    { title: "Actions taken", value: String(actions), icon: ListChecks },
    { title: "Placement bid changes", value: String(byGroup.placement), icon: SlidersHorizontal },
    { title: "Search terms negated", value: String(byGroup.st_negation), icon: Ban },
    { title: "Exact keywords added", value: String(byGroup.st_harvest), icon: PlusCircle },
    { title: "Est. savings / day", value: inr(savings), icon: PiggyBank },

  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
      {items.map((item, i) => (
        <MetricsCard
          key={item.title}
          title={item.title}
          value={item.value}
          icon={item.icon}
          bgColor="bg-white"
          color={i % 2 === 0 ? "bg-ocean-300" : "bg-gold-400"}
          className="animate-fadeIn"
        />
      ))}
    </div>
  );
}