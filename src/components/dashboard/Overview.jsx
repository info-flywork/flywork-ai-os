import Link from "next/link";
import { ArrowRight, ArrowUpRight, Bell, CalendarDays, CalendarClock, ClipboardCheck, RotateCcw, TriangleAlert } from "lucide-react";

const tones = {
  red: ["from-[#fff0ef] border-[#f6d9d6]", "bg-[#d94350]"],
  orange: ["from-[#fff4de] border-[#f3dfb9]", "bg-[#c6620b]"],
  blue: ["from-[#e9f2ff] border-[#d2e2fb]", "bg-[#316ada]"],
  violet: ["from-[#f2ecff] border-[#e3d8fa]", "bg-[#8052ce]"],
  green: ["from-[#def7ef] border-[#bfe9da]", "bg-[#058163]"],
};

export function Metric({ href, label, value, hint, icon, tone = "green" }) {
  const [surface, accent] = tones[tone];
  const Tag = href ? Link : "article";
  return (
    <Tag href={href} className={`group min-w-0 rounded-2xl border bg-linear-to-br to-white p-3.5 shadow-xs sm:p-5 ${surface} ${href ? "transition-shadow hover:shadow-md" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`grid size-9 place-items-center rounded-xl text-white shadow-xs ${accent}`}>{icon}</span>
        {href && <ArrowUpRight aria-hidden size={17} className="text-slate-500 group-hover:text-slate-900" />}
      </div>
      <p className="mt-3 text-[13px] font-medium text-slate-700 sm:text-sm">{label}</p>
      <div className={`mt-1 font-semibold tracking-tight text-slate-950 tabular-nums ${hint ? "text-xl sm:text-2xl" : "text-3xl"}`}>{value}</div>
      {hint && <p className="mt-2 text-xs leading-5 text-slate-600">{hint}</p>}
    </Tag>
  );
}

export default function Overview({ name, alertCount, counts, employee = false }) {
  const date = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric", weekday: "long",
  }).format(new Date());
  const firstName = name?.trim().split(/\s+/)[0];
  return (
    <>
      <header className="relative mb-5 overflow-hidden rounded-3xl bg-[#00493e] text-white max-lg:mt-12">
        <svg aria-hidden="true" viewBox="0 0 800 200" className="absolute bottom-0 right-0 h-full w-auto max-w-none max-sm:-right-14" fill="none">
          <defs>
            <linearGradient id="sky" x2="1" y2=".25">
              <stop stopColor="#00493e"/><stop offset=".55" stopColor="#088470"/><stop offset="1" stopColor="#65c8ab"/>
            </linearGradient>
            <linearGradient id="mist">
              <stop stopColor="#00493e"/><stop offset=".6" stopColor="#00493e" stopOpacity="0"/>
            </linearGradient>
          </defs>
          <path fill="url(#sky)" d="M0 0h800v200H0z"/>
          <circle cx="622" cy="170" r="129" fill="#ccffe0" opacity=".11"/>
          <circle cx="622" cy="170" r="95" fill="#ccffe0" opacity=".15"/>
          <circle cx="622" cy="170" r="65" fill="#ffdf96"/>
          <path fill="#70ceb0" d="m140 200 226-78 77 25 85-35 109 41 76-37 87-18v102Z"/>
          <path fill="#2ca28a" d="m180 200 190-55 60 19 76-24 105 30 189-50v80Z"/>
          <path fill="#087a69" d="M230 200q146-83 303-28l95 28h172v-66q-70-6-157 35t-195 31Z"/>
          <path fill="#035a50" d="M468 200q110-41 197-29t135-17v46Z"/>
          <path className="max-sm:translate-y-10" d="M93 135C255 73 358 185 429 107c43-47-35-55-25-14 9 38 103 6 143-15" stroke="#d6fff5" strokeOpacity=".78" strokeWidth="1.7" strokeDasharray="5 7" strokeLinecap="round"/>
          <g className="max-sm:translate-y-10" ><g transform="translate(543 37) rotate(-8 50 30)">
            <path fill="#fff" d="M0 23 108 0 62 66 42 40Z"/>
            <path fill="#84ded1" d="M31 36 108 0 42 40 34 60Z"/>
            <path fill="#369b91" d="m34 60 8-20 10 13Z"/>
            <path fill="#e0fff9" d="M42 40 108 0 62 66Z"/>
          </g></g>
          <path fill="url(#mist)" d="M0 0h800v200H0z"/>
        </svg>
        <div className="relative flex items-start justify-between gap-3 bg-linear-to-r from-[#00493e] via-[#00493e]/65 to-transparent p-5 sm:px-8 sm:py-6 lg:via-transparent">
          <div>
            <p className="flex items-center gap-2 text-xs font-medium text-emerald-100 sm:text-sm"><CalendarDays size={16}/>{date}</p>
            <h1 className="mt-2 wrap-anywhere text-2xl font-semibold tracking-tight sm:text-3xl">Merhaba{firstName && `, ${firstName}`}</h1>
            <Link href="/is-takibi" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-[#005544] hover:bg-emerald-50">İş takibine git <ArrowRight size={16}/></Link>
          </div>
          <Link href="/bildirimler" aria-label={`Bildirimler, ${alertCount} okunmamış`} className="relative grid size-10 shrink-0 place-items-center rounded-full bg-white text-emerald-900 shadow-sm hover:bg-emerald-50">
            <Bell size={19} />
            {alertCount > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1.5 py-0.5 text-[11px] font-bold text-white">{alertCount}</span>}
          </Link>
        </div>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Metric href="/is-takibi?filtre=geciken" label="Geciken işler" value={counts.overdue} icon={<TriangleAlert size={19}/>} tone="red"/>
        <Metric href="/is-takibi?filtre=bugun" label="Bugün teslim" value={counts.dueToday} icon={<CalendarClock size={19}/>} tone="orange"/>
        <Metric href="/is-takibi?filtre=kontrol" label={employee ? "Kontrolde bekleyen" : "Kontrol bekleyen"} value={counts.review} icon={<ClipboardCheck size={19}/>} tone="blue"/>
        <Metric href="/is-takibi?filtre=revize" label="Revizedeki işler" value={counts.revision} icon={<RotateCcw size={19}/>} tone="violet"/>
      </div>
    </>
  );
}
