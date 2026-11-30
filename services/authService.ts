import { AuthResponse } from '../types';
import { GuideCode } from './guideLink';

/**
 * Validates the ticket ID by calling the Netlify Function endpoint.
 */
export const verifyTicket = async (ticketId: string, guide: GuideCode = 'GM'): Promise<AuthResponse> => {
  try {
    const response = await fetch('/.netlify/functions/verify-ticket', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ticketId, guide }),
    });

    const data: AuthResponse = await response.json();
    return data;
  } catch (error) {
    console.error("Auth Error:", error);
    return {
      success: false,
      error: 'network_error',
      message: 'Network error. Please try again.'
    };
  }
};

/**
 * Sends a request to recover the ticket ID via Email or Phone.
 * Triggers a webhook to Make.com
 */
export const requestTicketRecovery = async (contact: string): Promise<{ success: boolean; message: string }> => {
    try {
      const response = await fetch('/.netlify/functions/forgot-ticket', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ contact }),
      });
  
      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Recovery Error:", error);
      return {
        success: false,
        message: 'Network error. Could not send request.'
      };
    }
  };