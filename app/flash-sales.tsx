import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { API_URL } from '@/lib/config';
import { useLanguage } from '@/Contexts/LanguageContext';
import CachedImage from '@/components/CachedImage';
import SkeletonGrid from '@/components/SkeletonGrid';

const { width } = Dimensions.get('window');
const PRODUCT_CARD_WIDTH = (width - 42) / 2;

type FlashSaleItem = {
  id: string;
  productId?: string | null;
  campaignId?: string | null;
  imageUrl?: string | null;

  name?: string;
  nameFa?: string;
  namePs?: string;
  name_fa?: string;
  name_ps?: string;

  salePrice?: string | number;
  originalPrice?: string | number;

  deliveryPromise?: string;
  deliveryPromiseFa?: string;
  deliveryPromisePs?: string;
};

export default function FlashSalesPage() {
  const router = useRouter();
  const { locale, isRTL } = useLanguage();

  const [items, setItems] = useState<FlashSaleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  // =====================================================
  // LOCALIZED CONTENT
  // =====================================================

  const copy = useMemo(() => {
    if (locale === 'fa') {
      return {
        title: 'فروش ویژه',
        subtitle: 'فرصت‌های ویژه با قیمت‌های استثنایی',
        offers: 'پیشنهادهای ویژه',
        empty: 'در حال حاضر محصولی برای فروش ویژه موجود نیست.',
        error: 'بارگذاری محصولات ناموفق بود.',
        retry: 'تلاش دوباره',
        delivery: 'تحویل در ۲۴ تا ۴۸ ساعت',
        sale: 'فروش ویژه',
        back: 'بازگشت',
      };
    }

    if (locale === 'ps') {
      return {
        title: 'ځانګړی پلور',
        subtitle: 'ځانګړي محصولات په ځانګړو بیو',
        offers: 'ځانګړي وړاندیزونه',
        empty: 'اوس مهال د ځانګړي پلور محصولات نشته.',
        error: 'د محصولاتو بارول ناکام شول.',
        retry: 'بیا هڅه وکړئ',
        delivery: 'په ۲۴ تر ۴۸ ساعتونو کې تحویل',
        sale: 'ځانګړی پلور',
        back: 'شاته',
      };
    }

    return {
      title: 'FLASH SALE',
      subtitle: 'EXCLUSIVE DEALS. LIMITED AVAILABILITY.',
      offers: 'AVAILABLE OFFERS',
      empty: 'NO FLASH SALE ITEMS ARE AVAILABLE RIGHT NOW.',
      error: 'UNABLE TO LOAD FLASH SALE ITEMS.',
      retry: 'TRY AGAIN',
      delivery: 'Delivery in 24–48 hours',
      sale: 'FLASH SALE',
      back: 'BACK',
    };
  }, [locale]);

  // =====================================================
  // NUMBER FORMATTING
  // =====================================================

  const toLocalNumbers = useCallback(
    (value: string | number) => {
      const stringValue = String(value ?? '0');

      if (locale === 'en' || !locale) {
        return stringValue;
      }

      const digits = [
        '۰', '۱', '۲', '۳', '۴',
        '۵', '۶', '۷', '۸', '۹',
      ];

      return stringValue.replace(/[0-9]/g, (digit) =>
        digits[Number(digit)]
      );
    },
    [locale]
  );

  const formatPrice = useCallback(
    (value: string | number | undefined) => {
      if (value === undefined || value === null || value === '') {
        return '—';
      }

      const numericValue = Number(
        String(value).replace(/,/g, '')
      );

      if (!Number.isFinite(numericValue)) {
        return String(value);
      }

      const formatted = numericValue.toLocaleString('en-US');

      return isRTL
        ? `${toLocalNumbers(formatted)} افغانۍ`
        : `AFN ${formatted}`;
    },
    [isRTL, toLocalNumbers]
  );

  // =====================================================
  // PRODUCT DATA
  // =====================================================

  const loadFlashSales = useCallback(async () => {
    try {
      setError(false);

      const response = await fetch(
        `${API_URL}/api/flash-sales`
      );

      if (!response.ok) {
        throw new Error(
          `Flash Sale request failed: ${response.status}`
        );
      }

      const data = await response.json();

      setItems(
        Array.isArray(data?.items)
          ? data.items
          : []
      );
    } catch (err) {
      console.error('Flash Sale loading failed:', err);
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadFlashSales();
  }, [loadFlashSales]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    void loadFlashSales();
  }, [loadFlashSales]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    void loadFlashSales();
  }, [loadFlashSales]);

  // =====================================================
  // PRODUCT LOCALIZATION
  // =====================================================

  const getProductName = useCallback(
    (item: FlashSaleItem) => {
      if (locale === 'ps') {
        return item.namePs || item.name_ps || item.name || '';
      }

      if (locale === 'fa') {
        return item.nameFa || item.name_fa || item.name || '';
      }

      return item.name || '';
    },
    [locale]
  );

  const getDeliveryPromise = useCallback(
    (item: FlashSaleItem) => {
      if (locale === 'ps') {
        return item.deliveryPromisePs ||
          item.deliveryPromise ||
          copy.delivery;
      }

      if (locale === 'fa') {
        return item.deliveryPromiseFa ||
          item.deliveryPromise ||
          copy.delivery;
      }

      return item.deliveryPromise || copy.delivery;
    },
    [locale, copy]
  );

  // =====================================================
  // PRODUCT CARD
  // Matches the homepage product-card design.
  // =====================================================

  const renderProduct = useCallback(
    ({ item }: { item: FlashSaleItem }) => {
      const productName = getProductName(item);

      const salePrice = Number(
        String(item.salePrice ?? '').replace(/,/g, '')
      );

      const originalPrice = Number(
        String(item.originalPrice ?? '').replace(/,/g, '')
      );

      const hasDiscount =
        Number.isFinite(salePrice) &&
        Number.isFinite(originalPrice) &&
        originalPrice > salePrice &&
        originalPrice > 0;

      const discountPercentage = hasDiscount
        ? Math.round(
            ((originalPrice - salePrice) / originalPrice) * 100
          )
        : 0;

      return (
        <TouchableOpacity
          style={styles.productCard}
          activeOpacity={0.9}
          disabled={!item.productId}
          onPress={() => {
            if (item.productId) {
            router.push({
              pathname: '/product/[id]',
              params: {
                id: item.productId,
                flashSaleItemId: item.id,
                flashSaleCampaignId: item.campaignId || '',
                flashSalePrice: String(item.salePrice || ''),
              },
            } as any);
            }
          }}
        >
          {/* PRODUCT IMAGE */}

          <View style={styles.imageContainer}>
            {item.imageUrl ? (
              <CachedImage
                remoteUrl={item.imageUrl}
                style={styles.productImage}
              />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Ionicons
                  name="image-outline"
                  size={32}
                  color="#BBBBBB"
                />
              </View>
            )}

            {/* SALE BADGE */}

            <View
              style={[
                styles.badge,
                isRTL
                  ? { right: 8 }
                  : { left: 8 },
              ]}
            >
              <Text style={styles.badgeText}>
                {copy.sale}
              </Text>
            </View>

            {/* DISCOUNT BADGE */}

            {discountPercentage > 0 && (
              <View
                style={[
                  styles.discountBadge,
                  isRTL
                    ? { left: 8 }
                    : { right: 8 },
                ]}
              >
                <Text style={styles.discountBadgeText}>
                  -{toLocalNumbers(discountPercentage)}%
                </Text>
              </View>
            )}
          </View>

          {/* PRODUCT DETAILS */}

          <View
            style={[
              styles.productInfo,
              isRTL
                ? { alignItems: 'flex-end' }
                : { alignItems: 'flex-start' },
            ]}
          >
            <Text
              style={[
                styles.productName,
                isRTL && { textAlign: 'right' },
              ]}
              numberOfLines={2}
            >
              {productName.toUpperCase()}
            </Text>

            {/* PRICE */}

            <View
              style={[
                styles.priceRow,
                isRTL && {
                  flexDirection: 'row-reverse',
                },
              ]}
            >
              <Text style={styles.productPrice}>
                {formatPrice(item.salePrice)}
              </Text>

              {hasDiscount && (
                <Text style={styles.oldPrice}>
                  {formatPrice(item.originalPrice)}
                </Text>
              )}
            </View>

            {/* DELIVERY */}

            <View
              style={[
                styles.deliveryRow,
                isRTL && {
                  flexDirection: 'row-reverse',
                },
              ]}
            >
              <Ionicons
                name="time-outline"
                size={13}
                color="#888888"
              />

              <Text
                style={[
                  styles.deliveryText,
                  isRTL && { textAlign: 'right' },
                ]}
                numberOfLines={2}
              >
                {getDeliveryPromise(item)}
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      );
    },
    [
      router,
      isRTL,
      copy,
      getProductName,
      getDeliveryPromise,
      formatPrice,
      toLocalNumbers,
    ]
  );

  // =====================================================
  // PAGE HEADER
  // =====================================================

  const renderHeader = useCallback(() => (
    <View style={styles.header}>
      {/* NAVIGATION */}

      <View
        style={[
          styles.navigationRow,
          isRTL && {
            flexDirection: 'row-reverse',
          },
        ]}
      >
        <TouchableOpacity
          style={styles.backButton}
          activeOpacity={0.75}
          onPress={() => router.back()}
        >
          <Ionicons
            name={isRTL ? 'arrow-forward' : 'arrow-back'}
            size={21}
            color="#111111"
          />
        </TouchableOpacity>

        <View
          style={[
            styles.navigationTitleContainer,
            isRTL && { alignItems: 'flex-end' },
          ]}
        >
          <Text
            style={[
              styles.navigationTitle,
              isRTL && { textAlign: 'right' },
            ]}
          >
            {copy.title}
          </Text>

          <Text
            style={[
              styles.navigationSubtitle,
              isRTL && { textAlign: 'right' },
            ]}
          >
            {copy.subtitle}
          </Text>
        </View>
      </View>

      {/* HERO */}

      <View style={styles.heroBanner}>
        <View
          style={[
            styles.heroContent,
            isRTL && { alignItems: 'flex-end' },
          ]}
        >
          <View
            style={[
              styles.heroEyebrowRow,
              isRTL && { flexDirection: 'row-reverse' },
            ]}
          >
            <Ionicons
              name="flash"
              size={15}
              color="#FFFFFF"
            />

            <Text style={styles.heroEyebrow}>
              {copy.sale}
            </Text>
          </View>

          <Text
            style={[
              styles.heroTitle,
              isRTL && { textAlign: 'right' },
            ]}
          >
            {locale === 'en'
              ? 'SPECIAL PRICES.\nSPECIAL MOMENTS.'
              : copy.title}
          </Text>

          <Text
            style={[
              styles.heroSubtitle,
              isRTL && { textAlign: 'right' },
            ]}
          >
            {copy.subtitle}
          </Text>
        </View>

        <View style={styles.heroIcon}>
          <Ionicons
            name="flash"
            size={74}
            color="rgba(255,255,255,0.10)"
          />
        </View>
      </View>

      {/* SECTION TITLE */}

      <View
        style={[
          styles.sectionHeader,
          isRTL && { flexDirection: 'row-reverse' },
        ]}
      >
        <View
          style={[
            styles.sectionAccent,
            isRTL && { marginRight: 0, marginLeft: 10 },
          ]}
        />

        <Text
          style={[
            styles.sectionTitle,
            isRTL && { textAlign: 'right' },
          ]}
        >
          {copy.offers}
        </Text>

        <View style={styles.sectionLine} />
      </View>
    </View>
  ), [router, isRTL, copy, locale]);

  // =====================================================
  // EMPTY / ERROR STATE
  // =====================================================

  const renderEmpty = useCallback(() => {
    if (loading) {
      return (
        <View style={styles.skeletonContainer}>
          <SkeletonGrid count={8} />
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIcon}>
            <Ionicons
              name="cloud-offline-outline"
              size={34}
              color="#777777"
            />
          </View>

          <Text style={styles.emptyTitle}>
            {copy.error}
          </Text>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={handleRetry}
            activeOpacity={0.8}
          >
            <Ionicons
              name="refresh"
              size={17}
              color="#FFFFFF"
            />

            <Text style={styles.retryText}>
              {copy.retry}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIcon}>
          <Ionicons
            name="pricetag-outline"
            size={34}
            color="#777777"
          />
        </View>

        <Text
          style={[
            styles.emptyTitle,
            isRTL && { textAlign: 'center' },
          ]}
        >
          {copy.empty}
        </Text>
      </View>
    );
  }, [loading, error, copy, isRTL, handleRetry]);

  // =====================================================
  // SCREEN
  // =====================================================

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        renderItem={renderProduct}
        keyExtractor={(item) => String(item.id)}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#111111"
          />
        }
      />
    </View>
  );
}

// =====================================================
// STYLES
// Consistent with the original homepage.
// =====================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F8',
  },

  listContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },

  // NAVIGATION

  header: {
    paddingTop: 12,
  },

  navigationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 22,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },

  navigationTitleContainer: {
    flex: 1,
    marginLeft: 13,
    alignItems: 'flex-start',
  },

  navigationTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: '#111111',
    letterSpacing: 0.3,
  },

  navigationSubtitle: {
    fontSize: 10,
    color: '#888888',
    marginTop: 4,
    letterSpacing: 0.8,
    fontWeight: '600',
  },

  // HERO

  heroBanner: {
    marginHorizontal: 16,
    height: 174,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#111111',
    justifyContent: 'center',
    marginBottom: 25,
  },

  heroContent: {
    paddingHorizontal: 22,
    alignItems: 'flex-start',
    zIndex: 2,
  },

  heroEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 12,
  },

  heroEyebrow: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },

  heroTitle: {
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },

  heroSubtitle: {
    fontSize: 10,
    fontWeight: '600',
    color: '#BBBBBB',
    marginTop: 10,
    letterSpacing: 0.7,
  },

  heroIcon: {
    position: 'absolute',
    right: 12,
    bottom: 10,
    transform: [{ rotate: '-15deg' }],
  },

  // SECTION HEADER

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },

  sectionAccent: {
    width: 4,
    height: 21,
    borderRadius: 4,
    backgroundColor: '#111111',
    marginRight: 10,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#111111',
    letterSpacing: 0.5,
  },

  sectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#EAEAEA',
    marginLeft: 12,
  },

  // PRODUCT GRID

  gridRow: {
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },

  productCard: {
    width: PRODUCT_CARD_WIDTH,
    marginBottom: 22,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },

  imageContainer: {
    width: '100%',
    aspectRatio: 0.78,
    overflow: 'hidden',
    backgroundColor: '#F4F4F4',
  },

  productImage: {
    width: '100%',
    height: '100%',
  },

  imagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F1F1',
  },

  badge: {
    position: 'absolute',
    top: 12,
    backgroundColor: '#111111',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },

  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },

  discountBadge: {
    position: 'absolute',
    bottom: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },

  discountBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#111111',
  },

  productInfo: {
    padding: 14,
    alignItems: 'flex-start',
  },

  productName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111111',
    minHeight: 38,
    lineHeight: 18,
  },

  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 7,
  },

  productPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: '#111111',
  },

  oldPrice: {
    fontSize: 11,
    color: '#999999',
    textDecorationLine: 'line-through',
  },

  deliveryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
  },

  deliveryText: {
    flex: 1,
    fontSize: 10,
    fontWeight: '600',
    color: '#888888',
    lineHeight: 15,
  },

  // LOADING / EMPTY

  skeletonContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },

  emptyContainer: {
    paddingHorizontal: 30,
    paddingVertical: 65,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },

  emptyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#888888',
    textAlign: 'center',
    lineHeight: 20,
  },

  retryButton: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#111111',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginTop: 20,
  },

  retryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
});