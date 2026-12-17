"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface DonutMenuItem {
  id: string;
  name: string;
  subtitle?: string;
  description: string;
  glazeColor: string;
  accentColor: string;
  finishValue: string;
}

export interface DonutPourMenuProps {
  items?: DonutMenuItem[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (id: string) => void;
  donutSrc?: string;
  className?: string;
}

export const DEFAULT_DONUT_ITEMS: DonutMenuItem[] = [
  {
    id: "berre-doughnut",
    name: "The Berré Doughnut",
    subtitle: "Signature · Chocolate & Berries",
    description:
      "Our signature gluten-free chocolate-and-berry creations. A beautiful interplay of chocolate, berries, textures and flavours.",
    glazeColor: "#4b1f14",
    accentColor: "#a80c17",
    finishValue: "The Berré Doughnut",
  },
  {
    id: "original-berre",
    name: "The Original Berré",
    subtitle: "White & Dark Chocolate · Berries",
    description:
      "Silky white chocolate, rich dark chocolate, and fresh strawberries, raspberries, blueberries & cranberries.",
    glazeColor: "#783a24",
    accentColor: "#f3e6d6",
    finishValue: "The Original Berré",
  },
  {
    id: "midnight-noir",
    name: "Midnight Noir",
    subtitle: "100% Dark Chocolate · Tart Berries",
    description:
      "100% dark chocolate couverture ganache paired with the bright tartness of fresh orchard berries.",
    glazeColor: "#24120e",
    accentColor: "#8b1e24",
    finishValue: "Midnight Noir",
  },
];

export function DonutPourMenu({
  items = DEFAULT_DONUT_ITEMS,
  defaultValue,
  value,
  onValueChange,
  donutSrc = "/assets/chocolate-donut-hero.svg",
  className,
}: DonutPourMenuProps) {
  const [inner, setInner] = React.useState(defaultValue ?? items[0]?.id);
  const selectedId = value ?? inner;
  const selected = items.find((i) => i.id === selectedId) ?? items[0];
  const reduce = useReducedMotion() ?? false;
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const btns = React.useRef<(HTMLButtonElement | null)[]>([]);

  const select = (item: DonutMenuItem) => {
    if (item.id === selectedId) return;
    if (value === undefined) setInner(item.id);
    onValueChange?.(item.id);

    const matchBtn = document.querySelector<HTMLButtonElement>(
      `#finish-options .pill-btn[data-finish="${item.finishValue}"]`,
    );
    matchBtn?.click();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const i = items.findIndex((it) => it.id === selectedId);
    let n = -1;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") n = (i + 1) % items.length;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") n = (i - 1 + items.length) % items.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = items.length - 1;
    if (n < 0) return;
    e.preventDefault();
    select(items[n]);
    btns.current[n]?.focus();
  };

  return (
    <div
      className={cn(
        "relative grid w-full items-center gap-5 rounded-[32px] bg-[#f6f1ea] p-4 text-[#121010] sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] sm:gap-10 sm:p-10",
        className,
      )}
    >
      <div
        role="radiogroup"
        aria-label="Signature Donut Menu"
        onKeyDown={onKeyDown}
        className="grid grid-cols-1 gap-1.5 sm:flex sm:flex-col sm:gap-2"
      >
        {items.map((it, i) => {
          const active = it.id === selected?.id;
          return (
            <button
              key={it.id}
              ref={(el) => {
                btns.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onPointerEnter={(e) => e.pointerType === "mouse" && select(it)}
              onFocus={() => select(it)}
              onClick={() => select(it)}
              className="group relative rounded-2xl px-4 py-3.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#a80c17]/60 sm:px-6 sm:py-5"
            >
              {active && (
                <motion.span
                  layoutId={`${uid}-pill`}
                  className="absolute inset-0 rounded-2xl bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_0_0_1px_rgba(168,12,23,0.22),0_12px_28px_-14px_rgba(18,16,16,0.22)]"
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative flex flex-col">
                <span
                  className={cn(
                    "text-[20px] leading-tight font-medium tracking-[-0.025em] transition-colors duration-300 sm:text-[30px] sm:leading-[1.12]",
                    active ? "text-[#121010]" : "text-[#121010]/45 group-hover:text-[#121010]/75",
                  )}
                >
                  {it.name}
                </span>
                {it.subtitle && (
                  <span
                    className={cn(
                      "mt-1 text-[12px] tracking-tight transition-colors duration-300 sm:text-[13px]",
                      active ? "text-[#a80c17]" : "text-[#121010]/55",
                    )}
                  >
                    {it.subtitle}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="relative flex aspect-[9/10] w-full flex-col items-center justify-center overflow-hidden rounded-[26px] bg-[radial-gradient(80%_65%_at_50%_40%,#fffdf9_0%,#f4e6d6_48%,#e5cbb0_85%,#d8b897_100%)] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),inset_0_0_0_1px_rgba(120,75,35,0.1),0_30px_60px_-30px_rgba(70,35,18,0.35)]">
        {/* Glaze pour stream */}
        {!reduce && selected && (
          <motion.div
            key={`stream-${selected.id}`}
            initial={{ scaleY: 0, opacity: 0.95 }}
            animate={{ scaleY: [0, 1, 1, 0], opacity: [0.95, 0.95, 0.85, 0] }}
            transition={{ duration: 1.05, times: [0, 0.25, 0.72, 1], ease: "easeInOut" }}
            style={{
              originY: 0,
              background: `linear-gradient(to bottom, ${selected.glazeColor}, ${selected.accentColor})`,
            }}
            className="pointer-events-none absolute top-0 left-1/2 z-10 h-[44%] w-2.5 -translate-x-1/2 rounded-b-full blur-[0.4px]"
          />
        )}

        <AnimatePresence mode="popLayout">
          {selected && (
            <motion.div
              key={selected.id}
              initial={
                reduce
                  ? { opacity: 0 }
                  : { x: 220, rotate: 18, scale: 0.9, opacity: 0 }
              }
              animate={
                reduce
                  ? { opacity: 1 }
                  : { x: 0, rotate: 0, scale: 1, opacity: 1 }
              }
              exit={
                reduce
                  ? { opacity: 0 }
                  : { x: -240, y: 120, rotate: -34, opacity: 0, scale: 0.88 }
              }
              transition={
                reduce
                  ? { duration: 0.25 }
                  : { type: "spring", stiffness: 260, damping: 22 }
              }
              className="relative z-20 flex w-full max-w-[290px] flex-col items-center"
            >
              <img
                src={donutSrc}
                alt={selected.name}
                className="h-auto w-full drop-shadow-[0_24px_30px_rgba(58,30,14,0.32)] select-none"
              />
              <div
                aria-hidden="true"
                className="mt-2 h-4 w-[70%] rounded-full bg-[radial-gradient(closest-side,rgba(70,35,18,0.28),transparent)]"
              />
            </motion.div>
          )}
        </AnimatePresence>

        <p aria-live="polite" className="sr-only">
          {selected ? `${selected.name}: ${selected.description ?? selected.subtitle ?? ""}` : ""}
        </p>
      </div>
    </div>
  );
}

export default DonutPourMenu;
