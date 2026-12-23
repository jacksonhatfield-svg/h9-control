import { useState } from "react";
import { cn } from "../smoothui/cn";
import MotionSwitch from "../smoothui/components/motion-switch";
import { FACTS, SOURCES, WEEK } from "../data/sample";
import { useStore } from "../data/store";
import { ViewHeader } from "./view-header";

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const parts = (minutes: number) => [Math.floor(minutes / 60), minutes % 60] as const;
const short = (minutes: number) => {
  const [hours, rest] = parts(minutes);
  return [hours && `${hours} h`, (rest || !hours) && `${rest} min`].filter(Boolean).join(" ");
};

function Duration({ minutes }: { minutes: number }) {
  const [hours, rest] = parts(minutes);
  return (
    <span className="tabular-nums">
      {hours ? (
        <>
          {hours}
          <span className="mr-2 ml-1 text-lg">h</span>
        </>
      ) : null}
      {rest}
      <span className="ml-1 text-lg">min</span>
    </span>
  );
}

const FILL = ["bg-music", "bg-podcasts", "bg-other"] as const;
const PLOT = 196;

/** A week on this Mac. Point at a day, or choose it, to see that day alone. */
export function ListeningView() {
  const { live, pair } = useStore();
  const week = WEEK[pair.value];
  const [chosen, setChosen] = useState<number | null>(null);
  const [pointed, setPointed] = useState<number | null>(null);
  const shown = pointed ?? chosen;
  const day = shown === null ? null : week[shown];
  const minutes = day ? day.minutes : SOURCES.map((_, source) => sum(week.map((one) => one.minutes[source] ?? 0)));
  const total = sum(minutes);
  const tallest = Math.max(...week.map((one) => sum(one.minutes)));

  return (
    <div className="flex h-(--panel-height) flex-col" data-slot="listening-view">
      <ViewHeader title="Listening" />
      <div className="mx-6 mt-5">
        <p className="text-muted-foreground text-xs">{day ? day.name : "Last seven days"}</p>
        <MotionSwitch className="-ml-0.5 font-light text-3xl" preset="drum" scene={total}>
          <p>{total === 0 ? "Nothing" : <Duration minutes={total} />}</p>
        </MotionSwitch>
      </div>

      {/* One plate: the week, then what it was made of. */}
      <div className="mx-6 mt-4 rounded-xl bg-card shadow-plate">
        <div className="flex justify-between px-4 pt-4" data-slot="week" onPointerLeave={() => setPointed(null)}>
          {week.map((one, index) => {
            const all = sum(one.minutes);
            const faded = shown !== null && shown !== index;
            return (
              <button
                aria-label={`${one.name}, ${all ? short(all) : "nothing"}`}
                aria-pressed={chosen === index}
                className="focus-ring flex w-9 flex-col rounded-sm outline-none"
                key={one.name}
                onClick={() => setChosen(chosen === index ? null : index)}
                onPointerEnter={(event) => event.pointerType !== "touch" && setPointed(index)}
                type="button"
              >
                <span
                  className={cn("flex w-full flex-col-reverse gap-0.5 transition-opacity", faded && "opacity-30")}
                  style={{ height: PLOT }}
                >
                  {all === 0 ? <span className="h-px w-full bg-input" /> : null}
                  {one.minutes.map((value, source) =>
                    value ? (
                      <span
                        className={cn("w-full first:rounded-b-[2px] last:rounded-t-[4px]", FILL[source])}
                        key={SOURCES[source]}
                        style={{ height: (value / tallest) * (PLOT - 4) }}
                      />
                    ) : null
                  )}
                </span>
                <span
                  className={cn(
                    "state-transition flex h-9 items-center justify-center text-xs",
                    shown === index ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {one.name === "Today" ? "Today" : one.short}
                </span>
              </button>
            );
          })}
        </div>
        <dl data-slot="sources">
          {SOURCES.map((source, index) => (
            <div className="flex h-10 items-center border-border border-t px-4" key={source}>
              <dt className="flex items-center gap-3">
                <span aria-hidden="true" className={cn("size-2.5 rounded-[3px]", FILL[index])} />
                {source}
              </dt>
              <dd className="ml-auto text-muted-foreground tabular-nums">{short(minutes[index] ?? 0)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <dl className="mx-6 mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl plate" data-slot="facts">
        {FACTS[pair.value].map(({ label, value }) => (
          <div className="bg-card px-4 pt-2.5 pb-3" key={label}>
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="mt-0.5">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mx-6 mt-auto mb-6 text-muted-foreground text-xs">{live ? "Sample figures. Counting starts in a later build" : `${pair.label}, on this Mac only`}
      </p>
    </div>
  );
}
