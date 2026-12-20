import React from 'react';

const SimpleFooter: React.FC = () => {
  return (
    <footer className="bg-[#F1F5F9] border-t border-[#E2E8F0] py-8">
      <div className="max-w-[1280px] mx-auto px-8 text-center">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2.5 mb-3">
          <img src="/logo.png" alt="PropPulse" width="24" height="24" className="h-6 w-6 object-contain" />
          <span className="font-manrope font-bold text-sm tracking-tight">
            <span className="text-[#0F2942]">Prop</span>
            <span className="text-[#0D9488]">Pulse</span>
          </span>
        </div>

        {/* Copyright */}
        <p className="font-manrope font-extralight text-xs text-[#94A3B8]">
          © {new Date().getFullYear()} PropPulse. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default SimpleFooter;