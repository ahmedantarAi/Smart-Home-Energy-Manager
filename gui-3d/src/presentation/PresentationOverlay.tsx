import { ArrowLeft, ArrowRight, Play, Presentation, X } from 'lucide-react';
import { PresentationTemplateId, useEnergyStore } from '../store/useEnergyStore';
import { PRESENTATION_SLIDES, PRESENTATION_TEMPLATES } from './slides';
import { SlideVisuals } from './SlideVisuals';
import './presentation.css';

export function PresentationOverlay() {
  const presentationActive = useEnergyStore((s) => s.presentationActive);
  const slideIndex = useEnergyStore((s) => s.presentationSlideIndex);
  const template = useEnergyStore((s) => s.presentationTemplate);
  const simState = useEnergyStore((s) => s.state);

  const exitPresentation = useEnergyStore((s) => s.exitPresentation);
  const setSlide = useEnergyStore((s) => s.setPresentationSlide);
  const nextSlide = useEnergyStore((s) => s.nextPresentationSlide);
  const prevSlide = useEnergyStore((s) => s.prevPresentationSlide);
  const setTemplate = useEnergyStore((s) => s.setPresentationTemplate);

  if (!presentationActive) {
    return null;
  }

  const slide = PRESENTATION_SLIDES[slideIndex] ?? PRESENTATION_SLIDES[0];
  const isHero = Boolean(slide.isCover || slide.isFinale);

  return (
    <div className={`pres-root pres-tpl-${template}`} data-template={template}>
      {/* Top Bar */}
      <div className="pres-topbar">
        <div className="pres-brand-pill pres-interactive">
          <Presentation size={14} />
          <span>EcoPulse 3D</span>
          <span className="mono" style={{ opacity: 0.7 }}>
            {slide.code} / 0{PRESENTATION_SLIDES.length}
          </span>
        </div>

        <div className="pres-switcher pres-interactive" role="group" aria-label="Presentation Templates">
          {PRESENTATION_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              className="pres-tpl-btn"
              data-active={template === tpl.id}
              onClick={() => setTemplate(tpl.id as PresentationTemplateId)}
              title={`${tpl.name} (${tpl.subtitle}) — Shortcut: ${tpl.keyNumber}`}
            >
              <span className="pres-tpl-num">{tpl.keyNumber}</span>
              <span>{tpl.name}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="pres-exit-btn pres-interactive"
          onClick={exitPresentation}
          title="Exit Presentation Mode (Esc)"
        >
          <X size={14} />
          <span>Exit (Esc)</span>
        </button>
      </div>

      {/* Main Split-Stage Panel (~56% Left, ~44% Open Right 3D Villa) */}
      <div className="pres-stage">
        <section
          key={`${template}-${slide.index}`}
          className="pres-panel pres-interactive pres-panel-anim hud-scroll"
          data-hero={isHero}
        >
          <div className="pres-panel-header pres-stagger-1">
            <div className="pres-eyebrow">
              {template === 'mission'
                ? `SYS ${slide.code} // ${slide.eyebrow}`
                : `CHAPTER ${slide.code} · ${slide.eyebrow}`}
            </div>

            {template === 'mission' && (
              <div className="pres-stat-strip">
                {slide.stats.slice(0, 2).map((st) => (
                  <span key={st.label} className="pres-stat-chip">
                    {st.label}: {st.value}
                  </span>
                ))}
              </div>
            )}
          </div>

          <h1 className="pres-title pres-stagger-1">{slide.title}</h1>
          <p className="pres-subtitle pres-stagger-2">{slide.subtitle}</p>

          <ul className="pres-bullets pres-stagger-3">
            {slide.bullets.map((b) => (
              <li key={b} className="pres-bullet">
                <span className="pres-bullet-dot" />
                <span>{b}</span>
              </li>
            ))}
          </ul>

          <div className="pres-visual-wrap pres-stagger-4">
            <SlideVisuals slideIndex={slide.index} template={template} simState={simState} />
          </div>

          <div className="pres-pills pres-stagger-5">
            {slide.classPills.map((pill) => (
              <span key={pill} className="pres-pill">
                {pill}
              </span>
            ))}
          </div>

          <div className="pres-panel-footer pres-stagger-5">
            <div className="pres-attribution">{slide.attribution}</div>
            {slide.isFinale && (
              <button
                type="button"
                className="pres-demo-cta"
                onClick={exitPresentation}
              >
                <Play size={14} />
                <span>Launch Live Demo</span>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Bottom Slide Navigation */}
      <div className="pres-bottom">
        <div className="pres-nav-pill pres-interactive">
          <button
            type="button"
            className="pres-nav-btn"
            onClick={prevSlide}
            disabled={slideIndex === 0}
            aria-label="Previous slide"
          >
            <ArrowLeft size={14} />
            <span>Prev</span>
          </button>

          <div className="pres-dots" role="tablist" aria-label="Slide selector">
            {PRESENTATION_SLIDES.map((s) => (
              <button
                key={s.code}
                type="button"
                className="pres-dot"
                data-active={s.index === slideIndex}
                onClick={() => setSlide(s.index)}
                aria-label={`Go to slide ${s.index + 1}: ${s.title}`}
                title={`${s.code} — ${s.title}`}
              />
            ))}
          </div>

          <button
            type="button"
            className="pres-nav-btn"
            onClick={nextSlide}
            disabled={slideIndex === PRESENTATION_SLIDES.length - 1}
            aria-label="Next slide"
          >
            <span>Next</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
