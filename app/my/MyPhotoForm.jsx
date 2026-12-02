'use client';

import { useActionState, useState } from 'react';
import { updateMyPhoto } from '@/app/actions';
import PhotoInput from '@/app/PhotoInput';

export default function MyPhotoForm({ currentUrl, labels, saveLabel, errors }) {
  const [state, action, pending] = useActionState(updateMyPhoto, { n: 0 });
  const [photo, setPhoto] = useState('');
  return (
    <form action={action} className="form">
      <PhotoInput value={photo} onChange={setPhoto} currentUrl={currentUrl} labels={labels} error={state.error ? errors[state.error] : null} />
      {photo && (
        <button className="btn" type="submit" disabled={pending}>{saveLabel}</button>
      )}
    </form>
  );
}
