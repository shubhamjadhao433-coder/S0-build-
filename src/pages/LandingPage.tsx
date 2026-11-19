import { useState } from 'react';
import { AppRoute, PortfolioProject } from '../types/platform';
import { HeroSection } from '../components/landing/HeroSection';
import { ServicesSection } from '../components/landing/ServicesSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { WhyChooseSection } from '../components/landing/WhyChooseSection';
import { PortfolioSection } from '../components/landing/PortfolioSection';
import { PortfolioModal } from '../components/landing/PortfolioModal';
import { CtaContactSection } from '../components/landing/CtaContactSection';

interface LandingPageProps {
  preselectedService: string;
  onSelectServiceAndScroll: (serviceTitle: string) => void;
  onNavigateRoute: (route: AppRoute) => void;
  onScrollToSection: (sectionId: string) => void;
}

export function LandingPage({
  preselectedService,
  onSelectServiceAndScroll,
  onNavigateRoute,
  onScrollToSection,
}: LandingPageProps) {
  const [inspectedProject, setInspectedProject] = useState<PortfolioProject | null>(null);

  return (
    <>
      <HeroSection
        onStartProject={() => onScrollToSection('contact')}
        onExploreServices={() => onScrollToSection('services')}
      />
      <ServicesSection onSelectService={onSelectServiceAndScroll} />
      <HowItWorksSection onStartProject={() => onScrollToSection('contact')} />
      <WhyChooseSection onNavigateRoute={onNavigateRoute} />
      <PortfolioSection onInspectProject={(project) => setInspectedProject(project)} />
      <CtaContactSection
        preselectedService={preselectedService}
        onNavigateRoute={onNavigateRoute}
      />
      <PortfolioModal
        project={inspectedProject}
        onClose={() => setInspectedProject(null)}
        onRequestSimilar={(categoryLabel) => {
          setInspectedProject(null);
          onSelectServiceAndScroll(categoryLabel);
        }}
      />
    </>
  );
}
