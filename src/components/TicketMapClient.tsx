"use client";

import dynamic from "next/dynamic";

import type { LocationPoint } from "@/lib/analytics";

const Inner = dynamic(() => import("./TicketMap"), { ssr: false, loading: () => <div className="h-[340px] rounded-2xl border border-border bg-card" /> });

export function TicketMapClient(props: { points: LocationPoint[]; selectedKey: string | null; onSelect: (key: string) => void }) {
  return <Inner {...props} />;
}
