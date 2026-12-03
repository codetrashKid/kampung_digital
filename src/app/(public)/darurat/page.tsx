import type { Metadata } from "next";
import Icon from "@/components/Icon";
import SetupNotice from "@/components/SetupNotice";
import { isDbConfigured } from "@/lib/db";
import { groupContacts, whatsappUrl } from "@/lib/emergency";
import { getCurrentCommunity, listEmergencyContacts } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Nomor Darurat dan Penting" };

export default async function EmergencyPage() {
  if (!isDbConfigured()) return <SetupNotice message="Variabel DATABASE_URL belum diisi." />;
  try {
    const community = await getCurrentCommunity();
    if (!community) return <SetupNotice message="Lingkungan belum ditemukan." />;
    const groups = groupContacts(await listEmergencyContacts(community.id));
    return (
      <>
        <h1>Nomor Darurat dan Penting</h1>
        <p className="muted">Tekan tombol <strong>Telepon</strong> untuk langsung menghubungi.</p>
        {groups.length === 0 && <p className="empty">Belum ada nomor yang dicantumkan pengurus.</p>}
        {groups.map((g) => (
          <section key={g.value} className="section">
            <div className="section-head"><h2>{g.label}</h2></div>
            <ul className="contact-list">
              {g.items.map((c) => {
                const wa = c.has_whatsapp ? whatsappUrl(c.phone) : null;
                return (
                  <li key={c.id} className={g.value === "darurat" ? "contact urgent" : "contact"}>
                    <div>
                      <h3>{c.name}</h3>
                      <p className="contact-number">{c.phone}</p>
                      {c.note && <p className="muted">{c.note}</p>}
                    </div>
                    <div className="contact-actions">
                      <a href={`tel:${c.phone}`} className="btn btn-call" aria-label={`Telepon ${c.name}`}>
                        <Icon name="call" /> Telepon
                      </a>
                      {wa && (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-light btn-call" aria-label={`WhatsApp ${c.name}`}>
                          <Icon name="chat" /> WhatsApp
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </>
    );
  } catch (err) {
    console.error(err);
    return <SetupNotice message="Tidak bisa terhubung ke database. Pastikan migrasi sudah dijalankan (npm run db:migrate)." error={err} />;
  }
}
