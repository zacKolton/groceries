import { getDate } from '../../shared/utils/dates.js';
import { GroceryError } from '../../shared/utils/errors.js';

export function normalize(item, storeId, operation, retailer = 'safeway') {
  if (!item || typeof item.name !== 'string' || String(item.storeId) !== storeId || typeof item.articleNumber !== 'string' || typeof item.uom !== 'string') {
    throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} ${operation} returned an invalid product or store`, { retailer, operation });
  }
  const validPrice = typeof item.price === 'number' && Number.isFinite(item.price) && item.price >= 0 && Number(item.priceQuantity) === 1;
  let productPrice = validPrice ? item.price : null;
  let referencePrice = null;
  const currentTime = Date.now() / 1000;
  const promotions = item.promotions ?? [];
  for (let index = 0; index < promotions.length; index++) {
    const promotion = promotions[index];
    if (promotion.startDate <= currentTime && promotion.endDate > currentTime && promotion.loadToCardFlag === 'N') {
      const rewards = promotion.promotionReward ?? [];
      for (let rewardIndex = 0; rewardIndex < rewards.length; rewardIndex++) {
        const reward = rewards[rewardIndex];
        const conditions = promotion.promotionCondition ?? [];
        const amountValue = reward.value1Value20?.[0]?.value_1;
        const amount = Number(amountValue);
        const isPublic = /^N+$/.test(reward.membershipLevelText ?? '');
        if (isPublic && [4, 5].includes(reward.rewardType)) {
          const rewardItems = reward.items ?? [];
          const conditionItems = conditions[0]?.items ?? [];
          const singleProductGroup = reward.isGroupOfferReward === true && conditions[0]?.isGroupOfferCondition === true && rewardItems.length === 1 && conditionItems.length === 1 && rewardItems[0].articleNumber === item.articleNumber && rewardItems[0].baseUOM === item.uom && conditionItems[0].articleNumber === item.articleNumber && conditionItems[0].baseUOM === item.uom;
          const validOffer = promotion.source === 'VKA0' && (reward.isGroupOfferReward === false || singleProductGroup) && conditions.length === 1 && conditions[0].conditionType === 1 && Number(conditions[0].value1Value20?.[0]?.value_1) === 1 && amountValue != null && amountValue !== '' && Number.isFinite(amount) && amount >= 0;
          if (validOffer && productPrice !== null) {
            referencePrice = item.price;
            productPrice = Math.min(productPrice, amount);
          } else {
            productPrice = null;
          }
        }
      }
    }
  }
  return {
    date: getDate(), retailer, store: storeId, storeAddress: null,
    productName: item.name, productPrice,
    productId: `${item.articleNumber}_${item.uom}`,
    priceUnit: item.uom === 'EA' ? 'each' : item.uom.toLowerCase(),
    referencePrice, offerQuantity: null, offerPrice: null,
  };
}
