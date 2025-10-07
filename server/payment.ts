import { logger } from './logger.js';

export interface PaymentProvider {
  name: string;
  createInvoice(params: CreateInvoiceParams): Promise<PaymentInvoice>;
  verifyPayment(paymentId: string): Promise<PaymentVerification>;
  processWebhook(body: any): Promise<WebhookResult>;
}

export interface CreateInvoiceParams {
  userId: number;
  amount: number;
  currency: 'USD' | 'RUB' | 'TON';
  description: string;
  metadata?: Record<string, any>;
}

export interface PaymentInvoice {
  invoiceId: string;
  paymentUrl: string;
  amount: number;
  currency: string;
  status: 'pending' | 'paid' | 'expired' | 'cancelled';
}

export interface PaymentVerification {
  paymentId: string;
  status: 'success' | 'failed' | 'pending';
  amount: number;
  currency: string;
  userId: number;
  metadata?: Record<string, any>;
}

export interface WebhookResult {
  success: boolean;
  paymentId?: string;
  action?: 'payment_completed' | 'payment_failed' | 'payment_refunded';
}

class TelegramPaymentsAdapter implements PaymentProvider {
  name = 'telegram_payments';

  async createInvoice(params: CreateInvoiceParams): Promise<PaymentInvoice> {
    logger.info('TelegramPayments: Creating invoice (stub)', { params });
    
    return {
      invoiceId: `tg_invoice_${Date.now()}`,
      paymentUrl: `https://t.me/$YourBot?start=invoice_${Date.now()}`,
      amount: params.amount,
      currency: params.currency,
      status: 'pending',
    };
  }

  async verifyPayment(paymentId: string): Promise<PaymentVerification> {
    logger.info('TelegramPayments: Verifying payment (stub)', { paymentId });
    
    throw new Error('Telegram Payments not implemented yet - use CryptoBot for now');
  }

  async processWebhook(body: any): Promise<WebhookResult> {
    logger.info('TelegramPayments: Processing webhook (stub)', { body });
    
    return {
      success: false,
    };
  }
}

class CryptoBotAdapter implements PaymentProvider {
  name = 'cryptobot';

  async createInvoice(params: CreateInvoiceParams): Promise<PaymentInvoice> {
    logger.info('CryptoBot: Creating invoice (stub)', { params });
    
    return {
      invoiceId: `crypto_invoice_${Date.now()}`,
      paymentUrl: `https://t.me/CryptoBot?start=invoice_${Date.now()}`,
      amount: params.amount,
      currency: params.currency,
      status: 'pending',
    };
  }

  async verifyPayment(paymentId: string): Promise<PaymentVerification> {
    logger.info('CryptoBot: Verifying payment (stub)', { paymentId });
    
    throw new Error('CryptoBot not implemented yet');
  }

  async processWebhook(body: any): Promise<WebhookResult> {
    logger.info('CryptoBot: Processing webhook (stub)', { body });
    
    return {
      success: false,
    };
  }
}

class PaymentService {
  private provider: PaymentProvider;

  constructor(providerType: 'telegram' | 'cryptobot' = 'cryptobot') {
    if (providerType === 'telegram') {
      this.provider = new TelegramPaymentsAdapter();
    } else {
      this.provider = new CryptoBotAdapter();
    }
    
    logger.info(`PaymentService initialized with ${this.provider.name} provider`);
  }

  async createSubscriptionInvoice(userId: number, plan: 'basic' | 'premium'): Promise<PaymentInvoice> {
    const pricing = {
      basic: { amount: 0, description: 'Basic Plan - Free' },
      premium: { amount: 299, description: 'Premium Plan - $2.99/month' }, // $2.99 in cents
    };

    const planDetails = pricing[plan];
    
    return this.provider.createInvoice({
      userId,
      amount: planDetails.amount,
      currency: 'USD',
      description: planDetails.description,
      metadata: {
        plan,
        type: 'subscription',
      },
    });
  }

  async verifyPayment(paymentId: string): Promise<PaymentVerification> {
    return this.provider.verifyPayment(paymentId);
  }

  async processWebhook(body: any): Promise<WebhookResult> {
    return this.provider.processWebhook(body);
  }
}

export const paymentService = new PaymentService(
  process.env.PAYMENT_PROVIDER as 'telegram' | 'cryptobot' || 'cryptobot'
);
