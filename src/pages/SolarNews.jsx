import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import SectionHeading from '../components/SectionHeading';
import ScrollReveal from '../components/ScrollReveal';
import Icon from '../components/Icon';

const CATEGORIES = [
  'All Updates',
  'NZ Grid & Tariffs',
  'Solar Technology',
  'Battery & EV',
  'Wellington Region',
];

const NEWS_ARTICLES = [
  {
    id: 'nz-rooftop-solar-grid-shift',
    category: 'NZ Grid & Tariffs',
    badge: 'Industry Update',
    readTime: '3 min read',
    icon: 'zap',
    title: 'How Rooftop Solar Helps Kiwi Households Navigate Rising Lines & Peak Power Costs',
    summary:
      'As electricity retailers across New Zealand refine time-of-use plans, generating your own daytime solar power and shifting high-load appliances into sunny hours is becoming one of the most reliable ways to lower annual power bills.',
    highlights: [
      'Self-consuming daytime solar directly offsets retail per-kWh charges, which consistently outperform standard export buyback rates.',
      'Smart hot-water diversion and timer-scheduled heat pumps let homes turn free afternoon sun into stored thermal energy.',
      'Combining daytime generation with smart monitoring helps families pinpoint peak evening usage and trim avoidable grid draw.',
    ],
    ctaLabel: 'Explore Packages',
    ctaLink: '/packages',
  },
  {
    id: 'n-type-topcon-nz-weather',
    category: 'Solar Technology',
    badge: 'Tech Brief',
    readTime: '4 min read',
    icon: 'sun',
    title: 'N-Type TOPCon Solar Panels: Built for Cloudier Mornings & Coastal NZ Conditions',
    summary:
      'Next-generation N-Type TOPCon monocrystalline modules are rapidly becoming the benchmark in Aotearoa, delivering stronger early-morning, late-afternoon, and overcast output alongside lower long-term degradation.',
    highlights: [
      'Superior low-light spectral response helps arrays start generating earlier and continue producing during variable Wellington cloud cover.',
      'Lower temperature coefficient minimizes efficiency loss on bright summer roofs compared to older P-Type PERC modules.',
      'Double-glass and PID-resistant designs strengthen durability in coastal salt-mist environments.',
    ],
    ctaLabel: 'View Solar Panels',
    ctaLink: '/product/solar-panels',
  },
  {
    id: 'battery-storage-as-nzs-5139',
    category: 'Battery & EV',
    badge: 'Storage & Safety',
    readTime: '4 min read',
    icon: 'battery',
    title: 'Modular LiFePO4 Batteries & AS/NZS 5139 Compliance for New Zealand Homes',
    summary:
      'Homeowners are increasingly choosing modular Lithium Iron Phosphate (LiFePO4) battery systems installed to AS/NZS 5139 safety rules so surplus daytime generation covers evening peaks and unexpected outages.',
    highlights: [
      'Cobalt-free LiFePO4 chemistry offers high thermal stability and thousands of charge-discharge cycles for everyday residential cycling.',
      'Modular battery stacks let households start with a practical 5kWh–10kWh capacity and expand cleanly as energy demand grows.',
      'AS/NZS 5139 compliant placement, ventilation, and emergency backup switching ensure safe integration and smooth insurance sign-off.',
    ],
    ctaLabel: 'Modular Solar Battery',
    ctaLink: '/product/solar-battery',
  },
  {
    id: 'wellington-lines-consenting',
    category: 'Wellington Region',
    badge: 'Regional Focus',
    readTime: '3 min read',
    icon: 'grid',
    title: 'Distributed Generation Approvals Across Wellington Electricity, Electra & Powerco',
    summary:
      'Planning a grid-connected solar array in Greater Wellington requires Part 6 distributed generation approval from your local lines company. Understanding export limits early helps match inverter sizing to your property.',
    highlights: [
      'Applications cover Wellington City, Lower Hutt, Upper Hutt, Porirua, Kāpiti Coast, and Wairarapa network requirements.',
      'AS/NZS 4777.2 compliant hybrid inverters allow smooth dynamic export management where local transformer capacity has limits.',
      'VoltTrack Solar manages lines paperwork, meter reconfiguration requests, and COC / ROI certification end to end.',
    ],
    ctaLabel: 'Solar Installation Process',
    ctaLink: '/services/solar-installation',
  },
  {
    id: 'solar-ev-charging-integration',
    category: 'Battery & EV',
    badge: 'Smart Mobility',
    readTime: '3 min read',
    icon: 'rocket',
    title: 'Solar-Smart & Bidirectional EV Charging Gains Momentum Across Aotearoa',
    summary:
      'Pairing rooftop solar with smart EV chargers allows drivers to top up their vehicles using excess solar production instead of paying peak grid tariffs — and prepares homes for bidirectional vehicle-to-home technology.',
    highlights: [
      'Dynamic energy controllers automatically adjust EV charging current based on live surplus solar export.',
      'Reduces reliance on public fast-charging rates for daily Greater Wellington commutes.',
      'Compatible hybrid architectures position households for future bidirectional energy sharing.',
    ],
    ctaLabel: 'Hybrid Inverters',
    ctaLink: '/product/hybrid-inverters',
  },
  {
    id: 'wind-zone-cyclone-mounting',
    category: 'Wellington Region',
    badge: 'Engineering',
    readTime: '3 min read',
    icon: 'wind',
    title: 'Why Cyclone-Rated Racking & Marine Fasteners Are Essential in High Wind Zones',
    summary:
      'Cook Strait wind gusts and coastal salt spray make structural mounting one of the most important decisions on any Wellington solar install. Proper racking protects both your roof warranty and your panels.',
    highlights: [
      'Australian-made Clenergy S6 mounting engineered to AS/NZS 1170.2 wind load requirements for Wellington hillside suburbs.',
      'Non-penetrating metal tile and standing-seam brackets preserve roof weather-tightness across decades of storms.',
      '316-grade stainless steel fasteners and anodized aluminium rails prevent premature coastal corrosion.',
    ],
    ctaLabel: 'Request Site Assessment',
    ctaLink: '/quote',
  },
];

export default function SolarNews() {
  const [selectedCategory, setSelectedCategory] = useState('All Updates');
  const [expandedIds, setExpandedIds] = useState({ 'nz-rooftop-solar-grid-shift': true });

  const filteredArticles =
    selectedCategory === 'All Updates'
      ? NEWS_ARTICLES
      : NEWS_ARTICLES.filter((item) => item.category === selectedCategory);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <>
      <PageHero
        eyebrow="Industry Insights &bull; Aotearoa"
        title="Solar News"
        text="Clear, practical solar industry news, technology updates, and New Zealand grid insights for homeowners and businesses across Wellington and beyond."
      />

      {/* Featured Industry Highlight */}
      <section className="section">
        <div className="container">
          <ScrollReveal>
            <article className="news-featured-card">
              <div className="news-featured-media">
                <img
                  src="/images/img/carousel-1.jpg"
                  alt="Solar panel array in New Zealand sunshine"
                />
                <span className="news-featured-pill">
                  <Icon name="newspaper" size={15} /> NZ Solar Spotlight
                </span>
              </div>
              <div className="news-featured-content">
                <div className="news-meta-row">
                  <span className="news-category-badge">Aotearoa Energy Transition</span>
                  <span className="news-read-time">
                    <Icon name="calendar" size={14} /> Industry Overview
                  </span>
                </div>
                <h2>Why Smarter Solar &amp; Storage Are Reshaping Kiwi Energy Independence</h2>
                <p>
                  Across New Zealand, rising residential power demand, electric vehicle adoption,
                  and evolving retail electricity tariffs are accelerating the shift toward
                  intelligent rooftop solar. Modern Tier-1 panels paired with modular LiFePO4
                  batteries and smart energy gateways now give Kiwi homes and commercial sites
                  greater control over daytime generation, evening peak costs, and resilience during
                  severe weather events.
                </p>
                <div className="news-featured-actions">
                  <Link to="/quote" className="button button-primary">
                    Check Your Property&apos;s Solar Potential <Icon name="arrow" size={16} />
                  </Link>
                  <Link to="/packages" className="button button-outline">
                    Compare Solar Packages
                  </Link>
                </div>
              </div>
            </article>
          </ScrollReveal>
        </div>
      </section>

      {/* Filterable NZ Solar Industry News Grid */}
      <section className="section section-light">
        <div className="container">
          <SectionHeading
            align="center"
            eyebrow="New Zealand Solar Updates"
            title="Latest News, Technology &amp; Grid Guides"
            text="Filter by topic to read straightforward briefings tailored to New Zealand standards, local lines networks, and coastal weather conditions."
          />

          <div className="news-filter-bar" role="tablist" aria-label="Filter Solar News by Category">
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={selectedCategory === category}
                className={`news-filter-btn ${selectedCategory === category ? 'active' : ''}`}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="news-grid">
            {filteredArticles.map((article) => {
              const isExpanded = Boolean(expandedIds[article.id]);
              return (
                <ScrollReveal key={article.id}>
                  <article className="news-card">
                    <div className="news-card-top">
                      <span className="news-category-badge">{article.category}</span>
                      <div className="news-icon-box">
                        <Icon name={article.icon} size={22} />
                      </div>
                    </div>

                    <div className="news-card-submeta">
                      <span className="news-tag-pill">{article.badge}</span>
                      <span className="news-read-time">{article.readTime}</span>
                    </div>

                    <h3 className="news-card-title">{article.title}</h3>
                    <p className="news-card-summary">{article.summary}</p>

                    {isExpanded && (
                      <div className="news-takeaways-box">
                        <h4 className="news-takeaways-heading">Key Takeaways for NZ Properties</h4>
                        <ul className="news-takeaways-list">
                          {article.highlights.map((point, idx) => (
                            <li key={idx}>
                              <span className="news-check-icon">
                                <Icon name="check" size={14} />
                              </span>
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="news-card-footer">
                      <button
                        type="button"
                        className="news-toggle-btn"
                        onClick={() => toggleExpand(article.id)}
                        aria-expanded={isExpanded}
                      >
                        {isExpanded ? 'Hide Key Takeaways' : 'Read Key Takeaways'}
                      </button>
                      <Link to={article.ctaLink} className="card-link">
                        {article.ctaLabel} <Icon name="arrow" size={15} />
                      </Link>
                    </div>
                  </article>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="quote-band">
        <div className="container quote-band-inner">
          <div>
            <span className="eyebrow">Tailored NZ Advice</span>
            <h2>Want practical guidance for your home or commercial site?</h2>
            <p>
              Get a clear solar assessment covering roof suitability, Wellington wind-zone racking,
              lines approvals, and realistic payback estimates.
            </p>
          </div>
          <Link to="/quote" className="button button-yellow">
            Get A Free Quote <Icon name="arrow" size={18} />
          </Link>
        </div>
      </section>
    </>
  );
}
