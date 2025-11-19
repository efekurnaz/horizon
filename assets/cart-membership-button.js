import { Component } from '@theme/component';
import { CartAddEvent } from '@theme/events';
import { morphSection } from '@theme/section-renderer';

/**
 * A custom element that handles adding membership to cart.
 */
class CartMembershipButton extends Component {
  /** @type {string} */
  #variantId = '';

  /** @type {string} */
  #sellingPlanId = '';

  /** @type {string} */
  #originalText = '';

  connectedCallback() {
    super.connectedCallback();

    // Get variant and selling plan IDs from attributes
    this.#variantId = this.getAttribute('variant-id') || '';
    this.#sellingPlanId = this.getAttribute('selling-plan-id') || '';

    // Store original button text
    const button = this.querySelector('button');
    if (button) {
      this.#originalText = button.textContent || '';
    }

    // Listen for clicks on the button
    this.addEventListener('click', this.#handleClick);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('click', this.#handleClick);
  }

  /**
   * Handles button click events
   * @param {MouseEvent} event - The click event
   */
  #handleClick = async (event) => {
    if (!(event.target instanceof HTMLElement)) return;
    
    const button = event.target.closest('button');
    if (!button) return;

    event.preventDefault();

    // Prevent double clicks
    if (button.disabled) return;

    // Check if membership is already in cart
    const cartResponse = await fetch('/cart.js');
    /** @type {{items: Array<{variant_id: number, selling_plan_allocation?: {selling_plan?: {id: number}}}>}} */
    const cart = await cartResponse.json();
    
    const membershipInCart = cart.items.some(
      (item) => {
        return item.variant_id === parseInt(this.#variantId) && 
               item.selling_plan_allocation?.selling_plan?.id === parseInt(this.#sellingPlanId);
      }
    );

    if (membershipInCart) {
      // Show message that membership is already in cart
      button.textContent = 'Already in cart!';
      
      setTimeout(() => {
        button.textContent = this.#originalText;
      }, 2000);
      
      return;
    }

    // Disable button and show loading state
    button.disabled = true;
    button.textContent = 'Adding...';

    try {
      // Add to cart with selling plan
      const response = await fetch('/cart/add.js', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: this.#variantId,
          selling_plan: this.#sellingPlanId,
          quantity: 1,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to add to cart');
      }

      // Show success state
      button.textContent = 'Added!';

      // Fetch cart data to include in event
      const updatedCartResponse = await fetch('/cart.js');
      const updatedCart = await updatedCartResponse.json();

      // Get all cart-items-component sections that need updating
      const cartItemsComponents = document.querySelectorAll('cart-items-component');
      const sectionsToUpdate = new Set();
      
      cartItemsComponents.forEach((component) => {
        if (component instanceof HTMLElement && component.dataset.sectionId) {
          sectionsToUpdate.add(component.dataset.sectionId);
        }
      });

      // Fetch and update each section using proper morphing
      const sectionsArray = Array.from(sectionsToUpdate);
      const sectionsParam = sectionsArray.join(',');
      
      const sectionsResponse = await fetch(
        `${window.location.pathname}?sections=${sectionsParam}`
      );
      const sectionsData = await sectionsResponse.json();

      // Update each section using morphSection to preserve component state
      for (const sectionId of sectionsArray) {
        if (sectionsData[sectionId]) {
          morphSection(sectionId, sectionsData[sectionId]);
        }
      }

      // Dispatch cart event to trigger any other updates
      document.dispatchEvent(
        new CartAddEvent(updatedCart, this.#variantId, {
          source: 'cart-membership-button',
          itemCount: updatedCart.item_count,
          sections: sectionsData,
        })
      );
    } catch (error) {
      console.error('Error adding membership to cart:', error);
      button.textContent = 'Error - Try Again';

      // Reset button after delay on error
      setTimeout(() => {
        button.textContent = this.#originalText;
        button.disabled = false;
      }, 2000);
    }
  };
}

if (!customElements.get('cart-membership-button')) {
  customElements.define('cart-membership-button', CartMembershipButton);
}

