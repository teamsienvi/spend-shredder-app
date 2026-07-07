import Header from '@/components/Header';
import Hero from '@/components/Hero';
import TrustedBy from '@/components/TrustedBy';
import HowItWorks from '@/components/HowItWorks';
import Features from '@/components/Features';
import Results from '@/components/Results';
import Testimonials from '@/components/Testimonials';
import BottomCTA from '@/components/BottomCTA';
import Footer from '@/components/Footer';

export default function Home() {
  return (
    <main>
      <Header />
      <Hero />
      <TrustedBy />
      <HowItWorks />
      <Features />
      <Results />
      <Testimonials />
      <BottomCTA />
      <Footer />
    </main>
  );
}
