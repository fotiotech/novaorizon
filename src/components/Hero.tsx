// components/Hero.tsx
"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { HeroSection } from "@/constant/types";

const MAX_SLIDES = 6;
const PLACEHOLDER_IMAGE = "/placeholder-hero.jpg";

/** Brand navy base. */
const HeaderScroll: React.FC<{ slides?: HeroSection[] }> = ({
  slides: initialSlides = [],
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const slides = initialSlides.slice(0, MAX_SLIDES);

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 10000);

    return () => clearInterval(interval);
  }, [slides.length, isPaused]);

  const goToSlide = useCallback(
    (index: number) => {
      setCurrentIndex(index % slides.length);
    },
    [slides.length],
  );

  useEffect(() => {
    if (typeof window === "undefined" || slides.length === 0) return;

    const nextIndex = (currentIndex + 1) % slides.length;
    const nextSlide = slides[nextIndex];

    if (nextSlide?.imageUrl) {
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = "image";
      link.href = nextSlide.imageUrl;
      document.head.appendChild(link);

      return () => {
        document.head.removeChild(link);
      };
    }
  }, [currentIndex, slides]);

  if (slides.length === 0) {
    return (
      <section
        aria-label="Hero carousel loading"
        className="relative overflow-hidden m-3 rounded-3xl"
      >
        <div
          className="relative w-full aspect-[2/1] sm:aspect-[2/1] lg:aspect-[21/6] min-h-[100px] sm:min-h-[180px] lg:min-h-[220px] overflow-hidden"
          style={{ backgroundColor: "#07305e" }}
        >
          <div className="absolute inset-y-0 right-0 w-1/2 overflow-hidden sm:w-[45%]">
            <div className="absolute inset-0 animate-pulse bg-white/5" />
          </div>

          <div
            className="absolute inset-0 z-10"
            style={{
              background:
                "linear-gradient(to right, #07305e 0%, rgba(7, 48, 94, 0) 100%)",
            }}
          />

          <div className="relative z-20 flex h-full w-1/2 items-center px-3 sm:w-[55%] sm:px-6 lg:px-12">
            <div className="w-full max-w-xl space-y-2 text-left sm:space-y-3">
              <div className="h-6 w-3/4 animate-pulse rounded-md bg-white/10 sm:h-10 lg:h-12" />
              <div className="space-y-1.5">
                <div className="h-3 w-full animate-pulse rounded bg-white/10 sm:h-5" />
                <div className="h-3 w-5/6 animate-pulse rounded bg-white/10 sm:h-5" />
              </div>
              <div className="mt-3 h-9 w-28 animate-pulse rounded-full bg-white/10 sm:h-11 sm:w-36" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Hero carousel"
      className="relative overflow-hidden m-3 rounded-3xl"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="relative">
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${currentIndex * 100}%)` }}
        >
          {slides.map((hero: HeroSection, index) => {
            const imageUrl = hero.imageUrl || PLACEHOLDER_IMAGE;
            const title = hero.title || "Novaorizon";
            const isActive = currentIndex === index;

            return (
              <div
                key={hero._id || index}
                className="relative flex-shrink-0 w-full"
                aria-hidden={!isActive}
              >
                <Link
                  href={hero.cta_link || "#"}
                  className="block"
                  tabIndex={isActive ? 0 : -1}
                >
                  {/*
                    Text left · Image right (all screens).
                    The overlay spans the full hero: #07305e on the left,
                    fading out to the right. imagePosition controls whether
                    the image sits behind or above that overlay.
                    CTA uses accent (orange) for contrast.
                  */}
                  <div
                    className="relative w-full aspect-[2/1] sm:aspect-[2/1] lg:aspect-[21/6] min-h-[120px] sm:min-h-[180px] lg:min-h-[220px]"
                    style={{ backgroundColor: "#07305e" }}
                  >
                    {/* Image — behind the full-width overlay */}
                    {hero.imagePosition !== "above" && (
                      <div className="absolute inset-y-0 right-0 z-0 w-1/2 overflow-hidden sm:w-[45%]">
                        <Image
                          src={imageUrl}
                          alt={title}
                          fill
                          className="object-contain"
                          priority={index === 0}
                          sizes="(min-width: 640px) 45vw, 50vw"
                        />
                      </div>
                    )}

                    {/* Full-width overlay over a solid background */}
                    <div
                      className="absolute inset-0 z-10"
                      style={{
                        background:
                          "linear-gradient(to right, #07305e 0%, rgba(7, 48, 94, 0) 100%)",
                      }}
                    />

                    {/* Image — above the overlay */}
                    {hero.imagePosition === "above" && (
                      <div className="absolute inset-y-0 right-0 z-20 w-1/2 overflow-hidden sm:w-[45%]">
                        <Image
                          src={imageUrl}
                          alt={title}
                          fill
                          className="object-contain"
                          priority={index === 0}
                          sizes="(min-width: 640px) 45vw, 50vw"
                        />
                      </div>
                    )}

                    {/* Text — left, above the overlay */}
                    <div className="relative z-30 flex h-full w-1/2 items-center px-3 sm:w-[55%] sm:px-6 lg:px-12">
                      <div className="w-full max-w-xl text-left">
                        <h1 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-extrabold text-white leading-[1.1] tracking-tight line-clamp-3 drop-shadow-lg">
                          {title}
                        </h1>

                        {hero.description && (
                          <p className="mt-1.5 sm:mt-3 text-xs leading-snug sm:text-base lg:text-lg text-white/90 line-clamp-2 drop-shadow">
                            {hero.description}
                          </p>
                        )}

                        {hero.cta_text && (
                          <span className="mt-2.5 sm:mt-5 inline-flex items-center gap-1.5 sm:gap-2.5 rounded-full bg-accent px-4 sm:px-7 py-2 sm:py-2.5 text-xs sm:text-base lg:text-lg font-semibold text-accent-foreground shadow-md transition-colors hover:bg-accent/90">
                            {hero.cta_text}
                            <svg
                              className="h-3 w-3 sm:h-4 sm:w-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M9 5l7 7-7 7"
                              />
                            </svg>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      {/* Navigation dots — horizontal row anchored bottom-right */}
      {slides.length > 1 && (
        <div className="absolute bottom-3 sm:bottom-5 right-3 sm:right-5 flex flex-row gap-2 sm:gap-3 z-20">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              aria-label={`Go to slide ${index + 1}`}
              className={`h-2 w-2 sm:h-3 sm:w-3 rounded-full transition-all duration-300 ${
                index === currentIndex
                  ? "bg-primary scale-125 shadow-lg"
                  : "bg-white/40 hover:bg-white/70"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default HeaderScroll;