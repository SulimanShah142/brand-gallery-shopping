export type NotificationDestination =
  | { kind: 'product'; id: string }
  | { kind: 'order'; id: string }
  | { kind: 'chat'; conversationId?: string }
  | { kind: 'flash-sales' }
  | { kind: 'products' }
  | { kind: 'home' };

const valueAsString = (value: unknown): string => {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const valueString = String(value).trim();
  return valueString === 'undefined' || valueString === 'null' ? '' : valueString;
};

const pathDestination = (rawUrl: string): NotificationDestination | null => {
  try {
    const url = new URL(rawUrl, 'https://app.invalid');
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const lower = parts.map((part) => part.toLowerCase());
    const productIndex = lower.findIndex((part) => part === 'product' || part === 'products');
    if (productIndex >= 0 && parts[productIndex + 1]) {
      return { kind: 'product', id: parts[productIndex + 1] };
    }
    const orderIndex = lower.findIndex((part) => part === 'order' || part === 'orders');
    if (orderIndex >= 0 && parts[orderIndex + 1]) {
      return { kind: 'order', id: parts[orderIndex + 1] };
    }
    if (lower.includes('chat')) {
      return {
        kind: 'chat',
        conversationId: valueAsString(url.searchParams.get('conversationId')) || undefined,
      };
    }
    if (lower.includes('flash-sales')) return { kind: 'flash-sales' };
    if (lower.includes('products')) return { kind: 'products' };
    return null;
  } catch {
    return null;
  }
};

export function resolveNotificationDestination(data: unknown): NotificationDestination {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { kind: 'home' };
  const payload = data as Record<string, unknown>;
  const type = valueAsString(payload.type).toUpperCase();
  const conversationId = valueAsString(payload.conversationId);
  const orderId = valueAsString(payload.orderId);
  const productId = valueAsString(payload.productId);
  const targetScreen = valueAsString(payload.targetScreen || payload.screen).toLowerCase();

  if (type === 'CHAT' || conversationId || targetScreen === 'support_chat') {
    return { kind: 'chat', conversationId: conversationId || undefined };
  }
  if (orderId && (type.startsWith('ORDER') || !productId)) {
    return { kind: 'order', id: orderId };
  }
  if (productId) return { kind: 'product', id: productId };
  if (targetScreen.includes('flash')) return { kind: 'flash-sales' };
  if (targetScreen === 'products' || targetScreen === 'catalog') return { kind: 'products' };

  const destination = pathDestination(valueAsString(payload.url || payload.deepLink));
  return destination || { kind: 'home' };
}
