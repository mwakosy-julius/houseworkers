'use client';

import { useActionState, useState } from 'react';
import { registerWorker } from '@/app/actions';
import PhotoInput from '@/app/PhotoInput';

export default function RegisterForm({ s, errorText, photoLabels, regions, skills, availability, languages, genders }) {
  const [state, action, pending] = useActionState(registerWorker, { n: 0, errors: {}, values: {} });
  // Kept outside the form so the photo isn't lost when the form shows errors.
  const [photo, setPhoto] = useState('');
  const v = state.values || {};
  const e = state.errors || {};
  const err = (k) => (e[k] ? <p className="error" id={`${k}-err`}>{errorText[e[k]]}</p> : null);
  const aria = (k) => (e[k] ? { 'aria-invalid': true, 'aria-describedby': `${k}-err` } : {});
  const hasErrors = Object.keys(e).length > 0;

  return (
    // The key remounts the form after each attempt so it shows the values sent back by the server.
    <form key={state.n} action={action} className="card form" noValidate>
      {hasErrors && <p className="notice notice-error" role="alert">{e._form ? errorText[e._form] : s.reg_fix}</p>}

      <div className="hp" aria-hidden>
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <div className="field">
        <span className="label">{s.reg_photo} *</span>
        <PhotoInput value={photo} onChange={setPhoto} labels={photoLabels} error={e.photo ? errorText[e.photo] : null} />
      </div>

      <div className="field">
        <label htmlFor="full_name">{s.reg_name} *</label>
        <input id="full_name" name="full_name" defaultValue={v.full_name} autoComplete="name" maxLength={80} required {...aria('full_name')} />
        {err('full_name')}
      </div>

      <div className="row">
        <div className="field">
          <label htmlFor="age">{s.reg_age} *</label>
          <input id="age" name="age" type="number" inputMode="numeric" min={18} max={75} defaultValue={v.age} required {...aria('age')} />
          {err('age')}
        </div>
        <fieldset className="field">
          <legend>{s.reg_gender}</legend>
          <div className="inline">
            {genders.map((g) => (
              <label key={g.value} className="check">
                <input type="radio" name="gender" value={g.value} defaultChecked={v.gender === g.value} />
                {g.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="field">
        <label htmlFor="phone">{s.reg_phone} *</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" placeholder={s.reg_phone_hint} defaultValue={v.phone} autoComplete="tel" required {...aria('phone')} />
        {err('phone')}
        <label className="check">
          <input type="checkbox" name="has_whatsapp" defaultChecked={v.has_whatsapp ?? true} />
          {s.reg_whatsapp}
        </label>
      </div>

      <div className="row">
        <div className="field">
          <label htmlFor="region">{s.reg_region} *</label>
          <select id="region" name="region" defaultValue={v.region || ''} required {...aria('region')}>
            <option value="" disabled>{s.reg_choose}</option>
            {regions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          {err('region')}
        </div>
        <div className="field">
          <label htmlFor="area">{s.reg_area} *</label>
          <input id="area" name="area" placeholder={s.reg_area_hint} defaultValue={v.area} maxLength={60} required {...aria('area')} />
          {err('area')}
        </div>
      </div>

      <fieldset className="field">
        <legend>{s.reg_skills} *</legend>
        <div className="checks">
          {skills.map((o) => (
            <label key={o.value} className="check">
              <input type="checkbox" name="skills" value={o.value} defaultChecked={v.skills?.includes(o.value)} />
              {o.label}
            </label>
          ))}
        </div>
        {err('skills')}
      </fieldset>

      <fieldset className="field">
        <legend>{s.reg_availability} *</legend>
        <div className="checks">
          {availability.map((o) => (
            <label key={o.value} className="check">
              <input type="checkbox" name="availability" value={o.value} defaultChecked={v.availability?.includes(o.value)} />
              {o.label}
            </label>
          ))}
        </div>
        {err('availability')}
      </fieldset>

      <div className="row">
        <fieldset className="field">
          <legend>{s.reg_languages}</legend>
          <div className="inline">
            {languages.map((o) => (
              <label key={o.value} className="check">
                <input type="checkbox" name="languages" value={o.value} defaultChecked={v.languages ? v.languages.includes(o.value) : o.value === 'sw'} />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor="experience_years">{s.reg_experience}</label>
          <input id="experience_years" name="experience_years" type="number" inputMode="numeric" min={0} max={50} defaultValue={v.experience_years ?? '0'} {...aria('experience_years')} />
          {err('experience_years')}
        </div>
      </div>

      <div className="field">
        <label htmlFor="expected_pay">{s.reg_pay}</label>
        <input id="expected_pay" name="expected_pay" placeholder={s.reg_pay_hint} defaultValue={v.expected_pay} maxLength={60} {...aria('expected_pay')} />
        {err('expected_pay')}
      </div>

      <div className="field">
        <label htmlFor="about">{s.reg_about}</label>
        <textarea id="about" name="about" rows={4} placeholder={s.reg_about_hint} defaultValue={v.about} maxLength={600} {...aria('about')} />
        {err('about')}
      </div>

      <fieldset className="field subtle">
        <legend>{s.reg_reference_title}</legend>
        <p className="muted small">{s.reg_reference_text}</p>
        <div className="row">
          <div className="field">
            <label htmlFor="reference_name">{s.reg_reference_name}</label>
            <input id="reference_name" name="reference_name" defaultValue={v.reference_name} maxLength={80} {...aria('reference_name')} />
            {err('reference_name')}
          </div>
          <div className="field">
            <label htmlFor="reference_phone">{s.reg_reference_phone}</label>
            <input id="reference_phone" name="reference_phone" type="tel" inputMode="tel" defaultValue={v.reference_phone} {...aria('reference_phone')} />
            {err('reference_phone')}
          </div>
        </div>
      </fieldset>

      <fieldset className="field subtle">
        <legend>{s.reg_pin_title} *</legend>
        <p className="muted small">{s.reg_pin_text}</p>
        <div className="row">
          <div className="field">
            <label htmlFor="pin">{s.reg_pin}</label>
            <input id="pin" name="pin" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="new-password" className="pin" required {...aria('pin')} />
            {err('pin')}
          </div>
          <div className="field">
            <label htmlFor="pin2">{s.reg_pin2}</label>
            <input id="pin2" name="pin2" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="new-password" className="pin" required {...aria('pin2')} />
            {err('pin2')}
          </div>
        </div>
      </fieldset>

      <div className="field">
        <label className="check">
          <input type="checkbox" name="adult" defaultChecked={v.adult} required />
          {s.reg_adult} *
        </label>
        {err('adult')}
        <label className="check">
          <input type="checkbox" name="consent" defaultChecked={v.consent} required />
          {s.reg_consent} *
        </label>
        {err('consent')}
      </div>

      <button className="btn btn-block" type="submit" disabled={pending}>
        {pending ? s.reg_submitting : s.reg_submit}
      </button>
    </form>
  );
}
