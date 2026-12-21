import Link from "next/link";
import { ArrowUpRight, Bell, CheckCircle2, ClipboardCheck, TriangleAlert } from "lucide-react";
import TeamTime from "@/components/dashboard/TeamTime";
import Overview from "@/components/dashboard/Overview";

function waitLabel(hours) {
  if (hours < 1) return "1 saatten az";
  if (hours < 24) return `${hours} saat`;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return rest ? `${days} gün ${rest} saat` : `${days} gün`;
}

function TaskRow({ href, title, meta, aside, tone = "plain" }) {
  const toneClass = tone === "red" ? "bg-red-50" : tone === "orange" ? "bg-orange-50" : tone === "today" ? "bg-amber-50" : "";
  return (
    <li className={`border-b border-slate-100 last:border-b-0 ${toneClass}`}>
      <Link href={href} className="flex items-center gap-3 px-1 py-3">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-slate-900">{title}</span>
          <span className="block truncate text-sm text-slate-500">{meta}</span>
        </span>
        <span className={`shrink-0 text-sm font-semibold ${tone === "red" ? "text-red-700" : tone === "orange" ? "text-orange-700" : "text-slate-600"}`}>{aside}</span>
      </Link>
    </li>
  );
}

function Queue({ title, href, icon, children, empty }) {
  return (
    <section className="panel-card min-w-0">
      <h2>
        <Link href={href} className="flex items-center gap-2 text-sm font-semibold text-slate-900 hover:text-emerald-800">
          {icon}{title}<ArrowUpRight size={16} className="ml-auto text-slate-400"/>
        </Link>
      </h2>
      {children.length ? <ul className="mt-3 max-h-72 overflow-auto">{children}</ul> : (
        <p className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 text-sm text-slate-500">
          <CheckCircle2 className="shrink-0 text-emerald-600" size={16}/>{empty}
        </p>
      )}
    </section>
  );
}

export default function TaskHome({ pulse, alertCount, name }) {
  return (
    <>
      <Overview name={name} alertCount={alertCount} counts={pulse.counts}/>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Queue title="Kontrol sırası" href="/is-takibi?filtre=kontrol" icon={<ClipboardCheck size={18} className="text-blue-600"/>} empty="Kontrol bekleyen iş yok.">
          {pulse.reviewQueue.map((task) => (
            <TaskRow key={task.id} href={`/is-takibi?filtre=kontrol&kart=${task.id}`} title={task.title} meta={`${task.assignees} · ${task.product}`} aside={waitLabel(task.hours)} tone={task.tone}/>
          ))}
        </Queue>
        <Queue title="Geciken işler" href="/is-takibi?filtre=geciken" icon={<TriangleAlert size={18} className="text-rose-600"/>} empty="Geciken iş yok.">
          {pulse.overdueList.map((task) => (
            <TaskRow key={task.id} href={`/is-takibi?filtre=geciken&kart=${task.id}`} title={task.title} meta={`${task.assignees} · ${task.column}`} aside={`${task.days} gün`} tone="red"/>
          ))}
        </Queue>
        <Queue title="Görev bildirimleri" href="/bildirimler" icon={<Bell size={18} className="text-violet-600"/>} empty="Görev bildirimi yok.">
          {pulse.notices.map((notice) => (
            <TaskRow key={notice.key} href={notice.href} title={notice.title} meta={notice.body} aside=""/>
          ))}
        </Queue>
      </div>
      <TeamTime today={pulse.today} people={pulse.team.map(({userId, name}) => ({userId, name}))} entries={pulse.timeLog ?? []}/>
    </>
  );
}
