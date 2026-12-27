'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  wrapperClassName?: string;
  toggleClassName?: string;
}

export function PasswordInput({
  className = '',
  wrapperClassName = '',
  toggleClassName = 'text-[#4A4136]/75 hover:text-[#221D17]',
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const tAuth = useTranslations('auth');
  const label = visible ? tAuth('hidePassword') : tAuth('showPassword');

  return (
    <div className={`relative ${wrapperClassName}`}>
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={label}
        aria-pressed={visible}
        title={label}
        className={`absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md transition-colors cursor-pointer ${toggleClassName}`}
      >
        {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
      </button>
    </div>
  );
}
