/**
 * Multipurpose Listing Section Controller
 * Provides multi-instance safe, accessible carousel navigation with smooth scrolling,
 * boundary detection, keyboard navigation, and responsive resize handling.
 */

(function () {
  'use strict';

  class MultipurposeListing {
    /**
     * @param {HTMLElement} sectionElement
     */
    constructor(sectionElement) {
      if (!sectionElement) return;

      this.section = sectionElement;
      this.sectionId = sectionElement.dataset.sectionId;
      this.isSlider = sectionElement.dataset.enableSlider === 'true';

      if (!this.isSlider) return;

      this.trackWrapper = this.section.querySelector('.mpl-track-wrapper');
      this.track = this.section.querySelector('.mpl-track');
      this.prevBtn = this.section.querySelector('.mpl-nav-prev');
      this.nextBtn = this.section.querySelector('.mpl-nav-next');

      if (!this.track) return;

      this.init();
    }

    init() {
      this.bindEvents();
      this.updateNavigationState();
    }

    bindEvents() {
      // Navigation button clicks
      if (this.prevBtn) {
        this.prevBtn.addEventListener('click', () => this.scroll('prev'));
      }

      if (this.nextBtn) {
        this.nextBtn.addEventListener('click', () => this.scroll('next'));
      }

      // Scroll event with throttle/requestAnimationFrame
      let ticking = false;
      this.track.addEventListener(
        'scroll',
        () => {
          if (!ticking) {
            window.requestAnimationFrame(() => {
              this.updateNavigationState();
              ticking = false;
            });
            ticking = true;
          }
        },
        { passive: true }
      );

      // Keyboard left/right arrows navigation when track is focused
      if (this.trackWrapper) {
        this.trackWrapper.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            this.scroll('prev');
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            this.scroll('next');
          }
        });
      }

      // Handle window resize dynamically
      window.addEventListener(
        'resize',
        () => {
          this.updateNavigationState();
        },
        { passive: true }
      );
    }

    /**
     * Calculates the width of one card plus its gap to determine scroll step.
     * @returns {number}
     */
    getScrollStep() {
      const firstItem = this.track.querySelector('.mpl-item');
      if (!firstItem) return this.track.clientWidth * 0.8;

      const style = window.getComputedStyle(this.track);
      const gap = parseFloat(style.gap || style.columnGap || 16);
      return firstItem.offsetWidth + gap;
    }

    /**
     * Smoothly scrolls the track.
     * @param {'prev' | 'next'} direction
     */
    scroll(direction) {
      const step = this.getScrollStep();
      const currentScroll = this.track.scrollLeft;
      const targetScroll =
        direction === 'next' ? currentScroll + step : currentScroll - step;

      this.track.scrollTo({
        left: targetScroll,
        behavior: 'smooth',
      });
    }

    /**
     * Updates disabled attribute and ARIA state of navigation buttons at boundaries.
     */
    updateNavigationState() {
      if (!this.prevBtn && !this.nextBtn) return;

      const scrollLeft = Math.ceil(this.track.scrollLeft);
      const maxScrollLeft = this.track.scrollWidth - this.track.clientWidth;

      // Tolerance of 2px for sub-pixel rendering discrepancies
      const atBeginning = scrollLeft <= 2;
      const atEnd = scrollLeft >= maxScrollLeft - 2;

      if (this.prevBtn) {
        this.prevBtn.disabled = atBeginning;
        this.prevBtn.setAttribute('aria-disabled', String(atBeginning));
      }

      if (this.nextBtn) {
        this.nextBtn.disabled = atEnd;
        this.nextBtn.setAttribute('aria-disabled', String(atEnd));
      }
    }
  }

  // Initialize all section instances on the page safely without global pollution
  function initAllSections() {
    const sections = document.querySelectorAll('.mpl-section');
    sections.forEach((sec) => {
      if (!sec.mplInstance) {
        sec.mplInstance = new MultipurposeListing(sec);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllSections);
  } else {
    initAllSections();
  }

  // Shopify Theme Editor dynamic lifecycle event support
  document.addEventListener('shopify:section:load', (e) => {
    const sec = e.target.querySelector('.mpl-section') || e.target;
    if (sec && sec.classList.contains('mpl-section')) {
      sec.mplInstance = new MultipurposeListing(sec);
    }
  });

  document.addEventListener('shopify:section:reorder', () => {
    initAllSections();
  });
})();

