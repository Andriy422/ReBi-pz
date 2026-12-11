import Header from '../components/Header'
import Hero from '../components/Hero'
import PopularModels from '../components/PopularModels'
import WhyUs from '../components/WhyUs'
import SafetySection from '../components/home/SafetySection'
import ReviewsSection from '../components/home/ReviewsSection'
import MapSection from '../components/home/MapSection'
import Faq from '../components/Faq'
import Footer from '../components/Footer'

export default function HomePage() {
  return (
    <div id="top">
      <div className="dark-hero">
        <Header dark />
        <Hero />
      </div>
      <PopularModels />
      <WhyUs />
      <SafetySection />
      <ReviewsSection />
      <MapSection />
      <Faq />
      <Footer />
    </div>
  )
}
