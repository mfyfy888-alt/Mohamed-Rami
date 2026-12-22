export const OPEN_BOOKING_MODAL_EVENT = 'mr:open-booking-modal';

export interface BookingModalPrefill {
  topic?:
    | 'new_website'
    | 'restaurant_menu'
    | 'dashboard'
    | 'ecommerce'
    | 'redesign'
    | 'consultation';
  notes?: string;
}

export function triggerBookingModal(prefill?: BookingModalPrefill): void {
  window.dispatchEvent(
    new CustomEvent<BookingModalPrefill | undefined>(OPEN_BOOKING_MODAL_EVENT, {
      detail: prefill,
    }),
  );
}
