import React from 'react';
import { Link } from 'react-router-dom';

const AuthHeader: React.FC = () => {
  return (
    <Link to="/" className="flex items-center justify-center gap-3 mb-8">
      <img src="/logo.png" alt="PropPulse" width="44" height="44" className="w-11 h-11 object-contain" />
      <span className="font-manrope text-3xl font-extrabold tracking-tight leading-none">
        <span className="text-[#0F2942]">Prop</span>
        <span className="text-[#0D9488]">Pulse</span>
      </span>
    </Link>
  );
};

export default AuthHeader;