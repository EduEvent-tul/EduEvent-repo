import { useState } from 'react';
import Field from './Field';

export default function PasswordField(props) {
  const [visible, setVisible] = useState(false);

  return (
    <Field
      {...props}
      type={visible ? 'text' : 'password'}
      adornment={
        <button
          type="button"
          className="idn-toggle"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      }
    />
  );
}
