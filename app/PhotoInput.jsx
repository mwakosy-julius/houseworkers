'use client';

import { useState } from 'react';

const SIZE = 512;

// Crops the chosen picture to a square, shrinks it to 512×512 and returns a JPEG data URL.
// Re-encoding also strips hidden data such as the GPS location of where the photo was taken.
function resize(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const s = Math.min(img.naturalWidth, img.naturalHeight);
        const canvas = document.createElement('canvas');
        canvas.width = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, SIZE, SIZE);
        ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, SIZE, SIZE);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('unreadable'));
    };
    img.src = url;
  });
}

// Controlled: the parent keeps `value` so the photo survives form re-renders.
export default function PhotoInput({ value, onChange, currentUrl, labels, error, name = 'photo_data' }) {
  const [busy, setBusy] = useState(false);
  const [readError, setReadError] = useState(false);
  const preview = value || currentUrl;

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setReadError(false);
    try {
      onChange(await resize(file));
    } catch {
      setReadError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="photo-input">
      <div className={`photo-preview ${error ? 'invalid' : ''}`}>
        {preview ? <img src={preview} alt="" /> : <span aria-hidden>📷</span>}
      </div>
      <div className="photo-controls">
        <label className="btn btn-outline btn-sm">
          {busy ? labels.busy : preview ? labels.change : labels.choose}
          <input type="file" accept="image/*" onChange={pick} className="visually-hidden" />
        </label>
        <p className="muted small">{labels.hint}</p>
        {readError && <p className="error">{labels.bad}</p>}
        {error && !readError && <p className="error" id="photo-err">{error}</p>}
      </div>
      <input type="hidden" name={name} value={value || ''} />
    </div>
  );
}
