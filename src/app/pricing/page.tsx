import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BottomCTA from '@/components/BottomCTA';
import PricingSection from '@/components/pricing/PricingSection';
import AuditSection from '@/components/pricing/AuditSection';
import ComparePlans from '@/components/pricing/ComparePlans';
import FAQ from '@/components/pricing/FAQ';

export default function PricingPage() {
  return (
    <main>
      <Header />
      <PricingSection />
      <AuditSection />
      <ComparePlans />
      <FAQ />
      <BottomCTA />
      <Footer />
    </main>
  );
}
