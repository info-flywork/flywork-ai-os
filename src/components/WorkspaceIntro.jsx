"use client";
import { usePathname } from "next/navigation";
import { panelNav, profileNav } from "@/components/panelNav";
import { LayoutDashboard } from "lucide-react";

const descriptions = {
  "/": "Ekibin gündemi, bekleyen işler ve şirketin genel görünümü.",
  "/is-takibi": "Öncelikleri belirleyin, işleri planlayın ve ekibin ilerleyişini izleyin.",
  "/urunler": "Ürünlerinize, dosyalarınıza ve geliştirme süreçlerine tek yerden ulaşın.",
  "/izin": "İzin bakiyelerini ve talepleri birlikte değerlendirin.",
  "/harcama": "Kart hareketlerini inceleyin, faturaları eşleştirin ve dönem raporlarını alın.",
  "/prim": "Ekip performansını ve prim ödemelerini takip edin.",
  "/teknoloji": "Aboneliklerinizi, yenileme tarihlerini ve düzenli maliyetleri yönetin.",
  "/kullanicilar": "Ekip üyelerinin hesaplarını ve erişimlerini yönetin.",
  "/ayarlar": "Çalışma alanınızı ve şirket tercihlerini düzenleyin.",
  "/otomasyon": "Bağlantıları kontrol edin ve otomatik işlemleri takip edin.",
  "/bildirimler": "İlgilenmeniz gereken gelişmeleri gözden geçirin.",
  "/oneri": "Fikirlerinizi paylaşın ve ekibin geri bildirimlerini takip edin.",
  "/flywork-chat": "Ekibinizle konuşun, dosya paylaşın ve birlikte çalışın.",
  "/flywork-giderleri": "Şirket giderlerini ve ödeme kayıtlarını inceleyin.",
};
export default function WorkspaceIntro() {
  const pathname = usePathname();
  const root = "/" + (pathname.split("/")[1] || "");
  const item = [...panelNav, ...profileNav].find((entry) => entry.path === root);
  const Icon = item?.icon ?? LayoutDashboard;
  return <section className="workspace-intro">
    <div className="workspace-intro-icon"><Icon size={30} strokeWidth={1.5} /></div>
    <div><p className="workspace-eyebrow">FLYWORK ÇALIŞMA ALANI</p><h1>{item?.name ?? (root === "/bildirimler" ? "Bildirimler" : "Çalışma alanı")}</h1><p className="workspace-description">{descriptions[root] ?? "Kayıtları inceleyin ve işlemlerinizi yönetin."}</p></div>
  </section>;
}
