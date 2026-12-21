import React from 'react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import { useSEO } from '../hooks/useSEO';
import StructuredData from '../components/common/StructuredData';
import HeroSection from '../components/home/HeroSection';
import StatsSection from '../components/home/StatsSection';
import CuratedListingsSection from '../components/home/CuratedListingsSection';
import ProcessSection from '../components/home/ProcessSection';
import TrustSignalsSection from '../components/home/TrustSignalsSection';
import TestimonialsSection from '../components/home/TestimonialsSection';
import CTASection from '../components/home/CTASection';

const HomePage: React.FC = () => {
  useSEO({
    title: 'Find Flats, Villas & Apartments in India',
    description: 'PropPulse helps you find verified flats, villas, houses, and rentals across Mumbai, Delhi, Bangalore, Hyderabad, Ahmedabad, and Pune.',
    url: 'https://proppulse-blush.vercel.app',
  });

  return (
    <div className="bg-[#F8FAFC] min-h-screen">
      <StructuredData
        type="speakable"
        data={{ cssSelector: ['h1', '[data-speakable]'] }}
      />
      <StructuredData
        type="howTo"
        data={{
          howToName: 'How to Buy Property with PropPulse',
          howToDescription: 'Simple steps to find and purchase your perfect home in India.',
          steps: [
            { name: 'Share Requirements', text: 'Tell us your preferred city, budget, lifestyle needs, and property type so we can tailor your shortlist.' },
            { name: 'Browse Verified Homes', text: 'Explore curated listings across sale and rent with clear pricing, photos, and amenities.' },
            { name: 'Schedule Viewings', text: 'Book in-person or video tours directly with our property team at a time that suits you.' },
            { name: 'Seamless Closing', text: 'From offer to keys, our advisors guide you through negotiations, paperwork, and handover.' },
          ],
        }}
      />

      {/* Sticky Navigation */}
      <Navbar />

      {/* Hero Section */}
      <HeroSection />

      {/* Stats Section */}
      <StatsSection />

      {/* Curated Listings Section */}
      <CuratedListingsSection />

      {/* The Path to Your New Beginning Section */}
      <ProcessSection />

      {/* Redefining Real Estate Section */}
      <TrustSignalsSection />

      {/* Testimonials Section */}
      <TestimonialsSection />

      {/* CTA Section */}
      <CTASection />

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default HomePage;