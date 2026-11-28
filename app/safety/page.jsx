import { getT } from '@/lib/i18n';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.safety_title };
}

export default async function SafetyPage() {
  const { t } = await getT();
  return (
    <div className="narrow">
      <h1>{t.safety_title}</h1>
      <section className="card">
        <h2>{t.safety_employers}</h2>
        <ul className="list">{t.safety_employers_list.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>
      <section className="card">
        <h2>{t.safety_workers}</h2>
        <ul className="list">{t.safety_workers_list.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>
      <section className="card">
        <h2>{t.safety_site}</h2>
        <p>{t.safety_site_text}</p>
      </section>
    </div>
  );
}
