import { google } from 'googleapis';
import { logger } from './logger';

let connectionSettings: any;

async function getAccessToken() {
  if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token;
  }
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=google-mail',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  const accessToken = connectionSettings?.settings?.access_token || connectionSettings.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error('Gmail not connected');
  }
  return accessToken;
}

// WARNING: Never cache this client.
// Access tokens expire, so a new client must be created each time.
// Always call this function again to get a fresh client.
export async function getUncachableGmailClient() {
  const accessToken = await getAccessToken();

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({
    access_token: accessToken
  });

  return google.gmail({ version: 'v1', auth: oauth2Client });
}

export interface MaybankEmail {
  id: string;
  subject: string;
  from: string;
  date: Date;
  body: string;
  snippet: string;
}

/**
 * Format date for Gmail query (YYYY/MM/DD)
 */
function formatGmailDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}/${month}/${day}`;
}

/**
 * Fetch emails from Maybank notification addresses
 * @param options - Fetch options
 * @param options.maxResults - Maximum number of emails to fetch (default: 50)
 * @param options.startDate - Start date for filtering (inclusive)
 * @param options.endDate - End date for filtering (inclusive)
 * @param options.unreadOnly - Only fetch unread emails (default: true for backward compatibility)
 */
export async function fetchMaybankEmails(options: {
  maxResults?: number;
  startDate?: Date;
  endDate?: Date;
  unreadOnly?: boolean;
} = {}): Promise<MaybankEmail[]> {
  const { maxResults = 50, startDate, endDate, unreadOnly = true } = options;
  
  try {
    const gmail = await getUncachableGmailClient();
    
    // Build query with date filters
    const queryParts: string[] = [];
    
    // Base filter: emails from Maybank
    queryParts.push('(from:Maybank_Notification_Trx@maybank.co.id OR from:m2uAdvisor@maybank.co.id)');
    
    // Add unread filter if requested
    if (unreadOnly) {
      queryParts.push('is:unread');
    }
    
    // Add date filters
    if (startDate) {
      queryParts.push(`after:${formatGmailDate(startDate)}`);
    }
    
    if (endDate) {
      // Gmail's before: is EXCLUSIVE, so add 1 day to make the range inclusive
      const inclusiveEndDate = new Date(endDate);
      inclusiveEndDate.setDate(inclusiveEndDate.getDate() + 1);
      queryParts.push(`before:${formatGmailDate(inclusiveEndDate)}`);
    }
    
    const query = queryParts.join(' ');
    
    logger.info('📧 Fetching Maybank emails from Gmail', { query, maxResults });
    
    // List messages
    const listResponse = await gmail.users.messages.list({
      userId: 'me',
      q: query,
      maxResults,
    });
    
    const messages = listResponse.data.messages || [];
    
    if (messages.length === 0) {
      logger.info('✅ No new Maybank emails found');
      return [];
    }
    
    logger.info(`📬 Found ${messages.length} unread Maybank email(s)`);
    
    // Fetch full message details
    const emails: MaybankEmail[] = [];
    
    for (const message of messages) {
      if (!message.id) continue;
      
      try {
        const fullMessage = await gmail.users.messages.get({
          userId: 'me',
          id: message.id,
          format: 'full',
        });
        
        const headers = fullMessage.data.payload?.headers || [];
        const subject = headers.find(h => h.name?.toLowerCase() === 'subject')?.value || '';
        const from = headers.find(h => h.name?.toLowerCase() === 'from')?.value || '';
        const dateStr = headers.find(h => h.name?.toLowerCase() === 'date')?.value || '';
        
        // Extract email body
        let body = '';
        const payload = fullMessage.data.payload;
        
        if (payload?.body?.data) {
          body = Buffer.from(payload.body.data, 'base64').toString('utf-8');
        } else if (payload?.parts) {
          // Multi-part email
          for (const part of payload.parts) {
            if (part.mimeType === 'text/plain' && part.body?.data) {
              body = Buffer.from(part.body.data, 'base64').toString('utf-8');
              break;
            }
          }
          
          // Fallback to HTML if no plain text
          if (!body) {
            for (const part of payload.parts) {
              if (part.mimeType === 'text/html' && part.body?.data) {
                body = Buffer.from(part.body.data, 'base64').toString('utf-8');
                break;
              }
            }
          }
        }
        
        emails.push({
          id: message.id,
          subject,
          from,
          date: dateStr ? new Date(dateStr) : new Date(),
          body,
          snippet: fullMessage.data.snippet || '',
        });
        
      } catch (error) {
        logger.error('❌ Error fetching message details', { 
          messageId: message.id, 
          error: error instanceof Error ? error.message : String(error) 
        });
      }
    }
    
    logger.info(`✅ Successfully fetched ${emails.length} Maybank email(s)`);
    return emails;
    
  } catch (error) {
    logger.error('❌ Error fetching Maybank emails from Gmail', { 
      error: error instanceof Error ? error.message : String(error) 
    });
    throw error;
  }
}

/**
 * Mark an email as read
 */
export async function markEmailAsRead(emailId: string): Promise<void> {
  try {
    const gmail = await getUncachableGmailClient();
    
    await gmail.users.messages.modify({
      userId: 'me',
      id: emailId,
      requestBody: {
        removeLabelIds: ['UNREAD'],
      },
    });
    
    logger.debug('✅ Marked email as read', { emailId });
    
  } catch (error) {
    logger.error('❌ Error marking email as read', { 
      emailId, 
      error: error instanceof Error ? error.message : String(error) 
    });
    throw error;
  }
}

/**
 * Check if Gmail is connected
 */
export async function isGmailConnected(): Promise<boolean> {
  try {
    await getUncachableGmailClient();
    return true;
  } catch (error) {
    logger.debug('Gmail not connected', { error });
    return false;
  }
}
