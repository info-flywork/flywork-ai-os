"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { dayReport, formatWorkDuration, shiftIsoDate } from "@/lib/workTime";

function dayLabel(iso) {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
    weekday: "long",
  }).format(new Date(`${iso}T12:00:00Z`));
}

export default function TeamTime({ today, people, entries }) {
  const earliest = shiftIsoDate(today, -120);
  const [day, setDay] = useState(today);
  const report = useMemo(() => dayReport(people, entries, day, new Date()), [people, entries, day]);
  const total = report.reduce((sum, person) => sum + person.minutes, 0);
  const worked = report.filter((person) => person.minutes > 0).length;

  function move(step) {
    const next = shiftIsoDate(day, step);
    if (next < earliest || next > today) return;
    setDay(next);
  }

  if (!people.length) {
    return (
      <section className="panel-card mt-4 flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 font-semibold"><Users size={19} className="text-emerald-700"/>Ekip durumu</h2>
        <p className="text-sm text-slate-500">Ekip listesi boş.</p>
      </section>
    );
  }

  return (
    <section className="panel-card mt-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold"><Users size={19} className="text-emerald-700"/>Ekip durumu</h2>
          <p className="mt-1 text-sm text-slate-500">{worked} / {people.length} kişi çalıştı · {formatWorkDuration(total)}</p>
        </div>
        <div className="flex max-w-full items-center gap-1">
          <button type="button" className="btn-secondary px-2" aria-label="Önceki gün" disabled={day <= earliest} onClick={() => move(-1)}>
            <ChevronLeft size={16} />
          </button>
          <input
            type="date"
            className="field min-w-0 w-40"
            aria-label="Gün seç"
            min={earliest}
            max={today}
            value={day}
            onChange={(event) => {
              const next = event.target.value;
              if (next && next >= earliest && next <= today) setDay(next);
            }}
          />
          <button type="button" className="btn-secondary px-2" aria-label="Sonraki gün" disabled={day >= today} onClick={() => move(1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <p className="mb-3 text-sm font-medium text-slate-700">{dayLabel(day)}{day === today ? " · bugün" : ""}</p>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {report.map((person) => (
          <li key={person.userId} className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50/80 p-3">
            <div className="flex items-center justify-between gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                {person.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toLocaleUpperCase("tr")}
              </span>
              <span className="flex-1 truncate text-sm font-semibold text-slate-900" title={person.name}>{person.name}</span>
              <span className={`shrink-0 text-sm font-semibold ${person.minutes > 0 ? "text-emerald-700" : "text-slate-500"}`}>
                {formatWorkDuration(person.minutes)}
                {person.running ? " · sürüyor" : ""}
              </span>
            </div>
            {person.stints.length === 0 ? (
              <p className="ml-12 -mt-1 text-xs text-slate-500">Kayıt yok</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {person.stints.map((stint, index) => (
                  <li key={`${stint.taskId ?? stint.title}-${stint.from}-${index}`} className="flex flex-wrap items-center gap-2 text-xs">
                    {stint.taskId ? (
                      <Link href={`/is-takibi?kart=${stint.taskId}`} className="min-w-20 flex-1 truncate text-slate-700 hover:underline">
                        {stint.title}
                      </Link>
                    ) : (
                      <span className="min-w-20 flex-1 truncate text-slate-700">{stint.title}</span>
                    )}
                    <span className="shrink-0 text-slate-400">{stint.from}–{stint.running ? "şimdi" : stint.to}</span>
                    <span className="shrink-0 text-right text-slate-600">{formatWorkDuration(stint.minutes)}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
