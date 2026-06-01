'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';

// ── Shared Icons ─────────────────────────────────────────────────────────────

function CheckIcon() {
  return (
    <svg className="w-4 h-4 text-[#0F5C53] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg className="w-4 h-4 text-[#6B7D79] flex-shrink-0 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className="w-4 h-4 text-[#6B7D79]/60 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );
}

// ── 1. SearchableAutocomplete Component ──────────────────────────────────────
// Used for: City/Location, Dream Role, Job Title.
// Requirements: Searchable, filter suggestions while typing, allows custom entry, keyboard navigation.

interface SearchableAutocompleteProps {
  value: string;
  onChange: (val: string) => void;
  options: readonly string[] | string[];
  placeholder?: string;
  hasError?: boolean;
  className?: string;
  name?: string;
}

export function SearchableAutocomplete({
  value,
  onChange,
  options,
  placeholder = 'Select or type...',
  hasError = false,
  className = '',
  name
}: SearchableAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState(value);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync search input with value when value changes externally or dropdown is closed
  useEffect(() => {
    if (!isOpen) {
      setSearch(value);
    }
  }, [value, isOpen]);

  // Filter options based on search text
  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return options;
    return options.filter((opt) => opt.toLowerCase().includes(query));
  }, [options, search]);

  // Show "Use custom value" option if the typed search doesn't exactly match any option (case-insensitive)
  const exactMatchExists = useMemo(() => {
    const query = search.trim().toLowerCase();
    return options.some((opt) => opt.toLowerCase() === query);
  }, [options, search]);

  const showCustomOption = search.trim() !== '' && !exactMatchExists;

  // Total items in dropdown includes options plus custom option if shown
  const dropdownItemsCount = filteredOptions.length + (showCustomOption ? 1 : 0);

  // Click outside listener to close dropdown and commit typed value
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        if (isOpen) {
          // Commit custom value on blur if allowed
          if (search.trim() !== value) {
            // Find if there is a case-insensitive match first to standardise capitalization
            const matchingOpt = options.find(
              (opt) => opt.toLowerCase() === search.trim().toLowerCase()
            );
            onChange(matchingOpt ?? search.trim());
          }
          setIsOpen(false);
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, search, value, options, onChange]);

  const selectOption = (opt: string) => {
    onChange(opt);
    setSearch(opt);
    setIsOpen(false);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
        setHighlightedIndex(0);
        e.preventDefault();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        setHighlightedIndex((prev) => (prev + 1) % dropdownItemsCount);
        e.preventDefault();
        break;
      case 'ArrowUp':
        setHighlightedIndex((prev) => (prev - 1 + dropdownItemsCount) % dropdownItemsCount);
        e.preventDefault();
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
          selectOption(filteredOptions[highlightedIndex]);
        } else if (highlightedIndex === filteredOptions.length && showCustomOption) {
          selectOption(search.trim());
        } else if (search.trim()) {
          // If something is typed but no item highlighted, use typed value
          const matchingOpt = options.find(
            (opt) => opt.toLowerCase() === search.trim().toLowerCase()
          );
          selectOption(matchingOpt ?? search.trim());
        } else {
          setIsOpen(false);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSearch(value);
        inputRef.current?.blur();
        e.preventDefault();
        break;
      case 'Tab':
        // Commit current typed text
        if (search.trim() !== value) {
          const matchingOpt = options.find(
            (opt) => opt.toLowerCase() === search.trim().toLowerCase()
          );
          onChange(matchingOpt ?? search.trim());
        }
        setIsOpen(false);
        break;
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setHighlightedIndex(0);
    if (!isOpen) setIsOpen(true);
  };

  const handleFocus = () => {
    setIsOpen(true);
    setHighlightedIndex(-1);
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          name={name}
          value={search}
          onChange={handleInputChange}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full bg-white border ${
            hasError
              ? 'border-red-300 focus:border-red-400 focus:ring-red-100/30'
              : 'border-[#D9E5E2] focus:border-[#0F5C53] focus:ring-[#5FD3C4]/20'
          } rounded-xl px-4 py-3.5 outline-none transition-all duration-300 hover:border-[#1E8E7E] placeholder:text-[#6B7D79]/60 shadow-sm text-[#12312D] pr-10`}
          autoComplete="off"
        />
        <button
          type="button"
          onClick={() => {
            setIsOpen(!isOpen);
            if (!isOpen) {
              setTimeout(() => inputRef.current?.focus(), 50);
            }
          }}
          className="absolute inset-y-0 right-0 flex items-center px-4 text-[#6B7D79] hover:text-[#0F5C53]"
          tabIndex={-1}
        >
          <div className={isOpen ? 'rotate-180 transition-transform duration-300' : 'transition-transform duration-300'}>
            <ChevronDownIcon />
          </div>
        </button>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-2 bg-white/95 backdrop-blur-md border border-[#D9E5E2] rounded-2xl shadow-[0_12px_30px_rgba(0,0,0,0.08)] overflow-hidden transition-all duration-200">
          <ul className="max-h-60 overflow-y-auto py-2 divide-y divide-gray-50/50">
            {filteredOptions.length === 0 && !showCustomOption ? (
              <li className="px-4 py-3 text-sm text-[#6B7D79]/80 text-center">
                No matches found. Type to add your own.
              </li>
            ) : (
              filteredOptions.map((opt, index) => {
                const isSelected = value === opt;
                const isHighlighted = highlightedIndex === index;
                return (
                  <li
                    key={opt}
                    onClick={() => selectOption(opt)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={`flex items-center justify-between px-4 py-3 text-sm text-[#12312D] cursor-pointer transition-colors duration-150 ${
                      isHighlighted ? 'bg-[#5FD3C4]/15 font-medium' : ''
                    } ${isSelected ? 'bg-[#5FD3C4]/10 text-[#0F5C53]' : ''}`}
                  >
                    <span className="truncate">{opt}</span>
                    {isSelected && <CheckIcon />}
                  </li>
                );
              })
            )}

            {showCustomOption && (
              <li
                onClick={() => selectOption(search.trim())}
                onMouseEnter={() => setHighlightedIndex(filteredOptions.length)}
                className={`flex items-center gap-2 px-4 py-3 text-sm text-[#0F5C53] cursor-pointer transition-colors duration-150 font-semibold border-t border-[#D9E5E2]/40 ${
                  highlightedIndex === filteredOptions.length ? 'bg-[#5FD3C4]/15' : 'bg-gray-50/50'
                }`}
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#0F5C53]/10 text-xs">
                  +
                </span>
                <span className="truncate">Use &ldquo;{search.trim()}&rdquo;</span>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── 2. SearchableCombobox Component ──────────────────────────────────────────
// Used for: Domain / Field.
// Requirements: Single select, controlled values ONLY (no custom fallback), searchable.

interface SearchableComboboxProps {
  value: string;
  onChange: (val: string) => void;
  options: readonly string[] | string[];
  placeholder?: string;
  hasError?: boolean;
  className?: string;
  name?: string;
}

export function SearchableCombobox({
  value,
  onChange,
  options,
  placeholder = 'Select an option...',
  hasError = false,
  className = '',
  name
}: SearchableComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Filter options based on search query
  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return options;
    return options.filter((opt) => opt.toLowerCase().includes(query));
  }, [options, search]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // When opening dropdown, reset search query and focus the internal search bar
  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setHighlightedIndex(-1);
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  const selectOption = (opt: string) => {
    onChange(opt);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        setIsOpen(true);
        e.preventDefault();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        setHighlightedIndex((prev) => (prev + 1) % filteredOptions.length);
        e.preventDefault();
        break;
      case 'ArrowUp':
        setHighlightedIndex((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
        e.preventDefault();
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
          selectOption(filteredOptions[highlightedIndex]);
        } else if (filteredOptions.length > 0 && search.trim() !== '') {
          selectOption(filteredOptions[0]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        e.preventDefault();
        break;
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        className={`w-full bg-white border ${
          hasError
            ? 'border-red-300 focus:border-red-400'
            : 'border-[#D9E5E2] focus:border-[#0F5C53] focus:ring-[#5FD3C4]/20'
        } rounded-xl px-4 py-3.5 outline-none transition-all duration-300 hover:border-[#1E8E7E] text-left shadow-sm text-[#12312D] flex items-center justify-between cursor-pointer`}
      >
        <span className={value ? 'text-[#12312D]' : 'text-[#6B7D79]/60'}>
          {value || placeholder}
        </span>
        <div className={isOpen ? 'rotate-180 transition-transform duration-300' : 'transition-transform duration-300'}>
          <ChevronDownIcon />
        </div>
      </button>
      <input type="hidden" name={name} value={value} />

      {/* Dropdown Card */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-2 bg-white/95 backdrop-blur-md border border-[#D9E5E2] rounded-2xl shadow-[0_12px_30px_rgba(0,0,0,0.08)] overflow-hidden transition-all duration-200">
          {/* Internal search input */}
          <div className="relative border-b border-[#D9E5E2]/50 p-2 bg-[#F4F7F6]/30">
            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
              <SearchIcon />
            </div>
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setHighlightedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search..."
              className="w-full bg-white border border-[#D9E5E2]/80 rounded-lg pl-9 pr-4 py-2 text-sm outline-none transition-all duration-200 focus:border-[#0F5C53] focus:ring-1 focus:ring-[#0F5C53]/10 text-[#12312D]"
              autoComplete="off"
            />
          </div>

          <ul className="max-h-56 overflow-y-auto py-2 divide-y divide-gray-50/50">
            {filteredOptions.length === 0 ? (
              <li className="px-4 py-3 text-sm text-[#6B7D79]/80 text-center">
                No matches found
              </li>
            ) : (
              filteredOptions.map((opt, index) => {
                const isSelected = value === opt;
                const isHighlighted = highlightedIndex === index;
                return (
                  <li
                    key={opt}
                    onClick={() => selectOption(opt)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={`flex items-center justify-between px-4 py-3 text-sm text-[#12312D] cursor-pointer transition-colors duration-150 ${
                      isHighlighted ? 'bg-[#5FD3C4]/15 font-medium' : ''
                    } ${isSelected ? 'bg-[#5FD3C4]/10 text-[#0F5C53]' : ''}`}
                  >
                    <span className="truncate">{opt}</span>
                    {isSelected && <CheckIcon />}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── 3. DropdownSelect Component ──────────────────────────────────────────────
// Used for: Preferred Work Location, Company Type.
// Requirements: Fixed options list, premium aesthetic, custom select drop-down with keyboard navigation.

interface DropdownSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: readonly string[] | string[];
  placeholder?: string;
  hasError?: boolean;
  className?: string;
  name?: string;
}

export function DropdownSelect({
  value,
  onChange,
  options,
  placeholder = 'Choose option...',
  hasError = false,
  className = '',
  name
}: DropdownSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectOption = (opt: string) => {
    onChange(opt);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        setIsOpen(true);
        // Highlight already selected if present
        const currentIdx = options.findIndex((opt) => opt === value);
        setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
        e.preventDefault();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        setHighlightedIndex((prev) => (prev + 1) % options.length);
        e.preventDefault();
        break;
      case 'ArrowUp':
        setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
        e.preventDefault();
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < options.length) {
          selectOption(options[highlightedIndex]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        e.preventDefault();
        break;
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) {
            const currentIdx = options.findIndex((opt) => opt === value);
            setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
          }
        }}
        onKeyDown={handleKeyDown}
        className={`w-full bg-white border ${
          hasError
            ? 'border-red-300 focus:border-red-400'
            : 'border-[#D9E5E2] focus:border-[#0F5C53] focus:ring-[#5FD3C4]/20'
        } rounded-xl px-4 py-3.5 outline-none transition-all duration-300 hover:border-[#1E8E7E] text-left shadow-sm text-[#12312D] flex items-center justify-between cursor-pointer`}
      >
        <span className={value ? 'text-[#12312D]' : 'text-[#6B7D79]/60'}>
          {value || placeholder}
        </span>
        <div className={isOpen ? 'rotate-180 transition-transform duration-300' : 'transition-transform duration-300'}>
          <ChevronDownIcon />
        </div>
      </button>
      <input type="hidden" name={name} value={value} />

      {/* Options Dropdown */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-2 bg-white/95 backdrop-blur-md border border-[#D9E5E2] rounded-2xl shadow-[0_12px_30px_rgba(0,0,0,0.08)] overflow-hidden transition-all duration-200">
          <ul className="max-h-60 overflow-y-auto py-2 divide-y divide-gray-50/50">
            {options.map((opt, index) => {
              const isSelected = value === opt;
              const isHighlighted = highlightedIndex === index;
              return (
                <li
                  key={opt}
                  onClick={() => selectOption(opt)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={`flex items-center justify-between px-4 py-3 text-sm text-[#12312D] cursor-pointer transition-colors duration-150 ${
                    isHighlighted ? 'bg-[#5FD3C4]/15 font-medium' : ''
                  } ${isSelected ? 'bg-[#5FD3C4]/10 text-[#0F5C53]' : ''}`}
                >
                  <span className="truncate">{opt}</span>
                  {isSelected && <CheckIcon />}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
