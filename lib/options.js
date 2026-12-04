// Change the site name here.
export const SITE_NAME = 'HouseWorkers TZ';

export const REGIONS = [
  'Dar es Salaam', 'Arusha', 'Dodoma', 'Geita', 'Iringa', 'Kagera', 'Katavi', 'Kigoma',
  'Kilimanjaro', 'Lindi', 'Manyara', 'Mara', 'Mbeya', 'Morogoro', 'Mtwara', 'Mwanza',
  'Njombe', 'Pwani', 'Rukwa', 'Ruvuma', 'Shinyanga', 'Simiyu', 'Singida', 'Songwe',
  'Tabora', 'Tanga', 'Mjini Magharibi', 'Kaskazini Unguja', 'Kusini Unguja',
  'Kaskazini Pemba', 'Kusini Pemba',
];

export const SKILLS = {
  cleaning: { sw: 'Usafi wa nyumba', en: 'House cleaning' },
  cooking: { sw: 'Upishi', en: 'Cooking' },
  laundry: { sw: 'Kufua na kupiga pasi', en: 'Laundry & ironing' },
  childcare: { sw: 'Kulea watoto', en: 'Childcare' },
  eldercare: { sw: 'Kuhudumia wazee', en: 'Elderly care' },
  gardening: { sw: 'Bustani', en: 'Gardening' },
  driving: { sw: 'Udereva', en: 'Driving' },
  security: { sw: 'Ulinzi', en: 'Security guard' },
};

export const AVAILABILITY = {
  live_in: { sw: 'Kulala kazini', en: 'Live-in' },
  daily: { sw: 'Kwenda na kurudi', en: 'Day work (live-out)' },
  part_time: { sw: 'Muda mfupi / siku chache', en: 'Part-time / some days' },
};

export const LANGUAGES = {
  sw: { sw: 'Kiswahili', en: 'Swahili' },
  en: { sw: 'Kiingereza', en: 'English' },
};

export const GENDERS = {
  female: { sw: 'Mwanamke', en: 'Female' },
  male: { sw: 'Mwanaume', en: 'Male' },
};

export const REPORT_REASONS = {
  remove_me: { sw: 'Huyu ni mimi — naomba wasifu wangu uondolewe', en: "This is me — please remove my profile" },
  wrong_info: { sw: 'Taarifa si sahihi', en: 'The information is wrong' },
  bad_behaviour: { sw: 'Tabia mbaya au udanganyifu', en: 'Bad behaviour or a scam' },
  found_work: { sw: 'Huyu ni mimi — nimepata kazi, zima wasifu wangu', en: 'This is me — I found work, switch my profile off' },
  other: { sw: 'Sababu nyingine', en: 'Other reason' },
};

export function label(map, key, lang) {
  return map[key]?.[lang] ?? key;
}

// Accepts 07XX..., 06XX..., +2557XX..., 2557XX... and returns 2557XXXXXXXX, or null.
export function normalizePhone(input) {
  let d = String(input || '').replace(/\D/g, '');
  if (d.length === 10 && d.startsWith('0')) d = '255' + d.slice(1);
  else if (d.length === 9) d = '255' + d;
  return /^255[678]\d{8}$/.test(d) ? d : null;
}

export function formatPhone(p) {
  if (!p || p.length !== 12) return p || '';
  return `+255 ${p.slice(3, 6)} ${p.slice(6, 9)} ${p.slice(9)}`;
}

export function ageFrom(birthYear) {
  return new Date().getFullYear() - birthYear;
}

export function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}
