'use client';

import React, { useState } from 'react';

// ── Star Icon Component ──────────────────────────────────────────────────────

interface StarIconProps {
  filled: boolean;
  preview: boolean;
  className?: string;
}

function StarIcon({ filled, preview, className = '' }: StarIconProps) {
  return (
    <svg
      className={`w-5 h-5 transition-all duration-200 ${className}`}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

// ── Stars Mapping Helpers ────────────────────────────────────────────────────

export function starsToProficiency(stars: number): string {
  if (stars <= 0) return '';
  if (stars === 1) return 'Poor';
  if (stars === 2) return 'Beginner';
  if (stars === 3) return 'Intermediate';
  if (stars === 4) return 'Advanced';
  return 'Expert';
}

export function proficiencyToStars(proficiency: string): number {
  if (!proficiency) return 0;
  switch (proficiency.toLowerCase()) {
    case 'poor': return 1;
    case 'beginner': return 2;
    case 'intermediate': return 3;
    case 'advanced': return 4;
    case 'expert': return 5;
    default: return 0;
  }
}

// ── Reusable SkillRatingStars Component ──────────────────────────────────────

interface SkillRatingStarsProps {
  value: string; // "Beginner" | "Intermediate" | "Advanced" | "Expert" | ""
  onChange: (proficiency: string) => void;
  disabled?: boolean;
}

export function SkillRatingStars({ value, onChange, disabled = false }: SkillRatingStarsProps) {
  const selectedStars = proficiencyToStars(value);
  const [hoveredStars, setHoveredStars] = useState(0);

  const handleSelect = (stars: number) => {
    if (disabled) return;
    if (stars === selectedStars) {
      // Toggle off if clicking the already selected star
      onChange('');
    } else {
      // Map selected stars to database-compatible proficiency string
      const newProficiency = starsToProficiency(stars);
      onChange(newProficiency);
    }
  };

  return (
    <div
      className="flex items-center gap-1.5 py-1"
      onMouseLeave={() => setHoveredStars(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        // Determine whether this star should be rendered as filled or outline
        const isHovered = hoveredStars > 0;
        const isFilled = isHovered ? star <= hoveredStars : star <= selectedStars;
        const isPreviewActive = isHovered && star <= hoveredStars;

        return (
          <button
            key={star}
            type="button"
            disabled={disabled}
            onClick={() => handleSelect(star)}
            onMouseEnter={() => setHoveredStars(star)}
            className={`p-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#5FD3C4]/60 transition-transform duration-150 ${
              disabled
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-pointer hover:scale-115 active:scale-95'
            }`}
            aria-label={`Rate ${star} star${star !== 1 ? 's' : ''} out of 5`}
          >
            <StarIcon
              filled={isFilled}
              preview={isPreviewActive}
              className={`${
                isFilled
                  ? isPreviewActive
                    ? 'text-[#5FD3C4] filter drop-shadow-[0_0_4px_rgba(95,211,196,0.3)]'
                    : 'text-[#0F5C53]'
                  : 'text-[#D9E5E2] hover:text-[#1E8E7E]/50'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
