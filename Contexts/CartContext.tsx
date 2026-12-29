import React, { createContext, useContext, useReducer, useMemo, useCallback, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';

export type CartItem = {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  imageUrl: string;
  quantity: number;
  selectedSize: string;   
  selectedColor: string;
  flashSaleItemId?: string;
  flashSaleCampaignId?: string;
  variantKey?: string;
};

type CartState = {
  items: CartItem[];
};

type CartAction =

  | { type: 'ADD_TO_CART'; payload: { product: any; quantity: number; selectedSize: string; selectedColor: string } }
  | { type: 'REMOVE_FROM_CART'; payload: { id: string; selectedSize: string; selectedColor: string; flashSaleItemId?: string; flashSaleCampaignId?: string; variantKey?: string } }
  | { type: 'SET_CART'; payload: { items: CartItem[] } }
  | { type: 'CLEAR_CART' };

const CartContext = createContext<{
  state: CartState;
  addToCart: (product: any, quantity: number, size: string, color: string) => void;
  removeFromCart: (id: string, size: string, color: string, flashSaleItemId?: string, flashSaleCampaignId?: string, variantKey?: string) => void;
  clearCart: () => void;
} | null>(null);

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'SET_CART':
      return { ...state, items: action.payload.items };

    case 'ADD_TO_CART': {
      const { product, quantity, selectedSize, selectedColor } = action.payload;
      const flashSaleItemId = String(product.flashSaleItemId || '').trim() || undefined;
      const flashSaleCampaignId = String(product.flashSaleCampaignId || '').trim() || undefined;
      const variantKey = String(product.variantKey || '').trim()
        || [selectedSize, selectedColor].filter((value) => value && value !== 'Standard').join(' / ');
      
      const existingItemIdx = state.items.findIndex(
        (item) => 
          item.id === product.id && 
          item.selectedSize === selectedSize && 
          item.selectedColor === selectedColor &&
          item.flashSaleItemId === flashSaleItemId &&
          item.flashSaleCampaignId === flashSaleCampaignId &&
          item.variantKey === variantKey
      );

      if (existingItemIdx > -1) {
        const newItems = [...state.items];
        newItems[existingItemIdx].quantity += quantity;
        return { ...state, items: newItems };
      }

      const newItem: CartItem = {
        id: product.id,
        name: product.name,
        price: parseFloat(product.price || product.retailPrice || '0'),
        originalPrice: product.originalPrice == null
          ? undefined
          : parseFloat(product.originalPrice),
        imageUrl: product.cartImageUrl || product.imageUrl,
        quantity: quantity,
        selectedSize: selectedSize || 'M',
        selectedColor: selectedColor || 'Standard',
        flashSaleItemId,
        flashSaleCampaignId,
        variantKey: variantKey || undefined,
      };

      return { ...state, items: [...state.items, newItem] };
    }

    case 'REMOVE_FROM_CART': {
      const { id, selectedSize, selectedColor, flashSaleItemId, flashSaleCampaignId, variantKey } = action.payload;
      return {
        ...state,
        items: state.items.filter(
          (item) => 
            !(item.id === id &&
              item.selectedSize === selectedSize &&
              item.selectedColor === selectedColor &&
              (!flashSaleItemId || item.flashSaleItemId === flashSaleItemId) &&
              (!flashSaleCampaignId || item.flashSaleCampaignId === flashSaleCampaignId) &&
              (!variantKey || item.variantKey === variantKey))
        ),
      };
    }

    case 'CLEAR_CART':
      return { ...state, items: [] };

    default:
      return state;
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  // 🎯 THE FIX: Ensure useReducer outputs exactly [state, dispatch] down to your callback loops
  const [state, dispatch] = useReducer(cartReducer, { items: [] });

  // Load persisted cart on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await SecureStore.getItemAsync('cart');
        if (!raw) return;
        const items = JSON.parse(raw);
        if (mounted && Array.isArray(items)) {
          dispatch({ type: 'SET_CART', payload: { items } });
        }
      } catch (e) {
        console.warn('Failed to restore cart from SecureStore', e);
      }
    })();
    return () => { mounted = false; };
  }, []);

  // Persist cart whenever it changes
  useEffect(() => {
    (async () => {
      try {
        await SecureStore.setItemAsync('cart', JSON.stringify(state.items));
      } catch (e) {
        console.warn('Failed to persist cart', e);
      }
    })();
  }, [state.items]);

  const addToCart = useCallback((product: any, quantity: number, selectedSize: string, selectedColor: string) => {
    dispatch({ 
      type: 'ADD_TO_CART', 
      payload: { product, quantity, selectedSize, selectedColor } 
    });
  }, []);

  const removeFromCart = useCallback((
    id: string,
    selectedSize: string,
    selectedColor: string,
    flashSaleItemId?: string,
    flashSaleCampaignId?: string,
    variantKey?: string,
  ) => {
    dispatch({ 
      type: 'REMOVE_FROM_CART', 
      payload: {
        id,
        selectedSize,
        selectedColor,
        flashSaleItemId,
        flashSaleCampaignId,
        variantKey,
      }
    });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: 'CLEAR_CART' });
    (async () => { try { await SecureStore.deleteItemAsync('cart'); } catch {} })();
  }, []);

  const contextValue = useMemo(() => ({
    state,
    addToCart,
    removeFromCart,
    clearCart
  }), [state, addToCart, removeFromCart, clearCart]);

  return <CartContext.Provider value={contextValue}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
}
