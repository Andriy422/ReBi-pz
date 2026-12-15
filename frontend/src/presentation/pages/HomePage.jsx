import Header from '../components/Header'
import Hero from '../components/Hero'
import PopularModels from '../components/PopularModels'
import WhyUs from '../components/WhyUs'
import SafetySection from '../components/home/SafetySection'
import { lazy, Suspense } from 'react'
import Faq from '../components/Faq'
import Footer from '../components/Footer'

const MapSection = lazy(() => import('../components/home/MapSection'))

export default function HomePage() {
  return (
    <div id="top">
      <Header dark />
      <div className="dark-hero">
        <Hero />
      </div>
      <PopularModels />
      <WhyUs />
      <SafetySection />
      <Suspense fallback={<div id="map" className="station-map" />}>
        <MapSection />
      </Suspense>
      <Faq />
      <Footer />
    </div>
  )
}
