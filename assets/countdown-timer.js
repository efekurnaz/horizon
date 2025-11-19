class CountdownTimer extends HTMLElement {
  #post_timer_text;
  #selectors;
  #template;
  #timeUnits;
  #endDate;
  #secondaryEndDate;
  #timer;
  #isSecondaryPhase;

  constructor() {
    super();
    this.#post_timer_text = this.dataset.post_timer_text || '';
    this.#selectors = {
      textOutput: ".js-text-output",
      semicolon: ".js-semicolon",
      firstNumberOutput: ".js-first-number-output",
      secondNumberOutput: ".js-second-number-output",
    };
    this.#template = this.querySelector("div");
    this.#timeUnits = {
      days: 24 * 60 * 60,
      hours: 60 * 60,
      minutes: 60,
      seconds: 1,
    };
    
    // Primary end date
    const dateStr = this.dataset.date || '';
    this.#endDate = new Date(
      dateStr.trim().replace(" ", "T")
    ).getTime();
    
    // Secondary end date (if provided)
    const secondaryDateStr = this.dataset.secondaryDate || '';
    this.#secondaryEndDate = secondaryDateStr ? new Date(
      secondaryDateStr.trim().replace(" ", "T")
    ).getTime() : null;
    
    this.#timer = 0;
    this.#isSecondaryPhase = false;
  }

  connectedCallback() {
    if (!this.#template) return;
    
    this.innerHTML = "";
    this.#createOutputs();
    this.#updateCountdown();
    setTimeout(() => {
      this.classList.remove('opacity-0', 'translate-y-1/4')
    }, 500);
    this.interval = setInterval(this.#updateCountdown.bind(this), 1000);
  }

  #createOutputs() {
    if (!this.#template) return;
    
    const template = this.#template; // TypeScript control flow helper
    
    Object.keys(this.#timeUnits).forEach((unit, index) => {
      const counterTemplate = /** @type {HTMLElement} */ (template.cloneNode(true));
      counterTemplate.dataset.unit = unit;
      const textOutput = counterTemplate.querySelector(this.#selectors.textOutput);
      if (textOutput) {
        textOutput.textContent = window.countdownStrings?.[unit]?.singular || unit;
      }
      if (index && index === Object.keys(this.#timeUnits).length - 1) {
        counterTemplate.querySelector(this.#selectors.semicolon)?.remove();
      }
      this.appendChild(counterTemplate);
    });
  }

  #updateCountdown() {
    const now = new Date(window.shop?.hours || Date.now()).getTime();
    this.#timer += 1000;
    
    // Determine which end date to use
    let currentEndDate = this.#endDate;
    let remainingTime;
    
    if (!this.#isSecondaryPhase) {
      // Check if primary timer has expired
      remainingTime = Math.max(0, Math.floor((this.#endDate - now - this.#timer) / 1000));
      
      if (remainingTime === 0 && this.#secondaryEndDate) {
        // Switch to secondary phase
        this.#isSecondaryPhase = true;
        this.#timer = 0; // Reset timer for secondary phase
        currentEndDate = this.#secondaryEndDate;
        remainingTime = Math.max(0, Math.floor((currentEndDate - now) / 1000));
      }
    } else {
      // We're in secondary phase
      currentEndDate = this.#secondaryEndDate;
      remainingTime = Math.max(0, Math.floor((currentEndDate - now) / 1000));
    }

    if (remainingTime === 0) {
      if (this.#post_timer_text !== "") {
        this.innerHTML = this.#post_timer_text;
      } else {
        Object.keys(this.#timeUnits).forEach((unit) =>
          this.#updateUnit(unit, 0)
        );
      }
      return;
    }

    Object.entries(this.#timeUnits).forEach(([unit, seconds]) => {
      const value = Math.floor(remainingTime / seconds);
      remainingTime %= seconds;
      this.#updateUnit(unit, value);
    });
  }

  /**
   * @param {string} unit
   * @param {number} value
   */
  #updateUnit(unit, value) {
    const unitWrapper = /** @type {HTMLElement | null} */ (this.querySelector(`[data-unit="${unit}"]`));
    if (!unitWrapper) return;
    
    if (["days", "hours"].includes(unit)) {
      unitWrapper.style.display = value > 0 ? "" : "none";
    }

    // Only update text label if the value crosses the singular/plural boundary (1)
    const previousValue = parseInt(unitWrapper.dataset.value || '0');
    const crossedBoundary = (previousValue <= 1 && value > 1) || (previousValue > 1 && value <= 1) || previousValue === 0;
    
    if (crossedBoundary) {
      const textOutput = unitWrapper.querySelector(this.#selectors.textOutput);
      if (textOutput) {
        textOutput.textContent =
          value <= 1
            ? window.countdownStrings?.[unit]?.singular || unit
            : window.countdownStrings?.[unit]?.plural || unit;
      }
      unitWrapper.dataset.value = String(value);
    }

    const outputs = [
      unitWrapper.querySelector(this.#selectors.firstNumberOutput),
      unitWrapper.querySelector(this.#selectors.secondNumberOutput),
    ];

    const newOutputs = [Math.floor(value / 10), value % 10];

    newOutputs.forEach((newOutput, index) => {
      const output = outputs[index];
      if (!output) return;
      
      const currentValue = output.textContent;
      if (currentValue !== '' && parseInt(currentValue) === newOutput) {
        return;
      }
      if (this.dataset.animate !== "true" || this.#timer === 1000) {
        output.textContent = String(newOutput);
        return;
      }

      const firstAnim = output.animate(
        [
          { transform: "translateY(0)", opacity: 1 },
          { transform: "translateY(-50%)", opacity: 0 },
        ],
        {
          duration: 200,
          easing: "ease-out",
          fill: "forwards",
        }
      );

      firstAnim.onfinish = () => {
        if (!output) return;
        output.textContent = String(newOutput);
        /** @type {HTMLElement} */ (output).style.transform = "translateY(50%)";
        output.animate(
          [
            { transform: "translateY(50%)", opacity: 0 },
            { transform: "translateY(0)", opacity: 1 },
          ],
          {
            duration: 200,
            easing: "ease-out",
            fill: "forwards",
          }
        );
      };
    });
  }
}

if (!customElements.get('countdown-timer')) {
  customElements.define("countdown-timer", CountdownTimer);
}

export default CountdownTimer;