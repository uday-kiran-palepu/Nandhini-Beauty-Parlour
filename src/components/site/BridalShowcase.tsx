import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, ChevronDown, Sparkles } from "lucide-react";

const TOTAL_FRAMES = 150;

function getFrameUrl(index: number): string {
  const frameNumber = String(index + 1).padStart(4, "0");
  return `/frames/frame_${frameNumber}.webp`;
}

export function BridalShowcase() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasStageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const stageRefs = useRef<(HTMLElement | null)[]>([]);
  const imagesRef = useRef<(HTMLImageElement | null)[]>(
    Array.from({ length: TOTAL_FRAMES }, () => null),
  );
  const currentFrameRef = useRef<number>(0);
  const canvasMetricsRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 0,
    height: 0,
    dpr: 1,
  });

  const [loadedCount, setLoadedCount] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  const syncCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    const stage = canvasStageRef.current;
    if (!canvas || !stage) return null;

    const rect = stage.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const dpr = window.devicePixelRatio || 1;
    const prev = canvasMetricsRef.current;

    if (prev.width !== width || prev.height !== height || prev.dpr !== dpr) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvasMetricsRef.current = { width, height, dpr };
    }

    return { canvas, width, height, dpr };
  }, []);

  const drawFrame = useCallback(
    (frameIndex: number) => {
      const metrics = syncCanvasSize();
      if (!metrics) return;

      const { canvas, width, height, dpr } = metrics;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const clampedIndex = Math.min(TOTAL_FRAMES - 1, Math.max(0, frameIndex));
      let img = imagesRef.current[clampedIndex];

      // Fall back to nearest previously loaded frame if a specific frame failed
      if (!img || !img.complete || img.naturalWidth === 0) {
        for (let i = clampedIndex - 1; i >= 0; i--) {
          const candidate = imagesRef.current[i];
          if (candidate && candidate.complete && candidate.naturalWidth > 0) {
            img = candidate;
            break;
          }
        }
      }

      if (!img || !img.complete || img.naturalWidth === 0) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Aspect-ratio-preserving cover fit inside the canvas container
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const boxRatio = width / height;

      let drawWidth: number;
      let drawHeight: number;
      let offsetX: number;
      let offsetY: number;

      if (boxRatio > imgRatio) {
        drawWidth = width;
        drawHeight = width / imgRatio;
        offsetX = 0;
        offsetY = (height - drawHeight) / 2;
      } else {
        drawHeight = height;
        drawWidth = height * imgRatio;
        offsetX = (width - drawWidth) / 2;
        offsetY = 0;
      }

      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
    },
    [syncCanvasSize],
  );

  // Preload all 150 WebP frames on mount
  useEffect(() => {
    let isCancelled = false;
    let settledCount = 0;
    const images = imagesRef.current;

    window.scrollTo(0, 0);
    document.body.style.overflow = "hidden";

    const handleFrameSettled = () => {
      if (isCancelled) return;
      settledCount += 1;
      setLoadedCount(settledCount);

      if (settledCount === 1) {
        drawFrame(0);
      }

      if (settledCount >= TOTAL_FRAMES) {
        drawFrame(0);
        setIsLoaded(true);
        document.body.style.overflow = "";
      }
    };

    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (i === 0 && !isCancelled) {
          drawFrame(0);
        }
        handleFrameSettled();
      };
      img.onerror = () => {
        handleFrameSettled();
      };
      img.src = getFrameUrl(i);
      images[i] = img;
    }

    return () => {
      isCancelled = true;
      document.body.style.overflow = "";
      for (const img of images) {
        if (img) {
          img.onload = null;
          img.onerror = null;
        }
      }
    };
  }, [drawFrame]);

  // Keep canvas crisp on container/viewport resize and breakpoint changes
  useEffect(() => {
    const stage = canvasStageRef.current;
    if (!stage) return;

    const handleResize = () => {
      drawFrame(currentFrameRef.current);
      ScrollTrigger.refresh();
    };

    const observer = new ResizeObserver(() => {
      drawFrame(currentFrameRef.current);
    });
    observer.observe(stage);

    window.addEventListener("resize", handleResize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", handleResize);
    };
  }, [drawFrame]);

  // Bind GSAP ScrollTrigger (scrub: 0.8) across the split scroll container
  useEffect(() => {
    if (!isLoaded || !containerRef.current) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const playhead = { frame: 0 };

      // 1. Scrub frames 1..150 across the entire scroll container
      gsap.to(playhead, {
        frame: TOTAL_FRAMES - 1,
        ease: "none",
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.8,
        },
        onUpdate: () => {
          const nextFrame = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(playhead.frame)));
          if (nextFrame !== currentFrameRef.current) {
            currentFrameRef.current = nextFrame;
            drawFrame(nextFrame);
          }
        },
      });

      // 2. Subtle bottom scroll progress indicator
      if (progressBarRef.current) {
        gsap.fromTo(
          progressBarRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: {
              trigger: containerRef.current,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.8,
            },
          },
        );
      }

      // 3. Gentle reveal polish on middle text stages
      stageRefs.current.forEach((el, index) => {
        if (!el || index === 0) return;

        gsap.fromTo(
          el,
          { opacity: 0.25, y: 24 },
          {
            opacity: 1,
            y: 0,
            ease: "power2.out",
            scrollTrigger: {
              trigger: el,
              start: "top 92%",
              end: "top 58%",
              scrub: 0.6,
            },
          },
        );
      });
    }, containerRef);

    ScrollTrigger.refresh();

    return () => {
      ctx.revert();
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    };
  }, [isLoaded, drawFrame]);

  const progressPercent = Math.min(100, Math.round((loadedCount / TOTAL_FRAMES) * 100));

  return (
    <div ref={containerRef} className="relative w-full bg-[#181014] text-[color:var(--ivory)]">
      {/* Persistent Top-Right "Skip Intro" Button */}
      <Link
        to="/home"
        className="fixed top-4 right-4 sm:top-6 sm:right-7 z-50 inline-flex items-center gap-2 rounded-full border border-[color:var(--gold)]/45 bg-[#181014]/80 px-4 py-2 text-[11px] sm:text-xs font-medium uppercase tracking-[0.2em] text-[color:var(--ivory)] backdrop-blur-md shadow-lg transition-all duration-300 hover:border-[color:var(--gold)] hover:bg-[color:var(--burgundy)] hover:text-white"
      >
        <span>Skip Intro</span>
        <ArrowRight className="h-3.5 w-3.5 text-[color:var(--gold)]" />
      </Link>

      {/* Luxury Preloading Overlay */}
      <div
        className={`fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#181014] px-6 text-center transition-opacity duration-700 ${
          isLoaded ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
        aria-live="polite"
        aria-busy={!isLoaded}
      >
        <div className="max-w-md w-full space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[color:var(--gold)]/30 bg-white/5 px-4 py-1.5 text-[10px] uppercase tracking-[0.3em] text-[color:var(--gold)]">
            <Sparkles className="h-3 w-3" />
            Nandhini Beauty Parlour & Makeovers
          </div>

          <div className="space-y-2">
            <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[color:var(--ivory)]">
              The Art of Bridal{" "}
              <span className="italic text-[color:var(--gold)]">Transformation</span>
            </h1>
            <p className="text-xs uppercase tracking-[0.25em] text-[color:var(--gold-soft)]/70">
              Curating your experience
            </p>
          </div>

          {/* Sleek Percentage Bar */}
          <div className="space-y-3 pt-2">
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gold-gradient transition-[width] duration-150 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs tracking-widest uppercase text-[color:var(--gold-soft)]/80">
              <span>Loading Frames</span>
              <span className="font-medium tabular-nums text-[color:var(--gold)]">
                {progressPercent}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Responsive Layout:
          - Mobile (< lg): Top 55vh sticky canvas | Bottom scrolling text cards (unchanged)
          - Desktop (lg+): Full-screen centered fixed canvas | Alternating side-margin text sections */}
      <div className="flex flex-col lg:block">
        {/* Canvas Stage: Sticky top 55vh on Mobile, Centered full-screen fixed background on Desktop */}
        <div className="order-1 sticky top-0 z-20 h-[55vh] w-full shrink-0 bg-[#181014] lg:fixed lg:inset-0 lg:z-0 lg:h-full lg:w-full">
          <div ref={canvasStageRef} className="relative h-full w-full overflow-hidden bg-[#120b0e]">
            <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
            {/* Mobile bottom edge fade */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#181014] via-[#181014]/55 to-transparent lg:hidden"
              aria-hidden="true"
            />
            {/* Desktop side-only dark vignettes for text legibility without dimming the centered bride */}
            <div
              className="pointer-events-none hidden lg:block fixed inset-y-0 left-0 w-[40%] bg-gradient-to-r from-[#120b0e]/85 via-[#120b0e]/45 to-transparent"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none hidden lg:block fixed inset-y-0 right-0 w-[40%] bg-gradient-to-l from-[#120b0e]/85 via-[#120b0e]/45 to-transparent"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Scrolling Text Column: Bottom half on Mobile, Alternating Left/Right side margins on Desktop */}
        <div className="order-2 relative z-10 w-full bg-[#181014] px-6 sm:px-10 lg:bg-transparent lg:px-8 xl:px-16">
          {/* Stage 1: Hero Title + Scroll Cue (Desktop: LEFT) */}
          <section
            ref={(el) => {
              stageRefs.current[0] = el;
            }}
            className="min-h-[45vh] lg:min-h-screen flex flex-col justify-center items-start py-10 lg:py-16"
          >
            <div className="max-w-lg lg:max-w-sm xl:max-w-md space-y-4 lg:space-y-5 text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-[color:var(--gold)]/35 bg-white/5 px-3.5 py-1 text-[10px] sm:text-xs font-medium uppercase tracking-[0.26em] text-[color:var(--gold-soft)] backdrop-blur-sm">
                <Sparkles className="h-3 w-3 text-[color:var(--gold)]" />
                Nandhini Makeover Studio · Kakinada
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-normal leading-[1.1] tracking-tight text-[color:var(--ivory)] drop-shadow-sm">
                The Art of{" "}
                <span className="italic text-[color:var(--gold)]">Bridal Transformation</span>
              </h1>
              <div className="w-14 h-0.5 bg-[color:var(--gold)]" />
              <p className="text-sm sm:text-base text-[color:var(--ivory)]/85 font-light leading-relaxed">
                From luminous skin preparation to timeless Muhurtham grace — scroll to witness every
                detail of our signature bridal artistry.
              </p>
              <div className="pt-2 inline-flex items-center gap-2.5 text-[color:var(--gold-soft)]">
                <span className="text-[11px] uppercase tracking-[0.28em] font-medium">
                  Scroll to Experience
                </span>
                <ChevronDown className="h-4 w-4 animate-bounce text-[color:var(--gold)]" />
              </div>
            </div>
          </section>

          {/* Stage 2: Bridal Makeup & Glow (Desktop: RIGHT) */}
          <section
            ref={(el) => {
              stageRefs.current[1] = el;
            }}
            className="min-h-[45vh] lg:min-h-screen flex flex-col justify-center items-start lg:items-end py-10 lg:py-16 border-t border-white/5 lg:border-t-0"
          >
            <div className="max-w-lg lg:max-w-sm xl:max-w-md space-y-3.5 lg:space-y-4 text-left lg:text-right">
              <p className="text-[11px] uppercase tracking-[0.28em] text-[color:var(--gold)] font-semibold">
                01 · Luminous Base & Radiance
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[color:var(--ivory)] leading-tight drop-shadow-sm">
                Bridal Makeup & Glow
              </h2>
              <div className="w-12 h-0.5 bg-[color:var(--gold)] lg:ml-auto" />
              <p className="text-sm sm:text-base text-[color:var(--ivory)]/85 font-light leading-relaxed">
                Skin-first, salon-grade HD bridal artistry tailored to your unique features and
                wedding lighting — soft, breathable, and radiant through every ritual.
              </p>
            </div>
          </section>

          {/* Stage 3: Hair Styling & Floral Gajra (Desktop: LEFT) */}
          <section
            ref={(el) => {
              stageRefs.current[2] = el;
            }}
            className="min-h-[45vh] lg:min-h-screen flex flex-col justify-center items-start py-10 lg:py-16 border-t border-white/5 lg:border-t-0"
          >
            <div className="max-w-lg lg:max-w-sm xl:max-w-md space-y-3.5 lg:space-y-4 text-left">
              <p className="text-[11px] uppercase tracking-[0.28em] text-[color:var(--gold)] font-semibold">
                02 · Traditional Coiffure
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[color:var(--ivory)] leading-tight drop-shadow-sm">
                Hair Styling & Floral Gajra
              </h2>
              <div className="w-12 h-0.5 bg-[color:var(--gold)]" />
              <p className="text-sm sm:text-base text-[color:var(--ivory)]/85 font-light leading-relaxed">
                Intricate South Indian bridal braids and sculpted updos crowned with fragrant fresh
                jasmine gajra and classic temple hair ornaments.
              </p>
            </div>
          </section>

          {/* Stage 4: Bridal Draping, Jewelry & Mehndi (Desktop: RIGHT) */}
          <section
            ref={(el) => {
              stageRefs.current[3] = el;
            }}
            className="min-h-[45vh] lg:min-h-screen flex flex-col justify-center items-start lg:items-end py-10 lg:py-16 border-t border-white/5 lg:border-t-0"
          >
            <div className="max-w-lg lg:max-w-sm xl:max-w-md space-y-3.5 lg:space-y-4 text-left lg:text-right">
              <p className="text-[11px] uppercase tracking-[0.28em] text-[color:var(--gold)] font-semibold">
                03 · Heritage Finishing
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[color:var(--ivory)] leading-tight drop-shadow-sm">
                Bridal Draping, Jewelry & Mehndi
              </h2>
              <div className="w-12 h-0.5 bg-[color:var(--gold)] lg:ml-auto" />
              <p className="text-sm sm:text-base text-[color:var(--ivory)]/85 font-light leading-relaxed">
                Crisp silk saree pleating, balanced heirloom jewelry layering, and rich bridal
                mehndi — orchestrated in calm, punctual perfection.
              </p>
            </div>
          </section>

          {/* Stage 5: Final Reveal + Prominent CTA (Desktop: LEFT) */}
          <section
            ref={(el) => {
              stageRefs.current[4] = el;
            }}
            className="min-h-[45vh] lg:min-h-screen flex flex-col justify-center items-start py-12 lg:py-16 border-t border-white/5 lg:border-t-0"
          >
            <div className="max-w-lg lg:max-w-sm xl:max-w-md space-y-4 lg:space-y-5 text-left">
              <p className="font-script text-2xl sm:text-3xl text-[color:var(--gold)]">
                Nandhini Signature Bride
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[color:var(--ivory)] leading-tight drop-shadow-sm">
                Ready for Your Signature Look?
              </h2>
              <div className="w-14 h-0.5 bg-[color:var(--gold)]" />
              <p className="text-sm sm:text-base text-[color:var(--ivory)]/85 font-light leading-relaxed">
                Over 10 years of trusted artistry and 1,000+ bridal makeovers in Kakinada —
                available at our parlour on Wharf Road or at your doorstep.
              </p>
              <div className="pt-2">
                <Link
                  to="/home"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full border border-[color:var(--gold)]/70 bg-[color:var(--burgundy)] px-8 py-3.5 text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-white shadow-xl transition-all duration-300 hover:bg-[color:var(--wine)] hover:scale-[1.02]"
                >
                  <span>Explore Services & Book</span>
                  <ArrowRight className="h-4 w-4 text-[color:var(--gold)]" />
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Subtle Bottom Scroll Progress Line */}
      <div
        className="fixed bottom-0 left-0 right-0 z-30 h-[2px] bg-white/10 pointer-events-none"
        aria-hidden="true"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left scale-x-0 bg-gold-gradient"
        />
      </div>
    </div>
  );
}
