import { getT } from '@/lib/i18n';
import { REGIONS, SKILLS, AVAILABILITY, LANGUAGES, GENDERS, label } from '@/lib/options';
import RegisterForm from './RegisterForm';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.reg_title };
}

const toOptions = (map, lang) => Object.keys(map).map((k) => ({ value: k, label: label(map, k, lang) }));

export default async function RegisterPage() {
  const { lang, t } = await getT();
  // Only plain strings can be passed to a client component.
  const strings = Object.fromEntries(
    Object.entries(t).filter(([k, v]) => k.startsWith('reg_') && typeof v === 'string'),
  );
  return (
    <div className="narrow">
      <h1>{t.reg_title}</h1>
      <p className="lead">{t.reg_intro}</p>
      <p className="notice">{t.reg_never_pay}</p>
      <RegisterForm
        s={strings}
        errorText={t.errors}
        photoLabels={t.photo_labels}
        regions={REGIONS}
        skills={toOptions(SKILLS, lang)}
        availability={toOptions(AVAILABILITY, lang)}
        languages={toOptions(LANGUAGES, lang)}
        genders={toOptions(GENDERS, lang)}
      />
    </div>
  );
}
