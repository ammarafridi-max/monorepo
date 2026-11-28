'use client';

import { FaEnvelope } from 'react-icons/fa';
import InputWithIcon from './InputWithIcon';

export default function Email({ email, onChange, icon = <FaEnvelope /> }) {
  return (
    <InputWithIcon
      type="email"
      value={email}
      onChange={onChange}
      required
      name="email"
      id="email"
      autoComplete="on"
      icon={icon}
      placeholder="Enter email address"
    />
  );
}
